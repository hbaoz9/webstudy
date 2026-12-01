<?php

namespace Tests\Feature;

use App\Models\Assessment;
use App\Models\Classroom;
use App\Models\User;
use App\Services\AppNotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

class AppNotificationApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_join_request_approval_and_rejection_notify_only_the_right_users(): void
    {
        [$teacher, $classroom] = $this->classroom();
        $student = User::factory()->create()->refresh();
        $other = User::factory()->create()->refresh();
        $classroom->rosterEntries()->create(['order_number' => 1, 'full_name' => $student->name, 'student_code' => 'HS-01']);

        $this->getJson('/api/notifications')->assertUnauthorized();
        $this->actingAs($student)->postJson('/api/student/join-requests', [
            'class_code' => $classroom->code, 'student_code' => 'HS-01', 'declared_class' => $classroom->name,
        ])->assertCreated();
        $requestId = $student->classJoinRequests()->firstOrFail()->id;
        $this->getJson('/api/notifications/unread-count')->assertOk()->assertJsonPath('data.count', 0);
        $this->actingAs($teacher)->getJson('/api/notifications')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.type', 'join_requested')
            ->assertJsonPath('data.0.targetPath', '/teacher/classes/'.$classroom->id);
        $notice = $this->getJson('/api/notifications')->json('data.0.id');
        $this->actingAs($other)->patchJson('/api/notifications/'.$notice.'/read')->assertNotFound();
        $this->getJson('/api/notifications')->assertJsonCount(0, 'data');
        $this->actingAs($teacher)->patchJson('/api/notifications/'.$notice.'/read')->assertOk();
        $this->getJson('/api/notifications/unread-count')->assertJsonPath('data.count', 0);

        $this->postJson("/api/teacher/classrooms/{$classroom->id}/join-requests/$requestId/approve")->assertCreated();
        $this->actingAs($student)->getJson('/api/notifications')->assertOk()->assertJsonPath('data.0.type', 'join_approved');
        $this->getJson('/api/notifications/unread-count')->assertJsonPath('data.count', 1);
        $this->postJson('/api/notifications/read-all')->assertOk();
        $this->getJson('/api/notifications/unread-count')->assertJsonPath('data.count', 0);

        $rejected = User::factory()->create()->refresh();
        $this->actingAs($rejected)->postJson('/api/student/join-requests', [
            'class_code' => $classroom->code, 'declared_class' => $classroom->name,
        ])->assertCreated();
        $rejectedId = $rejected->classJoinRequests()->firstOrFail()->id;
        $this->actingAs($teacher)->postJson("/api/teacher/classrooms/{$classroom->id}/join-requests/$rejectedId/reject")->assertOk();
        $this->actingAs($rejected)->getJson('/api/notifications')->assertJsonPath('data.0.type', 'join_rejected');
        $this->assertDatabaseCount('app_notifications', 4);
    }

    public function test_notifications_roll_back_and_event_keys_are_unique(): void
    {
        $recipient = User::factory()->create();
        $service = app(AppNotificationService::class);
        try {
            DB::transaction(function () use ($service, $recipient): void {
                $service->createOnce($recipient->id, 'rollback:1', 'join_requested', 'Title', 'Body', '/teacher/classes');
                throw new RuntimeException('abort');
            });
        } catch (RuntimeException) {
            // Expected rollback.
        }
        $this->assertDatabaseCount('app_notifications', 0);
        DB::transaction(function () use ($service, $recipient): void {
            $service->createOnce($recipient->id, 'unique:1', 'join_requested', 'Title', 'Body', '/teacher/classes');
            $service->createOnce($recipient->id, 'unique:1', 'join_requested', 'Title', 'Body', '/teacher/classes');
        });
        $this->assertDatabaseCount('app_notifications', 1);
    }

    public function test_inbox_pagination_and_read_all_remain_scoped_to_the_recipient(): void
    {
        $first = User::factory()->create()->refresh();
        $second = User::factory()->create()->refresh();
        $service = app(AppNotificationService::class);
        foreach (range(1, 25) as $number) {
            $service->createOnce($first->id, 'page:'.$number, 'join_approved', 'Title', 'Body', '/student/classes');
        }
        $service->createOnce($second->id, 'private:1', 'join_approved', 'Private', 'Body', '/student/classes');
        $this->actingAs($first)->getJson('/api/notifications?perPage=10&page=2')->assertOk()
            ->assertJsonCount(10, 'data')->assertJsonPath('meta.total', 25)
            ->assertJsonPath('meta.lastPage', 3);
        $this->getJson('/api/notifications/unread-count')->assertJsonPath('data.count', 25);
        $this->postJson('/api/notifications/read-all')->assertOk();
        $this->getJson('/api/notifications/unread-count')->assertJsonPath('data.count', 0);
        $this->actingAs($second)->getJson('/api/notifications/unread-count')->assertJsonPath('data.count', 1);
        $this->getJson('/api/notifications')->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.title', 'Private');
    }

    public function test_distribution_notifies_active_members_only_when_visible_and_not_on_replay(): void
    {
        [$teacher, $classroom] = $this->classroom();
        $student = User::factory()->create()->refresh();
        $left = User::factory()->create()->refresh();
        foreach ([[$student, 'HS-01'], [$left, 'HS-02']] as $index => [$member, $code]) {
            $classroom->rosterEntries()->create(['order_number' => $index + 1, 'full_name' => $member->name, 'student_code' => $code]);
            $this->actingAs($member)->postJson('/api/student/join-requests', [
                'class_code' => $classroom->code, 'student_code' => $code,
            ])->assertCreated();
            $joinId = $member->classJoinRequests()->firstOrFail()->id;
            $this->actingAs($teacher)->postJson("/api/teacher/classrooms/{$classroom->id}/join-requests/$joinId/approve")->assertCreated();
        }
        $this->actingAs($left)->postJson('/api/student/memberships/'.$left->classMemberships()->firstOrFail()->id.'/leave')->assertOk();
        DB::table('app_notifications')->delete();
        $assessment = Assessment::create(['teacher_id' => $teacher->id, 'title' => 'Kiểm tra', 'version' => 1]);
        $revision = $assessment->revisions()->create(['revision_no' => 1, 'status' => 'published',
            'title' => 'Kiểm tra', 'version' => 1, 'total_points' => '1.000000', 'published_at' => now()]);
        $payload = ['revisionId' => $revision->id, 'classroomIds' => [$classroom->id],
            'deadlineAt' => now()->addDay()->toIso8601String(), 'timeLimitSeconds' => 900,
            'deadlinePolicy' => 'HARD_DEADLINE'];
        $this->actingAs($teacher);
        Config::set('distribution.creation_enabled', false);
        Config::set('distribution.student_visibility_enabled', true);
        $this->withHeader('Idempotency-Key', 'notification-gate-off-01')->postJson('/api/teacher/distributions/batches', $payload)->assertStatus(423);
        $this->assertDatabaseCount('app_notifications', 0);

        Config::set('distribution.creation_enabled', true);
        Config::set('distribution.student_visibility_enabled', false);
        $this->withHeader('Idempotency-Key', 'notification-hidden-01')->postJson('/api/teacher/distributions/batches', $payload)->assertCreated();
        $this->assertDatabaseCount('app_notifications', 0);

        Config::set('distribution.student_visibility_enabled', true);
        $preview = $this->postJson('/api/teacher/distributions/preview', $payload)->json('data');
        $payload['overlapConfirmationToken'] = $preview['overlapConfirmationToken'];
        $created = $this->withHeader('Idempotency-Key', 'notification-visible-01')->postJson('/api/teacher/distributions/batches', $payload)->assertCreated()->json('data');
        $this->postJson('/api/teacher/distributions/batches', $payload)->assertOk();
        $this->assertDatabaseCount('app_notifications', 1);
        $this->actingAs($student)->getJson('/api/notifications')->assertOk()
            ->assertJsonPath('data.0.type', 'distribution_assigned')
            ->assertJsonPath('data.0.targetPath', '/student/assessments/'.$created['distributions'][0]['id']);
        $this->actingAs($left)->getJson('/api/notifications')->assertJsonCount(0, 'data');
    }

    private function classroom(): array
    {
        $teacher = User::factory()->create();
        $teacher->forceFill(['role' => 'teacher'])->save();
        $teacher->teacherProfile()->create([])->forceFill(['verification_status' => 'verified', 'verified_at' => now()])->save();
        $classroom = Classroom::forceCreate(['teacher_id' => $teacher->id, 'name' => '10A1',
            'academic_year' => '2026-2027', 'code' => 'NOTIFY10A1', 'status' => 'active']);
        return [$teacher, $classroom];
    }
}
