<?php

namespace Tests\Feature;

use App\Models\AssessmentRevision;
use App\Models\Assessment;
use App\Models\Classroom;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use App\Models\QuestionBankQuestion;
use App\Models\User;
use Database\Seeders\CurriculumSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssessmentApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CurriculumSeeder::class);
    }

    public function test_auth_ownership_and_atomic_create(): void
    {
        $this->getJson('/api/teacher/assessments')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/api/teacher/assessments')->assertForbidden();
        $this->actingAs($this->teacher(false))->postJson('/api/teacher/assessments', ['title' => 'T'])->assertForbidden();
        $this->actingAs($this->teacher());
        $created = $this->postJson('/api/teacher/assessments', ['title' => 'Test', 'instructions' => 'Read'])->assertCreated();
        $id = $created->json('data.id');
        $this->assertDatabaseHas('assessment_revisions', ['assessment_id' => $id, 'revision_no' => 1, 'status' => 'draft']);
        $this->actingAs($this->teacher());
        $this->getJson('/api/teacher/assessments/'.$id)->assertNotFound();
        $this->patchJson('/api/teacher/assessments/'.$id, ['title' => 'Other', 'expectedVersion' => 1])->assertNotFound();
    }

    public function test_snapshot_version_decimal_publish_clone_and_delete_eligibility(): void
    {
        $this->actingAs($this->teacher());
        $source = $this->postJson('/api/teacher/questions', $this->question())->assertCreated()->json('data.id');
        $assessment = $this->postJson('/api/teacher/assessments', ['title' => 'Assessment'])->assertCreated()->json('data');
        $revision = AssessmentRevision::where('assessment_id', $assessment['id'])->firstOrFail();
        $url = '/api/teacher/revisions/'.$revision->id;
        $saved = $this->putJson($url.'/draft', ['expectedVersion' => 1, 'title' => 'Assessment',
            'questions' => [['sourceQuestionId' => $source, 'sourceQuestionVersion' => 1, 'maxPoints' => '0.750001']]])
            ->assertOk()->assertJsonPath('data.totalPoints', '0.750001')->json('data');
        $this->assertSame('equal_per_statement', $saved['questions'][0]['gradingPolicy']);
        $this->assertArrayNotHasKey('correctAnswer', $saved['questions'][0]['publicContent']['statements'][0]);
        $this->putJson('/api/teacher/questions/'.$source, $this->question('Changed') + ['expectedVersion' => 1])->assertOk();
        $this->getJson($url)->assertJsonPath('data.questions.0.publicContent.content', 'Original');
        $this->putJson($url.'/draft', ['expectedVersion' => 1, 'title' => 'Assessment', 'questions' => []])->assertStatus(409);
        $this->putJson($url.'/draft', ['expectedVersion' => 2, 'title' => 'Assessment',
            'questions' => [['sourceQuestionId' => $source, 'sourceQuestionVersion' => 1]]])->assertStatus(409);
        $this->postJson($url.'/publish', ['expectedVersion' => 2])->assertUnprocessable();
        $published = $this->withHeader('Idempotency-Key', 'publish-test-key-123')
            ->postJson($url.'/publish', ['expectedVersion' => 2])->assertOk()->assertJsonPath('data.status', 'published')->json('data');
        $this->postJson($url.'/publish', ['expectedVersion' => 2])->assertOk()->assertJsonPath('data.id', $published['id']);
        $this->putJson($url.'/draft', ['expectedVersion' => 3, 'title' => 'Changed', 'questions' => []])->assertStatus(409);
        $this->deleteJson('/api/teacher/questions/'.$source, ['expectedVersion' => 2])->assertNoContent();
        $clone = $this->postJson('/api/teacher/assessments/'.$assessment['id'].'/revisions', ['basedOnRevisionId' => $revision->id])
            ->assertCreated()->assertJsonPath('data.revisionNo', 2)->json('data');
        $this->assertSame('Original', $clone['questions'][0]['publicContent']['content']);
        $this->assertSame('0.750001', $clone['totalPoints']);
        $this->getJson('/api/teacher/assessments')->assertJsonPath('data.0.canDelete', true);
        $this->deleteJson('/api/teacher/assessments/'.$assessment['id'], ['expectedVersion' => 1])->assertNoContent();
        $this->assertNotNull(Assessment::withTrashed()->findOrFail($assessment['id'])->deleted_at);
        $this->assertDatabaseHas('assessment_revisions', ['id' => $revision->id, 'status' => 'published']);
        $this->assertDatabaseHas('assessment_revisions', ['id' => $clone['id'], 'status' => 'draft']);
        $this->actingAs($this->teacher())->postJson('/api/teacher/assessments/'.$assessment['id'].'/revisions',
            ['basedOnRevisionId' => $revision->id])->assertNotFound();
    }

    public function test_never_published_assessment_can_be_soft_deleted(): void
    {
        $owner = $this->teacher();
        $this->actingAs($owner);
        $source = $this->postJson('/api/teacher/questions', $this->question())->assertCreated()->json('data.id');
        $id = $this->postJson('/api/teacher/assessments', ['title' => 'Delete me'])->assertCreated()->json('data.id');
        $revision = AssessmentRevision::where('assessment_id', $id)->firstOrFail();
        $this->putJson('/api/teacher/revisions/'.$revision->id.'/draft', [
            'expectedVersion' => 1, 'title' => 'Delete me',
            'questions' => [['sourceQuestionId' => $source, 'sourceQuestionVersion' => 1]],
        ])->assertOk();
        $this->actingAs($this->teacher());
        $this->deleteJson('/api/teacher/assessments/'.$id, ['expectedVersion' => 1])->assertNotFound();
        $this->actingAs($owner);
        $this->deleteJson('/api/teacher/assessments/'.$id, ['expectedVersion' => 2])->assertStatus(409);
        $this->deleteJson('/api/teacher/assessments/'.$id, ['expectedVersion' => 1])->assertNoContent();
        $this->getJson('/api/teacher/assessments/'.$id)->assertNotFound();
        $this->assertDatabaseHas('assessments', ['id' => $id]);
        $this->assertDatabaseHas('assessment_revisions', ['id' => $revision->id]);
        $this->assertDatabaseHas('question_bank_questions', ['id' => $source]);
        $this->assertDatabaseHas('revision_questions', ['revision_id' => $revision->id, 'source_question_id' => $source]);
    }

    public function test_assessment_with_distribution_cannot_be_deleted_even_on_another_revision(): void
    {
        $owner = $this->teacher();
        $this->actingAs($owner);
        $assessment = $this->postJson('/api/teacher/assessments', ['title' => 'Assigned'])->assertCreated()->json('data');
        $first = AssessmentRevision::where('assessment_id', $assessment['id'])->firstOrFail();
        $first->forceFill(['status' => 'published', 'published_at' => now()])->save();
        $second = $this->postJson('/api/teacher/assessments/'.$assessment['id'].'/revisions',
            ['basedOnRevisionId' => $first->id])->assertCreated()->json('data');
        $classroom = Classroom::forceCreate(['teacher_id' => $owner->id, 'name' => 'Assigned class',
            'academic_year' => '2026-2027', 'code' => 'TEST'.bin2hex(random_bytes(5)), 'status' => 'active']);
        $batchId = (string) Str::uuid();
        DB::table('distribution_batches')->insert(['id' => $batchId, 'teacher_id' => $owner->id,
            'revision_id' => $first->id, 'idempotency_key_hash' => hash('sha256', 'delete-test-key'),
            'request_hash' => hash('sha256', 'delete-test'), 'created_at' => now()]);
        DB::table('distributions')->insert(['id' => (string) Str::uuid(), 'batch_id' => $batchId, 'teacher_id' => $owner->id,
            'revision_id' => $first->id, 'classroom_id' => $classroom->id,
            'lifecycle_status' => 'active', 'opens_at' => now(), 'deadline_at' => now()->addDay(),
            'time_limit_seconds' => 900, 'deadline_policy' => 'HARD_DEADLINE', 'max_attempts' => 1,
            'version' => 1, 'created_at' => now(), 'updated_at' => now()]);
        $this->getJson('/api/teacher/assessments')->assertJsonPath('data.0.canDelete', false);
        $this->deleteJson('/api/teacher/assessments/'.$assessment['id'], ['expectedVersion' => 1])->assertStatus(409);
        $this->assertNull(Assessment::findOrFail($assessment['id'])->deleted_at);
        $this->assertDatabaseHas('assessment_revisions', ['id' => $second['id']]);
    }

    public function test_all_six_source_types_are_snapshotted_with_correct_grading_policies(): void
    {
        $this->actingAs($this->teacher());
        $base = ['lessonId' => 'geo10-kn-b07', 'difficulty' => 'recognition', 'content' => 'Question'];
        $options = [['id' => 'a', 'text' => 'A'], ['id' => 'b', 'text' => 'B']];
        $inputs = [
            'single_choice' => ['options' => $options, 'correctOptionId' => 'a'],
            'multiple_choice' => ['options' => $options, 'correctOptionIds' => ['a', 'b']],
            'true_false' => ['correctAnswer' => true],
            'true_false_group' => ['statements' => [['id' => 'a', 'content' => 'A', 'correctAnswer' => true], ['id' => 'b', 'content' => 'B', 'correctAnswer' => false]]],
            'short_answer' => ['correctAnswer' => '2.5'],
            'essay_text' => ['rubricText' => 'Criteria'],
        ];
        $policies = ['exact_match', 'exact_set', 'boolean_match', 'equal_per_statement', 'numeric_match', 'manual'];
        $items = [];
        foreach ($inputs as $type => $specific) {
            $id = $this->postJson('/api/teacher/questions', $base + ['type' => $type] + $specific)->assertCreated()->json('data.id');
            $items[] = ['sourceQuestionId' => $id, 'sourceQuestionVersion' => 1];
        }
        $assessment = $this->postJson('/api/teacher/assessments', ['title' => 'Six'])->assertCreated()->json('data');
        $revision = AssessmentRevision::where('assessment_id', $assessment['id'])->firstOrFail();
        $response = $this->putJson('/api/teacher/revisions/'.$revision->id.'/draft', [
            'expectedVersion' => 1, 'title' => 'Six', 'questions' => $items,
        ])->assertOk()->assertJsonPath('data.totalPoints', '6.000000');
        $this->assertSame($policies, array_column($response->json('data.questions'), 'gradingPolicy'));
        $this->assertNull($response->json('data.questions.5.answerKey'));
    }

    private function question(string $content = 'Original'): array
    {
        return ['type' => 'true_false_group', 'lessonId' => 'geo10-kn-b07', 'difficulty' => 'recognition',
            'content' => $content, 'statements' => [
                ['id' => 'a', 'content' => 'A', 'correctAnswer' => true],
                ['id' => 'b', 'content' => 'B', 'correctAnswer' => false],
            ]];
    }

    private function teacher(bool $verified = true): User
    {
        $teacher = User::factory()->create();
        $teacher->forceFill(['role' => 'teacher'])->save();
        $profile = $teacher->teacherProfile()->create([]);
        if ($verified) $profile->forceFill(['verification_status' => 'verified', 'verified_at' => now()])->save();
        return $teacher;
    }
}
