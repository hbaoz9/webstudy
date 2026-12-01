<?php

namespace App\Http\Controllers;

use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class AppNotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $input = Validator::make($request->query(), [
            'page' => 'sometimes|integer|min:1',
            'perPage' => 'sometimes|integer|min:1|max:100',
        ])->validate();
        $page = DB::table('app_notifications')->where('recipient_id', $request->user()->id)
            ->orderByDesc('created_at')->orderByDesc('id')->paginate((int) ($input['perPage'] ?? 20));
        return response()->json([
            'data' => $page->getCollection()->map(fn ($row) => $this->resource($row))->all(),
            'links' => ['first' => $page->url(1), 'last' => $page->url($page->lastPage()),
                'prev' => $page->previousPageUrl(), 'next' => $page->nextPageUrl()],
            'meta' => ['currentPage' => $page->currentPage(), 'lastPage' => $page->lastPage(),
                'perPage' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return response()->json(['data' => ['count' => DB::table('app_notifications')
            ->where('recipient_id', $request->user()->id)->whereNull('read_at')->count()]]);
    }

    public function markRead(Request $request, string $notification): JsonResponse
    {
        $query = DB::table('app_notifications')->where('recipient_id', $request->user()->id)->where('id', $notification);
        abort_unless($query->exists(), 404);
        (clone $query)->whereNull('read_at')->update(['read_at' => now()]);
        return response()->json(['data' => $this->resource($query->first())]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        DB::table('app_notifications')->where('recipient_id', $request->user()->id)
            ->whereNull('read_at')->update(['read_at' => now()]);
        return response()->json(['data' => ['count' => 0]]);
    }

    private function resource(object $row): array
    {
        return ['id' => $row->id, 'type' => $row->type, 'title' => $row->title,
            'body' => $row->body, 'targetPath' => $row->target_path,
            'createdAt' => CarbonImmutable::parse($row->created_at)->toIso8601String(),
            'readAt' => $row->read_at === null ? null : CarbonImmutable::parse($row->read_at)->toIso8601String()];
    }
}
