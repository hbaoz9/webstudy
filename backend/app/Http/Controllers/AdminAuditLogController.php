<?php

namespace App\Http\Controllers;

use App\Models\AdminAuditEvent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class AdminAuditLogController extends Controller
{
    private const SAFE_STATE_KEYS = ['submission_status', 'profile_verification_status', 'account_status'];

    public function index(Request $request): JsonResponse
    {
        $filters = Validator::make($request->query(), [
            'page' => ['sometimes', 'integer', 'min:1'],
            'perPage' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'q' => ['sometimes', 'string', 'max:100'],
            'action' => ['sometimes', 'in:teacher_verification.approved,teacher_verification.rejected,account.suspended,account.activated'],
        ])->validate();

        $query = AdminAuditEvent::query()->with('actor:id,name');
        if (isset($filters['action'])) {
            $query->where('action', $filters['action']);
        }
        $search = trim($filters['q'] ?? '');
        if ($search !== '') {
            $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($search)).'%';
            $query->where(function ($builder) use ($pattern): void {
                $builder->whereRaw("LOWER(action) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('actor', fn ($actor) => $actor->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$pattern]));
            });
        }

        $page = $query->orderByDesc('created_at')->orderByDesc('id')
            ->paginate($filters['perPage'] ?? 20)->withQueryString();

        return response()->json([
            'data' => $page->getCollection()->map(fn (AdminAuditEvent $event) => [
                'id' => $event->id,
                'actor' => $event->actor ? ['id' => $event->actor->id, 'name' => $event->actor->name] : null,
                'action' => $event->action,
                'target' => ['type' => $event->target_type, 'id' => $event->target_id],
                'beforeState' => $this->safeState($event->before_state),
                'afterState' => $this->safeState($event->after_state),
                'createdAt' => $event->created_at?->toIso8601String(),
            ])->all(),
            'links' => ['first' => $page->url(1), 'last' => $page->url($page->lastPage()),
                'prev' => $page->previousPageUrl(), 'next' => $page->nextPageUrl()],
            'meta' => ['currentPage' => $page->currentPage(), 'lastPage' => $page->lastPage(),
                'perPage' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    private function safeState(?array $state): ?array
    {
        return $state === null ? null : array_intersect_key($state, array_flip(self::SAFE_STATE_KEYS));
    }
}
