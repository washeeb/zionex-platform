<?php

namespace ZionEX\Platform\Tests\Backup;

use Illuminate\Support\Facades\Http;
use Orchestra\Testbench\TestCase;
use ZionEX\Platform\Backup\BackupException;
use ZionEX\Platform\Backup\Destinations;

final class DestinationsTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = sys_get_temp_dir().'/zx-dest-'.bin2hex(random_bytes(4));
        mkdir($this->dir.'/usb', 0777, true);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->dir.'/{usb/,}*', GLOB_BRACE) ?: [] as $f) {
            is_file($f) && unlink($f);
        }
        @rmdir($this->dir.'/usb');
        @rmdir($this->dir);
        parent::tearDown();
    }

    public function test_a_folder_holds_copies_newest_first_and_a_missing_drive_is_named(): void
    {
        $cfg = ['path' => $this->dir.'/usb'];
        Destinations::test('folder', $cfg);
        $local = $this->dir.'/b.synbak';
        file_put_contents($local, 'backup');
        foreach (['zoe-a-20261201-020000.synbak', 'suite-a-20261203-020000.synbak', 'zoe-a-20261202-020000.synbak'] as $n) {
            Destinations::put('folder', $cfg, $local, $n);
        }
        file_put_contents($this->dir.'/usb/notes.txt', 'not a backup');
        $this->assertSame(['suite-a-20261203-020000.synbak', 'zoe-a-20261202-020000.synbak', 'zoe-a-20261201-020000.synbak'], Destinations::list('folder', $cfg));

        Destinations::get('folder', $cfg, 'zoe-a-20261202-020000.synbak', $this->dir.'/back.synbak');
        $this->assertSame('backup', file_get_contents($this->dir.'/back.synbak'));
        Destinations::delete('folder', $cfg, 'zoe-a-20261201-020000.synbak');
        $this->assertCount(2, Destinations::list('folder', $cfg));

        $this->expectException(BackupException::class);
        $this->expectExceptionMessage('USB drive');
        Destinations::test('folder', ['path' => $this->dir.'/not-plugged-in']);
    }

    public function test_s3_requests_are_signed_exactly_as_aws_documents(): void
    {
        // AWS Signature Version 4 example "GET Object" from the S3 API reference.
        $h = Destinations::s3Sign('GET', 'examplebucket.s3.amazonaws.com', '/test.txt', [], '', 'us-east-1', 'AKIAIOSFODNN7EXAMPLE',
            'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', '20130524T000000Z', ['Range' => 'bytes=0-9']);
        $this->assertSame('AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41', $h['Authorization']);
    }

    public function test_google_drive_uploads_with_a_refresh_token(): void
    {
        Http::fake(['oauth2.googleapis.com/*' => Http::response(['access_token' => 'ya29.x']),
            'www.googleapis.com/upload/drive/*' => Http::response('', 200, ['Location' => 'https://www.googleapis.com/upload/session/1']),
            'www.googleapis.com/upload/session/*' => Http::response(['id' => 'f1']),
            'www.googleapis.com/drive/v3/files*' => Http::response(['files' => [['id' => 'f1', 'name' => 'zoe-a-20261029-020000.synbak']]])]);
        $f = $this->dir.'/f.synbak';
        file_put_contents($f, 'x');
        $cfg = ['client_id' => 'c', 'client_secret' => 's', 'refresh_token' => 'r', 'folder_id' => 'FOLDER'];
        Destinations::put('gdrive', $cfg, $f, 'zoe-a-20261029-020000.synbak');
        $this->assertSame(['zoe-a-20261029-020000.synbak'], Destinations::list('gdrive', $cfg));
        Http::assertSent(fn ($r) => str_contains($r->url(), 'uploadType=resumable') && $r['parents'] === ['FOLDER'] && $r->hasHeader('Authorization', 'Bearer ya29.x'));
    }
}
