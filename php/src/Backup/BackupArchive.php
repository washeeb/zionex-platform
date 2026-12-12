<?php

namespace ZionEX\Platform\Backup;

use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use Throwable;
use ZipArchive;

/**
 * One encrypted backup file, in the Suite's format (moved here in 0.7.0 so every ZionEX app backs up the same way).
 *
 * It holds the whole database (pg_dump, custom format), the server's .env (its keys are needed to read encrypted data
 * and to check the audit trail after a restore) and the app's files, inside a ZIP sealed with the backup passphrase
 * (BackupCrypto). The manifest records when and where it was made, the dump's checksum and the row counts of key
 * tables, which the restore drill compares.
 *
 * The app keeps the list of runs, where files live and who may ask; this class only makes, reads and puts back files.
 */
final class BackupArchive
{
    public const FORMAT = 1;

    public function __construct(private readonly PgTools $pg) {}

    /**
     * Make a backup in $out.
     *
     * Options: files_dir, the folder whose files go in; skip, its sub-folders that stay out (the backups themselves);
     * env_file, the .env to include; counted, the tables whose row counts the drill compares; manifest, what the app
     * adds (its name, node…).
     *
     * @param  array{files_dir?: string|null, skip?: list<string>, env_file?: string|null, counted?: list<string>, manifest?: array<string, mixed>}  $o
     * @return array{manifest: array<string, mixed>, size: int, sha256: string}
     */
    public function make(string $out, string $passphrase, string $work, array $o = []): array
    {
        $this->ensureDir($work);
        $dump = $work.'/database.pgdump';
        try {
            $this->pg->run(['pg_dump', '--format=custom', '--no-owner', '--no-privileges', '--file='.$dump]);
            $manifest = ($o['manifest'] ?? []) + ['format' => self::FORMAT, 'database' => $this->pg->database(), 'created_at' => gmdate('c'),
                'dump_sha256' => hash_file('sha256', $dump), 'counts' => $this->counts($o['counted'] ?? [])];
            $zipPath = $work.'/backup.zip';
            $zip = new ZipArchive;
            $zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
            $zip->addFile($dump, 'database.pgdump');
            if (! empty($o['env_file']) && is_file($o['env_file'])) {
                $zip->addFile($o['env_file'], 'env/.env');
            }
            $files = $o['files_dir'] ?? null;
            if ($files && is_dir($files)) {
                $skip = array_map(fn ($s) => trim(str_replace('\\', '/', $s), '/').'/', $o['skip'] ?? []);
                foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($files, FilesystemIterator::SKIP_DOTS)) as $f) {
                    if (! $f->isFile()) {
                        continue;
                    }
                    $rel = ltrim(str_replace('\\', '/', substr($f->getPathname(), strlen(rtrim($files, '\\/')))), '/');
                    if (! array_filter($skip, fn ($s) => str_starts_with($rel, $s))) {
                        $zip->addFile($f->getPathname(), 'files/'.$rel);
                    }
                }
            }
            $zip->addFromString('manifest.json', (string) json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
            $zip->close();
            BackupCrypto::encrypt($zipPath, $out, $passphrase);

            return ['manifest' => $manifest, 'size' => (int) filesize($out), 'sha256' => (string) hash_file('sha256', $out)];
        } catch (Throwable $e) {
            @unlink($out);

            throw $e instanceof BackupException ? $e : new BackupException('The backup failed: '.mb_strimwidth($e->getMessage(), 0, 200, '…'));
        } finally {
            $this->removeDir($work);
        }
    }

    /**
     * Decrypt and check a backup: its manifest, the dump's checksum, and that pg_restore can read the dump.
     *
     * @return array{manifest: array<string, mixed>, entries: int}
     */
    public function verify(string $file, string $passphrase, string $work): array
    {
        try {
            [$manifest, $dump, $entries] = $this->open($file, $passphrase, $work);
            $this->pg->run(['pg_restore', '--list', $dump], database: false);

            return ['manifest' => $manifest, 'entries' => $entries];
        } finally {
            $this->removeDir($work);
        }
    }

    /**
     * Restore drill: put the dump into a scratch database and compare the row counts recorded at backup time, proof that
     * the backup really restores, without touching the live data. The scratch database is dropped afterwards.
     *
     * @return array{ok: bool, counts: array<string, array{0: int, 1: int}>} table => [in the backup, restored]
     */
    public function drill(string $file, string $passphrase, string $work): array
    {
        $scratch = $this->pg->database().'_restore_drill';
        try {
            [$manifest, $dump] = $this->open($file, $passphrase, $work);
            // In psql's own sessions, never the app's connection: a refused CREATE DATABASE must not disturb anything.
            try {
                $this->pg->run(['psql', '--no-psqlrc', '--quiet', '--command=DROP DATABASE IF EXISTS "'.$scratch.'"']);
                $this->pg->run(['psql', '--no-psqlrc', '--quiet', '--command=CREATE DATABASE "'.$scratch.'"']);
            } catch (BackupException) {
                throw new BackupException("The restore drill needs permission to create a scratch database ({$scratch}). Ask the database administrator to run: ALTER ROLE "
                    .$this->pg->username().' CREATEDB;');
            }
            $this->pg->run(['pg_restore', '--no-owner', '--no-privileges', '--exit-on-error', '--dbname='.$scratch, $dump], database: false);
            $tables = array_values(array_filter(array_keys($manifest['counts'] ?? []), fn ($t) => preg_match('/^[a-z_][a-z0-9_]*$/', (string) $t)));
            $restored = [];
            if ($tables) {
                foreach ($this->pg->rows(implode(' UNION ALL ', array_map(fn ($t) => "SELECT '{$t}', count(*) FROM \"{$t}\"", $tables)), $scratch) as [$t, $n]) {
                    $restored[$t] = (int) $n;
                }
            }
            $counts = [];
            $ok = true;
            foreach ($manifest['counts'] ?? [] as $table => $n) {
                $counts[$table] = [(int) $n, $restored[$table] ?? -1];
                $ok = $ok && $counts[$table][0] === $counts[$table][1];
            }

            return ['ok' => $ok, 'counts' => $counts];
        } finally {
            try {
                $this->pg->run(['psql', '--no-psqlrc', '--quiet', '--command=DROP DATABASE IF EXISTS "'.$scratch.'"']);
            } catch (Throwable) {
                // nothing to drop
            }
            $this->removeDir($work);
        }
    }

    /**
     * Put a backup back: the live database is replaced (in one transaction, so a failure leaves it as it was), the files
     * are copied over $filesDir, and the backup's .env is written to $envCopy to compare keys. The app puts itself in
     * maintenance mode around this.
     *
     * @return array<string, mixed> the backup's manifest
     */
    public function restore(string $file, string $passphrase, string $work, ?string $filesDir = null, ?string $envCopy = null): array
    {
        try {
            [$manifest, $dump] = $this->open($file, $passphrase, $work);
            $this->pg->run(['pg_restore', '--clean', '--if-exists', '--no-owner', '--no-privileges', '--single-transaction', '--exit-on-error',
                '--dbname='.$this->pg->database(), $dump], database: false);
            if ($filesDir && is_dir($work.'/files')) {
                $this->copyDir($work.'/files', $filesDir);
            }
            if ($envCopy && is_file($work.'/env/.env')) {
                copy($work.'/env/.env', $envCopy);
            }

            return $manifest;
        } finally {
            $this->removeDir($work);
        }
    }

    /** Newest first by the date and time in the file name (…-YYYYMMDD-HHMMSS.synbak), for keeping the newest N. */
    public static function newestFirst(string $a, string $b): int
    {
        $stamp = fn ($n) => preg_match('/(\d{8}-\d{6})/', $n, $m) ? $m[1] : '';

        return strcmp($stamp($b), $stamp($a)) ?: strcmp($b, $a);
    }

    /** @return array{0: array<string, mixed>, 1: string, 2: int} manifest, dump path, number of entries */
    private function open(string $file, string $passphrase, string $work): array
    {
        if (! is_file($file)) {
            throw new BackupException('Backup file not found.');
        }
        $this->ensureDir($work);
        $zipPath = $work.'/backup.zip';
        BackupCrypto::decrypt($file, $zipPath, $passphrase);
        $zip = new ZipArchive;
        if ($zip->open($zipPath) !== true) {
            throw new BackupException('The backup decrypts but its contents are damaged.');
        }
        for ($i = 0; $i < $zip->numFiles; $i++) { // never write outside the work folder
            $name = (string) $zip->getNameIndex($i);
            if (str_contains($name, '..') || str_starts_with($name, '/') || preg_match('/^[A-Za-z]:/', $name)) {
                $zip->close();
                throw new BackupException('The backup holds a file outside its own folders, so it was not opened.');
            }
        }
        $zip->extractTo($work);
        $entries = $zip->numFiles;
        $zip->close();
        @unlink($zipPath);
        $manifest = json_decode((string) @file_get_contents($work.'/manifest.json'), true);
        $dump = $work.'/database.pgdump';
        if (! is_array($manifest) || ! is_file($dump) || hash_file('sha256', $dump) !== ($manifest['dump_sha256'] ?? '')) {
            throw new BackupException('The backup is incomplete or its database part does not match its checksum.');
        }

        return [$manifest, $dump, $entries];
    }

    /** Row counts of key tables, read the way pg_dump reads them (its own session). @param list<string> $tables @return array<string, int> */
    private function counts(array $tables): array
    {
        $tables = array_values(array_filter($tables, fn ($t) => preg_match('/^[a-z_][a-z0-9_]*$/', $t)));
        if (! $tables) {
            return [];
        }
        $out = [];
        foreach ($this->pg->rows(implode(' UNION ALL ', array_map(fn ($t) => "SELECT '{$t}', count(*) FROM \"{$t}\"", $tables))) as [$t, $n]) {
            $out[$t] = (int) $n;
        }

        return $out;
    }

    private function ensureDir(string $dir): void
    {
        if (! is_dir($dir) && ! mkdir($dir, 0700, true) && ! is_dir($dir)) {
            throw new BackupException("Cannot create the folder {$dir}.");
        }
    }

    private function copyDir(string $from, string $to): void
    {
        $this->ensureDir($to);
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($from, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::SELF_FIRST) as $f) {
            $target = rtrim($to, '\\/').DIRECTORY_SEPARATOR.substr($f->getPathname(), strlen(rtrim($from, '\\/')) + 1);
            $f->isDir() ? $this->ensureDir($target) : copy($f->getPathname(), $target);
        }
    }

    private function removeDir(string $dir): void
    {
        if (! is_dir($dir)) {
            return;
        }
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) {
            $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
        }
        @rmdir($dir);
    }
}
