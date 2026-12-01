<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\AdminAuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = Validator::make($request->query(), [
            'page' => ['sometimes', 'integer', 'min:1'],
            'perPage' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'q' => ['sometimes', 'string', 'max:100'],
            'role' => ['sometimes', 'in:admin,teacher,student'],
            'status' => ['sometimes', 'in:unverified,pending,verified,rejected,not_applicable'],
            'accountStatus' => ['sometimes', 'in:active,suspended'],
        ])->validate();

        $roleCounts = User::query()->selectRaw('role, COUNT(*) AS total')->groupBy('role')
            ->pluck('total', 'role');

        $query = User::query()->leftJoin('teacher_profiles', 'teacher_profiles.user_id', '=', 'users.id')
            ->select('users.id', 'users.name', 'users.email', 'users.role', 'users.created_at', 'users.suspended_at',
                'teacher_profiles.verification_status');

        if (isset($filters['role'])) {
            $query->where('users.role', $filters['role']);
        }
        if (isset($filters['accountStatus'])) {
            $query->{$filters['accountStatus'] === 'suspended' ? 'whereNotNull' : 'whereNull'}('users.suspended_at');
        }
        if (isset($filters['status'])) {
            if ($filters['status'] === 'not_applicable') {
                $query->whereIn('users.role', ['admin', 'student']);
            } else {
                $query->where('users.role', 'teacher')
                    ->whereRaw("COALESCE(teacher_profiles.verification_status, 'unverified') = ?", [$filters['status']]);
            }
        }
        $search = trim($filters['q'] ?? '');
        if ($search !== '') {
            $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($search)).'%';
            $query->where(function ($builder) use ($pattern): void {
                $builder->whereRaw("LOWER(users.name) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(users.email) LIKE ? ESCAPE '!'", [$pattern]);
            });
        }

        $page = $query->orderByDesc('users.created_at')->orderByDesc('users.id')
            ->paginate($filters['perPage'] ?? 20)->withQueryString();

        return response()->json([
            'data' => $page->getCollection()->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'accountStatus' => $user->suspended_at ? 'suspended' : 'active',
                'verificationStatus' => $user->role === 'teacher'
                    ? ($user->verification_status ?? 'unverified') : null,
                'createdAt' => $user->created_at?->toIso8601String(),
            ])->all(),
            'links' => ['first' => $page->url(1), 'last' => $page->url($page->lastPage()),
                'prev' => $page->previousPageUrl(), 'next' => $page->nextPageUrl()],
            'meta' => ['currentPage' => $page->currentPage(), 'lastPage' => $page->lastPage(),
                'perPage' => $page->perPage(), 'total' => $page->total(),
                'roleCounts' => ['student' => (int) ($roleCounts['student'] ?? 0),
                    'teacher' => (int) ($roleCounts['teacher'] ?? 0), 'admin' => (int) ($roleCounts['admin'] ?? 0)]],
        ]);
    }

    public function suspend(Request $request, User $user, AdminAuditService $audit): JsonResponse
    {
        $data = Validator::make($request->all(), [
            'reason' => ['required', 'string', 'max:1000', function ($attribute, $value, $fail): void {
                if (trim($value) === '') $fail('A reason is required.');
            }],
        ])->validate();

        return $this->changeStatus($request->user(), $user, true, $audit, $data['reason']);
    }

    public function activate(Request $request, User $user, AdminAuditService $audit): JsonResponse
    {
        return $this->changeStatus($request->user(), $user, false, $audit);
    }

    private function changeStatus(User $admin, User $target, bool $suspend, AdminAuditService $audit,
        ?string $reason = null): JsonResponse
    {
        $updated = DB::transaction(function () use ($admin, $target, $suspend, $audit, $reason): User {
            $locked = User::query()->whereKey($target->id)->lockForUpdate()->firstOrFail();
            abort_if($locked->role === 'admin' || $locked->id === $admin->id, 403);
            abort_if(($locked->suspended_at !== null) === $suspend, 409, 'Account status has already changed.');

            $locked->forceFill(['suspended_at' => $suspend ? now() : null])->save();
            $audit->recordAccountStatusChange($admin, $locked, $suspend, $reason);
            return $locked;
        }, 3);

        return response()->json(['data' => ['id' => $updated->id,
            'accountStatus' => $updated->suspended_at ? 'suspended' : 'active']]);
    }
}
