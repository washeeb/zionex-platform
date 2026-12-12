<?php

namespace ZionEX\Platform\Tests\Licensing;

use DateTimeImmutable;
use DateTimeZone;
use PHPUnit\Framework\TestCase;
use ZionEX\Platform\Licensing\LicenceContext;
use ZionEX\Platform\Licensing\LicenceRules;

final class LicenceRulesTest extends TestCase
{
    private function at(string $d): DateTimeImmutable
    {
        return new DateTimeImmutable($d, new DateTimeZone('Africa/Accra'));
    }

    private function key(array $more = []): array
    {
        return $more + ['v' => 1, 'kid' => 't1', 'license_id' => '019a0000-1111-7000-8000-0000abcdef12', 'customer' => 'Test', 'installation_id' => 'inst-1',
            'fingerprint' => 'fp-1', 'expires_at' => '2027-06-30', 'grace_days' => 14, 'limits' => ['branches' => 2], 'modules' => null];
    }

    private function ctx(array $more = []): LicenceContext
    {
        return new LicenceContext(...$more + ['now' => $this->at('2027-01-10 09:00'), 'product' => 'zionex', 'appName' => 'ZionEX Suite',
            'vendor' => 'SyncLytics', 'vendorContact' => 'SyncLytics (024 000 0000)', 'productNames' => ['zionex' => 'ZionEX', 'zoe' => 'ZionEX Zoe'],
            'editionNames' => ['suite' => 'ZionEX Suite', 'pharmacy' => 'ZionEX Pharmacy', 'restaurant' => 'ZionEX Restaurant'],
            'moduleNames' => ['pharmacy' => 'Pharmacy', 'storefront' => 'Online store'], 'installationId' => 'inst-1', 'fingerprint' => 'fp-1']);
    }

    public function test_an_older_key_without_product_is_a_suite_key_and_active(): void
    {
        $s = LicenceRules::evaluate($this->key(), $this->ctx());
        $this->assertSame('active', $s['state']);
        $this->assertFalse($s['read_only']);
        $this->assertSame(['zionex', 'suite', 'ABCDEF12', 170], [$s['product'], $s['edition'], $s['short'], $s['days_left']]);
    }

    public function test_expiry_warns_then_grace_then_read_only(): void
    {
        $at = fn (string $d) => LicenceRules::evaluate($this->key(), $this->ctx(['now' => $this->at($d)]));
        $this->assertSame('warning', $at('2027-06-10')['state']);
        $this->assertStringContainsString('expires on 30 Jun 2027', $at('2027-06-10')['message']);
        $this->assertSame('grace', $at('2027-07-05')['state']);
        $this->assertStringContainsString('until 14 Jul 2027', $at('2027-07-05')['message']);
        $this->assertTrue($at('2027-07-14 00:00')['read_only']);
    }

    public function test_a_key_for_another_product_or_edition_is_read_only(): void
    {
        $s = LicenceRules::evaluate($this->key(['product' => 'zoe']), $this->ctx());
        $this->assertSame('read_only', $s['state']);
        $this->assertSame('This licence key is for ZionEX Zoe, not ZionEX Suite. Ask SyncLytics (024 000 0000) for the key for this software.', $s['message']);

        $pharmacy = ['edition' => 'pharmacy', 'editionIndustry' => 'pharmacy', 'editionModules' => ['core', 'pharmacy'], 'appName' => 'ZionEX Pharmacy'];
        $s = LicenceRules::evaluate($this->key(['product' => 'zionex', 'edition' => 'restaurant', 'modules' => ['restaurant']]), $this->ctx($pharmacy));
        $this->assertStringStartsWith('This licence is for ZionEX Restaurant, but this copy is ZionEX Pharmacy.', $s['message']);

        $s = LicenceRules::evaluate($this->key(['modules' => ['storefront']]), $this->ctx($pharmacy));
        $this->assertStringContainsString('the licence does not include Pharmacy', $s['message']);

        $s = LicenceRules::evaluate($this->key(['edition' => 'pharmacy', 'modules' => ['pharmacy', 'storefront']]), $this->ctx($pharmacy));
        $this->assertSame('warning', $s['state'], 'a module the copy lacks only warns');
        $this->assertStringContainsString('includes Online store, which this copy of ZionEX Pharmacy does not contain yet', $s['message']);

        $this->assertSame('active', LicenceRules::evaluate($this->key(['edition' => 'suite']), $this->ctx($pharmacy))['state'], 'a Suite key opens an edition copy');
        $this->assertSame('active', LicenceRules::evaluate($this->key(['edition' => 'pharmacy', 'modules' => ['pharmacy']]), $this->ctx())['state'], 'an edition key opens the Suite');
    }

    public function test_another_installation_a_move_and_a_missed_check_in(): void
    {
        $this->assertStringContainsString('different installation', LicenceRules::evaluate($this->key(), $this->ctx(['installationId' => 'inst-2']))['message']);

        $s = LicenceRules::evaluate($this->key(), $this->ctx(['fingerprint' => 'fp-2']));
        $this->assertSame('warning', $s['state']);
        $this->assertEquals($this->at('2027-01-10 09:00'), $s['moved_since'], 'the first sight of a move is handed back to be stored');
        $this->assertStringContainsString('before 24 Jan 2027', $s['message']);
        $this->assertTrue(LicenceRules::evaluate($this->key(), $this->ctx(['fingerprint' => 'fp-2', 'movedSince' => $this->at('2026-12-01')]))['read_only']);
        $this->assertSame('active', LicenceRules::evaluate($this->key(), $this->ctx(['fingerprint' => 'unknown']))['state']);

        $checkin = $this->key(['server_url' => 'https://licence.example', 'checkin_days' => 30]);
        $this->assertSame('active', LicenceRules::evaluate($checkin, $this->ctx(['lastCheckin' => $this->at('2027-01-01')]))['state']);
        $this->assertSame('warning', LicenceRules::evaluate($checkin, $this->ctx(['lastCheckin' => $this->at('2026-12-01')]))['state']);
        $this->assertTrue(LicenceRules::evaluate($checkin, $this->ctx(['lastCheckin' => $this->at('2026-11-01')]))['read_only']);

        // The default words are the Suite's; an app gives its own (Zoe: Church → Licence, the server).
        $this->assertStringContainsString('Connect head office to the internet', LicenceRules::evaluate($checkin, $this->ctx(['lastCheckin' => $this->at('2026-12-01')]))['message']);
        $zoe = ['licencePage' => 'Church → Licence', 'serverName' => 'the server'];
        $this->assertStringContainsString('Connect the server to the internet', LicenceRules::evaluate($checkin, $this->ctx($zoe + ['lastCheckin' => $this->at('2026-12-01')]))['message']);
        $this->assertStringContainsString('(Church → Licence shows its code)', LicenceRules::evaluate($this->key(), $this->ctx($zoe + ['installationId' => 'inst-2']))['message']);
        $this->assertStringContainsString('re-activate it (Church → Licence)', LicenceRules::evaluate($this->key(), $this->ctx($zoe + ['fingerprint' => 'fp-2']))['message']);

        $branch = $this->ctx(['installationId' => null, 'fingerprint' => 'fp-9', 'lastCheckin' => $this->at('2026-01-01')]);
        $this->assertSame('active', LicenceRules::evaluate($checkin, $branch)['state'], 'a branch server takes head office\'s licence as it is');
    }

    public function test_revoked_and_modified_copies_are_read_only(): void
    {
        $this->assertSame('This licence was withdrawn by SyncLytics: unpaid', LicenceRules::evaluate($this->key(), $this->ctx(['revoked' => true, 'revokedMessage' => 'unpaid']))['message']);
        $this->assertStringContainsString('has been modified', LicenceRules::evaluate($this->key(), $this->ctx(['tampered' => true]))['message']);
    }
}
