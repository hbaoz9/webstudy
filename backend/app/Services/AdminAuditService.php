<?php

namespace App\Services;

use App\Models\AdminAuditEvent;
use App\Models\TeacherVerificationSubmission;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use LogicException;

class AdminAuditService
{
    public function recordTeacherVerificationReview(
        User $admin,
        TeacherVerificationSubmission $submission,
        bool $approve,
        ?string $reason = null
    ): void {
        if (DB::transactionLevel() < 1) {
            throw new LogicException(
                'Admin audit must be recorded inside a transaction.'
            );
        }

        $newStatus = $approve ? 'verified' : 'rejected';

        AdminAuditEvent::query()->create([
            'actor_id' => $admin->id,

            'action' => $approve
                ? 'teacher_verification.approved'
                : 'teacher_verification.rejected',

            'target_type' => 'teacher_verification_submission',
            'target_id' => $submission->id,

            'before_state' => [
                'submission_status' => 'pending',
                'profile_verification_status' => 'pending',
            ],

            'after_state' => [
                'submission_status' => $newStatus,
                'profile_verification_status' => $newStatus,
            ],

            'reason' => $approve
                ? null
                : trim((string) $reason),
        ]);
    }

    public function recordAccountStatusChange(User $admin, User $target, bool $suspend, ?string $reason): void
    {
        if (DB::transactionLevel() < 1) {
            throw new LogicException('Admin audit must be recorded inside a transaction.');
        }

        AdminAuditEvent::query()->create([
            'actor_id' => $admin->id,
            'action' => $suspend ? 'account.suspended' : 'account.activated',
            'target_type' => 'user',
            'target_id' => $target->id,
            'before_state' => ['account_status' => $suspend ? 'active' : 'suspended'],
            'after_state' => ['account_status' => $suspend ? 'suspended' : 'active'],
            'reason' => $suspend ? trim((string) $reason) : null,
        ]);
    }
}
