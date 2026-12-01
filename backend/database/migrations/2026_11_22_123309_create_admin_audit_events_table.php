
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_audit_events', function (Blueprint $table) {
            $table->id();

            // Admin thực hiện thao tác
            $table->foreignId('actor_id')
                ->constrained('users')
                ->restrictOnDelete();

            // Hành động đã thực hiện
            $table->string('action', 100);

            // Đối tượng bị tác động
            $table->string('target_type', 80);
            $table->unsignedBigInteger('target_id');

            // Trạng thái trước và sau thao tác
            $table->jsonb('before_state')->nullable();
            $table->jsonb('after_state')->nullable();

            // Lý do nếu hành động yêu cầu
            $table->text('reason')->nullable();

            // Chỉ lưu thời điểm tạo
            $table->timestampTz('created_at')->useCurrent();

            // Index phục vụ tra cứu lịch sử
            $table->index(['target_type', 'target_id']);
            $table->index(['action', 'created_at']);
            $table->index(['actor_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_audit_events');
    }
};