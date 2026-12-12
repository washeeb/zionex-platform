<?php

namespace ZionEX\Platform\Tests\Backup;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Orchestra\Testbench\TestCase;
use ZionEX\Platform\Backup\BackupArchive;
use ZionEX\Platform\Backup\BackupException;
use ZionEX\Platform\Backup\PgTools;

/**
 * A real backup with PostgreSQL's own tools: runs when DB_CONNECTION=pgsql (CI) and the tools are found (on the PATH,
 * or BACKUP_PG_BIN). It does not use RefreshDatabase: pg_dump reads in its own session, so the rows must be committed.
 */
final class BackupArchiveTest extends TestCase
{
    private const PASS = 'correct horse battery staple';

    private string $dir;

    protected function defineEnvironment($app): void
    {
        if (getenv('DB_CONNECTION') === 'pgsql') {
            $app['config']->set('database.default', 'pgsql');
            $app['config']->set('database.connections.pgsql', ['driver' => 'pgsql', 'host' => getenv('DB_HOST') ?: '127.0.0.1', 'port' => getenv('DB_PORT') ?: 5432,
                'database' => getenv('DB_DATABASE'), 'username' => getenv('DB_USERNAME'), 'password' => getenv('DB_PASSWORD'), 'charset' => 'utf8', 'search_path' => 'public']);
        }
    }

    protected function setUp(): void
    {
        parent::setUp();
        if (getenv('DB_CONNECTION') !== 'pgsql') {
            self::markTestSkipped('Needs PostgreSQL (DB_CONNECTION=pgsql).');
        }
        try {
            $this->pg()->version();
        } catch (BackupException $e) {
            self::markTestSkipped('PostgreSQL\'s tools are not found (put them on the PATH or set BACKUP_PG_BIN): '.$e->getMessage());
        }
        $this->dir = sys_get_temp_dir().'/zx-backup-'.bin2hex(random_bytes(4));
        mkdir($this->dir.'/files/media', 0777, true);
        mkdir($this->dir.'/files/backups', 0777, true);
        Schema::dropIfExists('zx_backup_things');
        Schema::create('zx_backup_things', function ($t) {
            $t->id();
            $t->string('name');
        });
        DB::table('zx_backup_things')->insert([['name' => 'one'], ['name' => 'two'], ['name' => 'three']]);
    }

    protected function tearDown(): void
    {
        if (isset($this->dir)) {
            Schema::dropIfExists('zx_backup_things');
            exec((PHP_OS_FAMILY === 'Windows' ? 'rmdir /s /q ' : 'rm -rf ').escapeshellarg($this->dir));
        }
        parent::tearDown();
    }

    public function test_makes_checks_drills_and_restores_a_real_backup(): void
    {
        file_put_contents($this->dir.'/files/media/sermon.mp3', 'audio');
        file_put_contents($this->dir.'/files/backups/older.synbak', 'not again');
        file_put_contents($this->dir.'/.env', "APP_KEY=base64:abc\n");
        $archive = new BackupArchive($this->pg());
        $made = $archive->make($this->dir.'/b-20261212-020000.synbak', self::PASS, $this->dir.'/work', ['files_dir' => $this->dir.'/files', 'skip' => ['backups'],
            'env_file' => $this->dir.'/.env', 'counted' => ['zx_backup_things', 'no such; drop table'], 'manifest' => ['app' => 'Test']]);
        self::assertSame(['zx_backup_things' => 3], $made['manifest']['counts']); // a name that is not a table name is left out
        self::assertSame('Test', $made['manifest']['app']);
        self::assertDirectoryDoesNotExist($this->dir.'/work');

        $v = $archive->verify($this->dir.'/b-20261212-020000.synbak', self::PASS, $this->dir.'/work');
        self::assertSame(4, $v['entries']); // dump, .env, one file (the backups folder left out), manifest
        $d = $archive->drill($this->dir.'/b-20261212-020000.synbak', self::PASS, $this->dir.'/work');
        self::assertTrue($d['ok']);
        self::assertSame(['zx_backup_things' => [3, 3]], $d['counts']);

        DB::table('zx_backup_things')->where('name', 'two')->delete();
        unlink($this->dir.'/files/media/sermon.mp3');
        $archive->restore($this->dir.'/b-20261212-020000.synbak', self::PASS, $this->dir.'/work', $this->dir.'/files', $this->dir.'/.env.from-backup');
        self::assertSame(3, DB::table('zx_backup_things')->count());
        self::assertSame('audio', file_get_contents($this->dir.'/files/media/sermon.mp3'));
        self::assertSame("APP_KEY=base64:abc\n", file_get_contents($this->dir.'/.env.from-backup'));

        try {
            $archive->verify($this->dir.'/b-20261212-020000.synbak', 'another passphrase', $this->dir.'/work');
            self::fail('a wrong passphrase was accepted');
        } catch (BackupException $e) {
            self::assertStringContainsString('wrong passphrase', $e->getMessage());
        }
    }

    private function pg(): PgTools
    {
        $c = config('database.connections.pgsql');

        return new PgTools(['host' => $c['host'], 'port' => $c['port'], 'database' => $c['database'], 'username' => $c['username'], 'password' => $c['password']],
            (string) getenv('BACKUP_PG_BIN'));
    }
}
