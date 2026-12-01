<?php

namespace Tests\Feature;

use App\Models\AdminAuditEvent;
use App\Models\Classroom;
use App\Models\User;
use App\Services\AdminAuditService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

class AdminAccountSuspensionApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_suspend_and_activate_teacher_and_student_with_one_audit_per_change(): void
    {
        $admin = $this->user('admin');
        foreach (['teacher', 'student'] as $role) {
            $target = $this->user($role);
            $this->actingAs($admin)->postJson("/api/admin/users/{$target->id}/suspend", ['reason' => 'Manual review'])
                ->assertOk()->assertJsonPath('data.accountStatus', 'suspended');
            $this->assertNotNull($target->fresh()->suspended_at);
            $this->actingAs($admin)->postJson("/api/admin/users/{$target->id}/suspend", ['reason' => 'Repeat'])
                ->assertStatus(409);
            $this->actingAs($admin)->postJson("/api/admin/users/{$target->id}/activate")
                ->assertOk()->assertJsonPath('data.accountStatus', 'active');
            $this->assertNull($target->fresh()->suspended_at);
            $this->actingAs($admin)->postJson("/api/admin/users/{$target->id}/activate")->assertStatus(409);
        }
        $this->assertSame(4, AdminAuditEvent::query()->count());
        $this->assertSame(2, AdminAuditEvent::query()->where('action', 'account.suspended')->count());
        $this->assertSame('Manual review', AdminAuditEvent::query()->first()->reason);
        $this->actingAs($admin)->getJson('/api/admin/audit-events?action=account.suspended')->assertOk()
            ->assertJsonPath('meta.total', 2);
        $this->actingAs($admin)->getJson('/api/admin/users?role=teacher&accountStatus=active')
            ->assertOk()->assertJsonPath('meta.total', 1);
        $this->actingAs($admin)->getJson('/api/admin/audit-events?action=account.suspended')
            ->assertDontSee('Manual review');
    }

    public function test_authorization_validation_and_history_preservation(): void
    {
        $admin = $this->user('admin');
        $otherAdmin = $this->user('admin');
        $teacher = $this->user('teacher');
        $teacher->teacherProfile()->create([]);
        $classroom = Classroom::forceCreate(['teacher_id' => $teacher->id, 'name' => 'Class 10A',
            'academic_year' => '2026-2027', 'code' => 'SUSPEND1', 'status' => 'active']);
        $this->postJson("/api/admin/users/{$teacher->id}/suspend", ['reason' => 'Review'])->assertUnauthorized();
        $this->actingAs($this->user('student'))->postJson("/api/admin/users/{$teacher->id}/suspend", ['reason' => 'Review'])
            ->assertForbidden();
        $this->actingAs($admin)->postJson("/api/admin/users/{$admin->id}/suspend", ['reason' => 'Review'])->assertForbidden();
        $this->actingAs($admin)->postJson("/api/admin/users/{$otherAdmin->id}/suspend", ['reason' => 'Review'])->assertForbidden();
        $this->actingAs($admin)->postJson("/api/admin/users/{$teacher->id}/suspend", ['reason' => '  '])
            ->assertUnprocessable();
        $this->assertNull($teacher->fresh()->suspended_at);
        $this->assertSame(0, AdminAuditEvent::query()->count());
        $this->actingAs($admin)->postJson("/api/admin/users/{$teacher->id}/suspend", ['reason' => 'Review'])->assertOk();
        $this->assertDatabaseHas('users', ['id' => $teacher->id, 'role' => 'teacher']);
        $this->assertDatabaseHas('classrooms', ['id' => $classroom->id, 'teacher_id' => $teacher->id]);
    }

    public function test_suspended_account_cannot_login_or_use_existing_session_then_can_login_after_activation(): void
    {
        $student = $this->user('student');
        $student->forceFill(['password' => 'password123'])->save();
        $this->withHeader('Origin', 'http://localhost:5173');
        $this->postJson('/api/auth/login', ['email' => $student->email, 'password' => 'password123'])->assertOk();

        $student->forceFill(['suspended_at' => now()])->save();
        $this->getJson('/api/student/classrooms')->assertForbidden();
        $this->getJson('/api/auth/me')->assertForbidden();
        $this->postJson('/api/auth/login', ['email' => $student->email, 'password' => 'password123'])
            ->assertUnprocessable();

        $student->forceFill(['suspended_at' => null])->save();
        $this->postJson('/api/auth/login', ['email' => $student->email, 'password' => 'password123'])->assertOk();
        $this->getJson('/api/auth/me')->assertOk();
    }

    public function test_audit_failure_rolls_back_suspension(): void
    {
        $admin = $this->user('admin');
        $teacher = $this->user('teacher');
        $audit = $this->mock(AdminAuditService::class);
        $audit->shouldReceive('recordAccountStatusChange')->once()->andThrow(new RuntimeException('audit unavailable'));

        $this->actingAs($admin);
        $this->postJson("/api/admin/users/{$teacher->id}/suspend", ['reason' => 'Review'])->assertStatus(500);
        $this->assertNull($teacher->fresh()->suspended_at);
        $this->assertSame(0, AdminAuditEvent::query()->count());
    }

    private function user(string $role): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role])->save();
        return $user;
    }
}
