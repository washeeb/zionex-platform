<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Audit trail and outbox (ZionEX Platform). tenant_id is indexed but has no foreign key: each app names its own
 * tenant table (church, company). On PostgreSQL the audit table refuses updates, deletes and truncation.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_chain_heads', function (Blueprint $table) {
            $table->uuid('tenant_id')->primary();
            $table->unsignedBigInteger('last_seq')->default(0);
            $table->string('last_hash', 64)->default(str_repeat('0', 64));
        });

        Schema::create('audit_events', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id');
            $table->unsignedBigInteger('seq');
            $table->uuid('actor_id')->nullable()->index();
            $table->string('actor_name');
            $table->string('source', 20);
            $table->string('action', 100);
            $table->string('subject_type', 60);
            $table->uuid('subject_id')->nullable();
            $table->uuid('branch_id')->nullable()->index();
            $table->uuid('device_id')->nullable()->index();
            $table->string('origin_node', 40);
            $table->jsonb('changes')->default('{}');
            $table->string('reason')->nullable();
            $table->string('ip', 45)->nullable();
            $table->uuid('request_id')->nullable();
            $table->timestamp('occurred_at', 6);
            $table->timestamp('received_at', 6);
            $table->string('prev_hash', 64);
            $table->string('hash', 64);
            $table->unique(['tenant_id', 'seq']);
            $table->index(['subject_type', 'subject_id']);
        });

        Schema::create('outbox_events', function (Blueprint $table) {
            $table->bigIncrements('seq'); // the sync cursor peers track
            $table->uuid('id')->unique(); // event id: receivers skip one they have seen
            $table->uuid('tenant_id')->index();
            $table->string('origin_node', 40);
            $table->string('aggregate_type', 60);
            $table->uuid('aggregate_id');
            $table->unsignedInteger('aggregate_version');
            $table->string('event_type', 100);
            $table->string('sync_group', 40)->nullable();
            $table->jsonb('payload');
            $table->uuid('correlation_id')->nullable();
            $table->timestamp('occurred_at', 6);
            $table->timestamp('published_at', 6)->nullable();
            $table->unsignedInteger('attempts')->default(0);
            $table->text('last_error')->nullable();
            $table->index(['aggregate_type', 'aggregate_id']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE INDEX outbox_events_unpublished ON outbox_events (seq) WHERE published_at IS NULL');
            DB::unprepared(<<<'SQL'
                CREATE OR REPLACE FUNCTION audit_events_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    RAISE EXCEPTION 'audit_events is append-only';
                END $$;
                CREATE TRIGGER audit_events_no_update BEFORE UPDATE OR DELETE ON audit_events
                    FOR EACH ROW EXECUTE FUNCTION audit_events_immutable();
                CREATE TRIGGER audit_events_no_truncate BEFORE TRUNCATE ON audit_events
                    FOR EACH STATEMENT EXECUTE FUNCTION audit_events_immutable();
            SQL);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('outbox_events');
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared('DROP TABLE IF EXISTS audit_events; DROP FUNCTION IF EXISTS audit_events_immutable();');
        } else {
            Schema::dropIfExists('audit_events');
        }
        Schema::dropIfExists('audit_chain_heads');
    }
};
