<?php

namespace App\Http\Controllers;

use App\Models\Classroom;
use App\Models\TeacherVerificationSubmission;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class AdminDashboardController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $submissions = TeacherVerificationSubmission::query()
            ->selectRaw('status, COUNT(*) AS total')->groupBy('status')->pluck('total', 'status');
        $recent = TeacherVerificationSubmission::query()->where('status', 'pending')
            ->orderByDesc('created_at')->orderByDesc('id')->limit(5)
            ->get(['id', 'full_name', 'school_name', 'created_at']);

        return response()->json(['data' => [
            'counts' => [
                'teachers' => User::query()->where('role', 'teacher')->count(),
                'students' => User::query()->where('role', 'student')->count(),
                'classrooms' => Classroom::query()->count(),
                'verificationPending' => (int) ($submissions['pending'] ?? 0),
                'verificationApproved' => (int) ($submissions['verified'] ?? 0),
                'verificationRejected' => (int) ($submissions['rejected'] ?? 0),
            ],
            'recentPending' => $recent->map(fn (TeacherVerificationSubmission $item) => [
                'id' => $item->id,
                'fullName' => $item->full_name,
                'schoolName' => $item->school_name,
                'submittedAt' => $item->created_at->toIso8601String(),
            ])->all(),
        ]]);
    }
}
