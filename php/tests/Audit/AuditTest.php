<?php

namespace ZionEX\Platform\Tests\Audit;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use LogicException;
use Orchestra\Testbench\TestCase;
use RuntimeException;
use ZionEX\Platform\Audit\Actor;
use ZionEX\Platform\Audit\AuditLog;
use ZionEX\Platform\Audit\AuditVerifier;
use ZionEX\Platform\Audit\Recorder;
use ZionEX\Platform\PlatformServiceProvider;

final class Thing extends Model
{
    use HasUuids;

    protected $table = 'things';

    protected $guarded = [];

    protected $hidden = ['pin_hash'];

    protected $attributes = ['version' => 1];

    public function auditRedacted(): array
    {
        return ['note'];
    }
}

/**
 * Runs on SQLite in memory by default, and on PostgreSQL when DB_CONNECTION=pgsql (CI), where the append-only
 * triggers are checked too.
 */
final class AuditTest extends TestCase
{
    use RefreshDatabase;

    private const TENANT = '019b0000-0000-7000-8000-000000000001';

    protected function getPackageProviders($app): array
    {
        return [PlatformServiceProvider::class];
    }

    protected function defineEnvironment($app): void
    {
        $app['config']->set('zionex.audit_key', 'test-key');
        $app['config']->set('zionex.node_id', 'hq');
        if (getenv('DB_CONNECTION') === 'pgsql') {
            $app['config']->set('database.default', 'pgsql');
            $app['config']->set('database.connections.pgsql', ['driver' => 'pgsql', 'host' => getenv('DB_HOST') ?: '127.0.0.1', 'port' => getenv('DB_PORT') ?: 5432,
                'database' => getenv('DB_DATABASE'), 'username' => getenv('DB_USERNAME'), 'password' => getenv('DB_PASSWORD'), 'charset' => 'utf8', 'search_path' => 'public']);
        } else {
            $app['config']->set('database.default', 'testing');
        }
    }

    protected function afterRefreshingDatabase(): void
    {
        Schema::dropIfExists('things');
        Schema::create('things', function ($t) {
            $t->uuid('id')->primary();
            $t->string('name');
            $t->string('note')->nullable();
            $t->string('pin_hash')->nullable();
            $t->unsignedInteger('version')->default(1);
            $t->timestamps();
        });
    }

    private function actor(): Actor
    {
        return Actor::system(self::TENANT, 'Installer');
    }

    public function test_a_save_writes_the_change_an_audit_row_and_an_outbox_event_together(): void
    {
        $rec = app(Recorder::class);
        $thing = $rec->save($this->actor(), new Thing(['name' => 'Choir robes', 'note' => 'private', 'pin_hash' => 'x']), 'thing.created');
        $thing->name = 'Choir robes (blue)';
        $rec->save($this->actor(), $thing, 'thing.renamed', 'Colour added');
        $rec->save($this->actor(), $thing, 'thing.renamed'); // nothing changed: nothing written

        $rows = DB::table('audit_events')->orderBy('seq')->get();
        $this->assertSame(['thing.created', 'thing.renamed'], $rows->pluck('action')->all());
        $first = json_decode($rows[0]->changes, true);
        $this->assertSame(['[redacted]', '[recorded]'], $first['note'], 'a field the model hides from the audit is never stored');
        $this->assertSame(['[redacted]', '[changed]'], $first['pin_hash'], 'secrets are never stored');
        $this->assertSame(['Choir robes', 'Choir robes (blue)'], json_decode($rows[1]->changes, true)['name']);
        $this->assertSame(2, (int) $thing->fresh()->version);

        $events = DB::table('outbox_events')->orderBy('seq')->get();
        $this->assertCount(2, $events);
        $snapshot = json_decode($events[1]->payload, true)['snapshot'];
        $this->assertSame('Choir robes (blue)', $snapshot['name']);
        $this->assertArrayNotHasKey('pin_hash', $snapshot, 'hidden fields stay out of the snapshot');

        $this->assertSame(['ok' => true, 'checked' => 2, 'first_bad_seq' => null, 'problem' => null], app(AuditVerifier::class)->verify(self::TENANT));
    }

    public function test_a_failed_change_leaves_no_audit_row_and_the_guard_can_refuse_changes(): void
    {
        $rec = app(Recorder::class);
        try {
            $rec->transaction(function () {
                app(AuditLog::class)->record($this->actor(), 'thing.created', 'thing');
                throw new RuntimeException('boom');
            });
        } catch (RuntimeException) {
        }
        $this->assertSame(0, DB::table('audit_events')->count());

        $rec->guardWith(fn () => throw new RuntimeException('read-only'));
        $this->assertSame($rec, app(Recorder::class), 'the guard applies to every use of the recorder');
        $this->expectExceptionMessage('read-only');
        $rec->save($this->actor(), new Thing(['name' => 'x']), 'thing.created');
    }

    public function test_writing_outside_a_transaction_is_refused(): void
    {
        DB::rollBack(); // step out of the test's own transaction
        try {
            app(AuditLog::class)->record($this->actor(), 'thing.created', 'thing');
            $this->fail('An audit row was written outside a transaction');
        } catch (LogicException $e) {
            $this->assertStringContainsString('inside the domain transaction', $e->getMessage());
        } finally {
            DB::beginTransaction();
        }
    }

    public function test_the_verifier_finds_an_altered_row(): void
    {
        $rec = app(Recorder::class);
        $rec->save($this->actor(), new Thing(['name' => 'Hymn books']), 'thing.created');
        $rec->save($this->actor(), new Thing(['name' => 'Chairs']), 'thing.created');

        if (DB::getDriverName() === 'pgsql') {
            try {
                DB::table('audit_events')->where('seq', 1)->update(['actor_name' => 'Someone else']);
                $this->fail('PostgreSQL let an audit row be changed');
            } catch (QueryException $e) {
                $this->assertStringContainsString('append-only', $e->getMessage());
            }
            DB::rollBack(); // the failed statement aborted the test transaction; start clean
            DB::beginTransaction();

            return;
        }
        DB::table('audit_events')->where('seq', 1)->update(['actor_name' => 'Someone else']);
        $this->assertSame('Row content was altered after it was written.', app(AuditVerifier::class)->verify(self::TENANT)['problem']);
    }

    public function test_no_audit_key_means_no_audit_row(): void
    {
        config(['zionex.audit_key' => '']);
        $this->expectExceptionMessage('ZIONEX_AUDIT_KEY is not set');
        app(Recorder::class)->save($this->actor(), new Thing(['name' => 'x']), 'thing.created');
    }
}
