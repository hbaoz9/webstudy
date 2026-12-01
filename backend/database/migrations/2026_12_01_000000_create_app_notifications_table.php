<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('app_notifications', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignId('recipient_id')->constrained('users')->restrictOnDelete();
            $table->string('event_key', 160);
            $table->string('type', 40);
            $table->string('title', 200);
            $table->text('body');
            $table->string('target_path', 255);
            $table->timestampTz('created_at')->nullable(false);
            $table->timestampTz('read_at')->nullable();
            $table->unique(['recipient_id', 'event_key'], 'app_notification_once_unique');
            $table->index(['recipient_id', 'created_at', 'id'], 'app_notification_inbox_idx');
            $table->index(['recipient_id', 'read_at'], 'app_notification_unread_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_notifications');
    }
};
