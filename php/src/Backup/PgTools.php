<?php

namespace ZionEX\Platform\Backup;

use Symfony\Component\Process\Process;

/**
 * PostgreSQL's own tools (pg_dump, pg_restore, psql) run with the app's connection. The password goes through the
 * environment, never the command line, so it does not show in the server's process list.
 */
final class PgTools
{
    /**
     * @param  array{host: string, port: int|string, database: string, username: string, password?: string|null}  $connection
     * @param  string  $binDir  the folder holding the tools; empty = they are on the PATH
     */
    public function __construct(private readonly array $connection, private readonly string $binDir = '') {}

    public function database(): string
    {
        return (string) $this->connection['database'];
    }

    public function username(): string
    {
        return (string) $this->connection['username'];
    }

    /**
     * Run a tool; returns what it printed. With $database the app's database is named (--dbname); without, the
     * arguments name one themselves (or none, for psql's maintenance commands).
     *
     * @param  list<string>  $args  the tool's name, then its arguments
     */
    public function run(array $args, bool $database = true, int $timeout = 3600): string
    {
        $bin = rtrim($this->binDir, '\\/');
        $tool = ($bin !== '' ? $bin.DIRECTORY_SEPARATOR : '').array_shift($args).(PHP_OS_FAMILY === 'Windows' && $bin !== '' ? '.exe' : '');
        $c = $this->connection;
        $conn = ['--host='.$c['host'], '--port='.$c['port'], '--username='.$c['username']];
        $process = new Process(array_merge([$tool], $conn, $args, $database ? ['--dbname='.$c['database']] : []), null,
            ['PGPASSWORD' => (string) ($c['password'] ?? ''), 'PGCONNECT_TIMEOUT' => '15'], null, $timeout);
        $process->run();
        if (! $process->isSuccessful()) {
            $said = trim($process->getErrorOutput() ?: $process->getOutput());
            $missing = str_contains($said, 'not recognized') || $process->getExitCode() === 127 || str_contains($said, 'No such file');
            throw new BackupException(basename($tool).' failed: '.mb_strimwidth($said, 0, 300, '…')
                .($missing ? ' Set BACKUP_PG_BIN in .env to the folder that holds PostgreSQL\'s tools (its bin folder).' : ''));
        }

        return $process->getOutput();
    }

    /** The tools' version ("pg_dump (PostgreSQL) 17.6"): a check that they are found, needing no database. */
    public function version(): string
    {
        $bin = rtrim($this->binDir, '\\/');
        $process = new Process([($bin !== '' ? $bin.DIRECTORY_SEPARATOR : '').'pg_dump'.(PHP_OS_FAMILY === 'Windows' && $bin !== '' ? '.exe' : ''), '--version'], null, null, null, 30);
        $process->run();
        if (! $process->isSuccessful()) {
            throw new BackupException('PostgreSQL\'s tools were not found. Set BACKUP_PG_BIN in .env to the folder that holds them (its bin folder).');
        }

        return trim($process->getOutput());
    }

    /** psql's answer to one query, one row per line, columns split by "|". @return list<list<string>> */
    public function rows(string $sql, ?string $database = null): array
    {
        $out = $this->run(['psql', '--no-psqlrc', '--tuples-only', '--no-align', '--field-separator=|', '--command='.$sql, '--dbname='.($database ?? $this->database())], database: false);

        return array_values(array_map(fn ($l) => explode('|', $l), array_filter(preg_split('/\R/', trim($out)) ?: [], fn ($l) => $l !== '')));
    }
}
