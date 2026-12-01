<?php

namespace Tests\Feature;

use App\Models\AdminAuditEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminReadOnlyApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_directory_is_admin_only_filtered_and_paginated_without_sensitive_fields(): void
    {
        $this->getJson('/api/admin/users')->assertUnauthorized();
        $admin = $this->user('admin', 'Admin', 'admin@example.test');
        $this->actingAs($this->user('student', 'Student', 'student@example.test'))
            ->getJson('/api/admin/users')->assertForbidden();
        $this->actingAs($this->user('teacher', 'Teacher', 'teacher@example.test'))
            ->getJson('/api/admin/users')->assertForbidden();

        for ($i = 1; $i <= 25; $i++) {
            $teacher = $this->user('teacher', 'Teacher '.$i, 'teacher'.$i.'@example.test');
            $teacher->teacherProfile()->create([])->forceFill([
                'verification_status' => $i <= 22 ? 'pending' : 'verified',
            ])->save();
        }

        $response = $this->actingAs($admin)->getJson('/api/admin/users?role=teacher&status=pending&perPage=10&page=2')
            ->assertOk()->assertJsonCount(10, 'data')->assertJsonPath('meta.total', 22)
            ->assertJsonPath('meta.currentPage', 2);
        $response->assertJsonPath('meta.roleCounts.teacher', 26)
            ->assertJsonPath('meta.roleCounts.student', 1)
            ->assertJsonPath('meta.roleCounts.admin', 1);
        $this->assertSame('teacher', $response->json('data.0.role'));
        $this->assertSame('pending', $response->json('data.0.verificationStatus'));
        $this->assertEqualsCanonicalizing(['id', 'name', 'email', 'role', 'accountStatus', 'verificationStatus', 'createdAt'],
            array_keys($response->json('data.0')));
        $this->actingAs($admin)->getJson('/api/admin/users?q=teacher22%40example.test')
            ->assertOk()->assertJsonPath('meta.total', 1);
        $this->actingAs($admin)->getJson('/api/admin/users?role=student&status=not_applicable')
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.verificationStatus', null);
        $this->actingAs($admin)->getJson('/api/admin/users?perPage=101')->assertUnprocessable();
    }

    public function test_audit_log_is_admin_only_filtered_paginated_and_redacts_extra_state(): void
    {
        $this->getJson('/api/admin/audit-events')->assertUnauthorized();
        $admin = $this->user('admin', 'Reviewer', 'reviewer@example.test');
        $this->actingAs($this->user('student', 'Student', 'student@example.test'))
            ->getJson('/api/admin/audit-events')->assertForbidden();
        $this->actingAs($this->user('teacher', 'Teacher', 'teacher@example.test'))
            ->getJson('/api/admin/audit-events')->assertForbidden();

        for ($i = 1; $i <= 23; $i++) {
            AdminAuditEvent::query()->create([
                'actor_id' => $admin->id,
                'action' => $i <= 22 ? 'teacher_verification.approved' : 'teacher_verification.rejected',
                'target_type' => 'teacher_verification_submission', 'target_id' => $i,
                'before_state' => ['submission_status' => 'pending', 'secret' => 'hidden'],
                'after_state' => ['submission_status' => $i <= 22 ? 'verified' : 'rejected', 'email' => 'private@example.test'],
                'reason' => 'Private reason',
            ]);
        }

        $response = $this->actingAs($admin)->getJson('/api/admin/audit-events?action=teacher_verification.approved&perPage=10&page=2')
            ->assertOk()->assertJsonCount(10, 'data')->assertJsonPath('meta.total', 22)
            ->assertJsonPath('data.0.actor.name', 'Reviewer')
            ->assertJsonPath('data.0.beforeState.submission_status', 'pending');
        $this->assertEqualsCanonicalizing(['id', 'actor', 'action', 'target', 'beforeState', 'afterState', 'createdAt'],
            array_keys($response->json('data.0')));
        $this->assertArrayNotHasKey('secret', $response->json('data.0.beforeState'));
        $this->assertArrayNotHasKey('email', $response->json('data.0.afterState'));
        $this->assertStringNotContainsString('Private reason', $response->getContent());
        $this->actingAs($admin)->getJson('/api/admin/audit-events?q=reviewer')->assertOk()->assertJsonPath('meta.total', 23);
        $this->actingAs($admin)->getJson('/api/admin/audit-events?action=invalid')->assertUnprocessable();
    }

    public function test_empty_directories_return_empty_pages(): void
    {
        $admin = $this->user('admin', 'Admin', 'admin@example.test');
        $this->actingAs($admin)->getJson('/api/admin/users?role=teacher')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($admin)->getJson('/api/admin/audit-events')->assertOk()->assertJsonCount(0, 'data');
    }

    private function user(string $role, string $name, string $email): User
    {
        $user = User::factory()->create(['name' => $name, 'email' => $email]);
        $user->forceFill(['role' => $role])->save();
        return $user;
    }
}
