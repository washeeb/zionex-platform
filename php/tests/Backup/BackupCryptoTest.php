<?php

namespace ZionEX\Platform\Tests\Backup;

use PHPUnit\Framework\TestCase;
use ZionEX\Platform\Backup\BackupArchive;
use ZionEX\Platform\Backup\BackupCrypto;
use ZionEX\Platform\Backup\BackupException;
use ZionEX\Platform\Backup\PgTools;

final class BackupCryptoTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        $this->dir = sys_get_temp_dir().'/zx-crypto-'.bin2hex(random_bytes(4));
        mkdir($this->dir);
    }

    protected function tearDown(): void
    {
        array_map('unlink', glob($this->dir.'/*') ?: []);
        rmdir($this->dir);
    }

    public function test_a_backup_reads_back_only_with_its_passphrase_and_unchanged(): void
    {
        $plain = $this->dir.'/plain.bin';
        file_put_contents($plain, random_bytes(2_500_000)); // more than two chunks
        BackupCrypto::encrypt($plain, $this->dir.'/x.synbak', 'correct horse battery staple');
        self::assertStringStartsWith("SYNBAK1\n", (string) file_get_contents($this->dir.'/x.synbak', length: 8));
        BackupCrypto::decrypt($this->dir.'/x.synbak', $this->dir.'/back.bin', 'correct horse battery staple');
        self::assertSame(hash_file('sha256', $plain), hash_file('sha256', $this->dir.'/back.bin'));

        $this->assertRefused(fn () => BackupCrypto::decrypt($this->dir.'/x.synbak', $this->dir.'/y.bin', 'wrong passphrase!!'), 'wrong passphrase');
        $this->assertRefused(fn () => BackupCrypto::encrypt($plain, $this->dir.'/z', 'short'), 'at least 12 characters');

        $bytes = (string) file_get_contents($this->dir.'/x.synbak');
        $bytes[2_000_000] = chr(ord($bytes[2_000_000]) ^ 1); // one changed byte
        file_put_contents($this->dir.'/x.synbak', $bytes);
        $this->assertRefused(fn () => BackupCrypto::decrypt($this->dir.'/x.synbak', $this->dir.'/y.bin', 'correct horse battery staple'), 'damaged');

        // Cut off while copying.
        BackupCrypto::encrypt($plain, $this->dir.'/x.synbak', 'correct horse battery staple');
        file_put_contents($this->dir.'/cut.synbak', substr((string) file_get_contents($this->dir.'/x.synbak'), 0, 8 + 16 + 24 + 1_048_576 + 17)); // after the first whole chunk
        $this->assertRefused(fn () => BackupCrypto::decrypt($this->dir.'/cut.synbak', $this->dir.'/y.bin', 'correct horse battery staple'), 'incomplete');
        $this->assertRefused(fn () => BackupCrypto::decrypt($plain, $this->dir.'/y.bin', 'correct horse battery staple'), 'not a backup file');
    }

    public function test_a_backup_holding_a_file_outside_its_folders_is_not_opened(): void
    {
        $zip = new \ZipArchive;
        $zip->open($this->dir.'/evil.zip', \ZipArchive::CREATE);
        $zip->addFromString('manifest.json', '{}');
        $zip->addFromString('../outside.txt', 'x');
        $zip->close();
        BackupCrypto::encrypt($this->dir.'/evil.zip', $this->dir.'/evil.synbak', 'correct horse battery staple');
        $archive = new BackupArchive(new PgTools(['host' => '127.0.0.1', 'port' => 5432, 'database' => 'none', 'username' => 'none']));
        $this->assertRefused(fn () => $archive->verify($this->dir.'/evil.synbak', 'correct horse battery staple', $this->dir.'/work'), 'outside its own folders');
        self::assertFileDoesNotExist(dirname($this->dir).'/outside.txt');
        self::assertDirectoryDoesNotExist($this->dir.'/work');
    }

    public function test_the_newest_backup_comes_first_by_the_time_in_its_name(): void
    {
        $names = ['zoe-hq-20261210-020000.synbak', 'zoe-hq-20261212-020000.synbak', 'zoe-hq-20261211-153000.synbak'];
        usort($names, [BackupArchive::class, 'newestFirst']);
        self::assertSame(['zoe-hq-20261212-020000.synbak', 'zoe-hq-20261211-153000.synbak', 'zoe-hq-20261210-020000.synbak'], $names);
    }

    private function assertRefused(callable $do, string $words): void
    {
        try {
            $do();
            self::fail('expected a refusal');
        } catch (BackupException $e) {
            self::assertStringContainsString($words, $e->getMessage());
        }
    }
}
