<?php

namespace ZionEX\Platform\Tests\Licensing;

use PHPUnit\Framework\TestCase;
use ZionEX\Platform\Licensing\InstallationCode;
use ZionEX\Platform\Licensing\LicenseException;
use ZionEX\Platform\Licensing\LicenseKey;
use ZionEX\Platform\Licensing\Signer;

final class LicenseKeyTest extends TestCase
{
    /** Signed by the Suite's own LicenseKey/Signer (seed 0x07 × 32, kid t1): proves the two agree byte for byte. */
    private const SUITE_KEY = 'SYN1-eyJjdXN0b21lciI6IkFrd2FhYmEgU3RvcmVzL0FjY3JhIMOpIiwiZWRpdGlvbiI6InBoYXJtYWN5IiwiZXhwaXJlc19hdCI6IjIwMjctMDYtMzAiLCJraWQiOiJ0MSIsImxpY2Vuc2VfaWQiOiIwMTlhMDAwMC0xMTExLTcwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJsaW1pdHMiOnsiYnJhbmNoZXMiOm51bGwsInVzZXJzIjo1fSwibW9kdWxlcyI6WyJwaGFybWFjeSIsInN0b3JlZnJvbnQiXSwicHJvZHVjdCI6Inppb25leCIsInYiOjF9.8zCtAzB_xEjGXolJaqvBdea5CBWgN4WI1R1j7gywoX0J2FPCRf6GeE-CpxhGm0nhoosLhZT8onGBQCetsGVIDw';

    private const SUITE_PUBLIC = '6kpsY+KcUgq+9VB7Ey7F+ZVHdq6+vnuSQh7qaRRG0iw=';

    private function payload(array $more = []): array
    {
        return $more + ['v' => 1, 'kid' => 't1', 'license_id' => '019a0000-1111-7000-8000-000000000001', 'expires_at' => '2027-06-30',
            'customer' => 'Akwaaba Stores/Accra é', 'limits' => ['users' => 5, 'branches' => null], 'modules' => ['pharmacy', 'storefront'],
            'product' => 'zionex', 'edition' => 'pharmacy'];
    }

    public function test_canonical_json_sorts_object_keys_keeps_lists_and_leaves_slashes_and_unicode_alone(): void
    {
        $this->assertSame('{"customer":"Akwaaba Stores/Accra é","edition":"pharmacy","expires_at":"2027-06-30","kid":"t1",'
            .'"license_id":"019a0000-1111-7000-8000-000000000001","limits":{"branches":null,"users":5},"modules":["pharmacy","storefront"],'
            .'"product":"zionex","v":1}', Signer::canonical($this->payload()));
    }

    public function test_a_key_signed_by_the_suite_verifies_here_and_one_signed_here_is_identical(): void
    {
        $keys = Signer::keys(['t1' => self::SUITE_PUBLIC]);
        $this->assertEquals($this->payload(), LicenseKey::verify(self::SUITE_KEY, $keys));
        $pair = sodium_crypto_sign_seed_keypair(str_repeat("\x07", 32));
        $this->assertSame(self::SUITE_KEY, LicenseKey::issue($this->payload(), sodium_crypto_sign_secretkey($pair)));
        $this->assertEquals($this->payload(), LicenseKey::verify(chunk_split(self::SUITE_KEY, 40, "\n"), $keys), 'line breaks from e-mail are ignored');
    }

    public function test_it_refuses_an_untrusted_key_a_changed_payload_and_text_that_is_not_a_key(): void
    {
        $other = sodium_crypto_sign_keypair();
        $forged = LicenseKey::issue($this->payload(), sodium_crypto_sign_secretkey($other));
        $keys = Signer::keys(['t1' => self::SUITE_PUBLIC, 'bad' => 'not base64!']);
        $this->assertArrayNotHasKey('bad', $keys);

        $fails = function (string $key, string $message) use ($keys): void {
            try {
                LicenseKey::verify($key, $keys, 'SyncLytics');
                $this->fail("Accepted: {$key}");
            } catch (LicenseException $e) {
                $this->assertStringContainsString($message, $e->getMessage());
                $this->assertSame('license_invalid', $e->reason);
            }
        };
        $fails($forged, 'not issued by SyncLytics');
        [, $sig] = explode('.', substr(self::SUITE_KEY, 5));
        $changed = 'SYN1-'.Signer::b64(Signer::canonical($this->payload(['limits' => ['users' => 500, 'branches' => null]]))).'.'.$sig;
        $fails($changed, 'signature check failed');
        $fails('hello', 'not a licence key');
        $fails('SYN1-'.Signer::b64('{"v":2}').'.x', 'damaged');
        $fails(LicenseKey::issue($this->payload(['kid' => 'unknown']), sodium_crypto_sign_secretkey($other)), 'signature check failed');
    }

    public function test_installation_codes_round_trip_and_reject_other_text(): void
    {
        $code = InstallationCode::make('inst-1', 'abc123', null);
        $this->assertStringStartsWith('SYNREQ-', $code);
        $this->assertSame(['build_id' => null, 'fingerprint' => 'abc123', 'installation_id' => 'inst-1'], InstallationCode::read("  {$code}\n"));
        $this->assertSame('unknown', InstallationCode::read('SYNREQ-'.Signer::b64('{"installation_id":"x"}'))['fingerprint']);
        $this->expectException(LicenseException::class);
        InstallationCode::read('SYN1-abc');
    }
}
