<?php

namespace Tests\Feature;

use App\Models\Classroom;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminDashboardApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_admin_can_read_global_counts_and_recent_pending_submissions(): void
    {
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();
        $admin = $this->user('admin');
        $student = $this->user('student');
        $this->actingAs($student)->getJson('/api/admin/dashboard')->assertForbidden();

        $teachers = collect(range(1, 26))->map(fn () => $this->user('teacher'));
        $teachers->each(fn (User $teacher) => $teacher->teacherProfile()->create([]));
        $this->actingAs($teachers[0])->getJson('/api/admin/dashboard')->assertForbidden();
        foreach (range(1, 22) as $index) {
            $this->submission($teachers[$index - 1]);
        }
        $this->submission($teachers[22])->forceFill([
            'status' => 'verified', 'reviewed_by' => $admin->id, 'reviewed_at' => now(),
        ])->save();
        $this->submission($teachers[23])->forceFill([
            'status' => 'rejected', 'reviewed_by' => $admin->id, 'reviewed_at' => now(),
            'rejection_reason' => 'Thiếu minh chứng',
        ])->save();
        foreach (range(1, 22) as $index) $this->user('student');
        foreach (range(1, 3) as $index) {
            $classroom = Classroom::forceCreate(['teacher_id' => $teachers[0]->id, 'name' => 'Lớp '.$index,
                'academic_year' => '2026-2027', 'code' => 'ADMIN0'.$index, 'status' => 'active']);
            if ($index === 3) $classroom->delete();
        }

        $response = $this->actingAs($admin)->getJson('/api/admin/dashboard')->assertOk()
            ->assertJsonPath('data.counts.teachers', 26)
            ->assertJsonPath('data.counts.students', 23)
            ->assertJsonPath('data.counts.classrooms', 2)
            ->assertJsonPath('data.counts.verificationPending', 22)
            ->assertJsonPath('data.counts.verificationApproved', 1)
            ->assertJsonPath('data.counts.verificationRejected', 1)
            ->assertJsonCount(5, 'data.recentPending');
        $this->assertArrayNotHasKey('document_path', $response->json('data.recentPending.0'));
        $this->assertArrayNotHasKey('teacher_code', $response->json('data.recentPending.0'));
        $this->assertSame('School', $response->json('data.recentPending.0.schoolName'));
    }

    public function test_new_install_returns_zero_counts_and_empty_recent_list(): void
    {
        $this->actingAs($this->user('admin'))->getJson('/api/admin/dashboard')->assertOk()
            ->assertJsonPath('data.counts.teachers', 0)
            ->assertJsonPath('data.counts.students', 0)
            ->assertJsonPath('data.counts.classrooms', 0)
            ->assertJsonPath('data.counts.verificationPending', 0)
            ->assertJsonCount(0, 'data.recentPending');
    }

    private function user(string $role): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role])->save();
        return $user->refresh();
    }

    private function submission(User $teacher): \App\Models\TeacherVerificationSubmission
    {
        return $teacher->teacherProfile->verificationSubmissions()->create([
            'full_name' => $teacher->name, 'school_name' => 'School', 'school_address' => 'Address',
            'position' => 'Teacher', 'document_name' => 'proof.pdf', 'document_type' => 'application/pdf',
            'document_size' => 123,
        ]);
    }
}
