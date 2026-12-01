<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AppNotificationService
{
    /** Call only inside the transaction that commits the business event. */
    public function createOnce(int $recipientId, string $eventKey, string $type, string $title, string $body, string $targetPath): void
    {
        DB::table('app_notifications')->insertOrIgnore([
            'id' => (string) Str::uuid(),
            'recipient_id' => $recipientId,
            'event_key' => $eventKey,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'target_path' => $targetPath,
            'created_at' => now(),
        ]);
    }
}
