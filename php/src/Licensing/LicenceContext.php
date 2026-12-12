<?php

namespace ZionEX\Platform\Licensing;

use DateTimeImmutable;

/**
 * What an app knows about itself when it judges its licence. The app reads these from its own database and build;
 * LicenceRules does no input or output of its own.
 *
 * - product / productNames: this app's product key (zionex, zoe) and every product's display name.
 * - appName: the name this copy shows (ZionEX Pharmacy), for messages.
 * - edition: this copy's edition key (suite = every edition), its industry (null for the Suite) and the modules its
 *   build contains (null = all). editionNames gives every edition's display name; moduleNames every module's.
 * - installationId: null on a branch server, which takes the licence head office sends (no installation, machine or
 *   check-in checks there).
 * - movedSince: when this installation first saw a different machine fingerprint (null if never).
 * - lastCheckin: the last time the licence server answered (or the activation time).
 * - tampered: the app's own release-manifest check failed.
 * - licencePage: where the app shows the licence and the installation code, in its own menu words (Church → Licence).
 * - serverName: what the app calls the server that checks in, for "connect … to the internet" (head office, the server).
 */
final readonly class LicenceContext
{
    /**
     * @param  array<string, string>  $productNames
     * @param  array<string, string>  $editionNames
     * @param  array<string, string>  $moduleNames
     * @param  list<string>|null  $editionModules
     */
    public function __construct(
        public DateTimeImmutable $now,
        public string $product,
        public string $appName,
        public string $vendor,
        public string $vendorContact,
        public array $productNames = [],
        public string $edition = 'suite',
        public ?string $editionIndustry = null,
        public ?array $editionModules = null,
        public array $editionNames = [],
        public array $moduleNames = [],
        public ?string $installationId = null,
        public string $fingerprint = 'unknown',
        public ?DateTimeImmutable $movedSince = null,
        public ?DateTimeImmutable $lastCheckin = null,
        public bool $revoked = false,
        public ?string $revokedMessage = null,
        public bool $tampered = false,
        public int $warnDays = 30,
        public string $licencePage = 'Settings → Licence',
        public string $serverName = 'head office',
    ) {}

    public function moduleName(string $module): string
    {
        return $this->moduleNames[$module] ?? ucwords(str_replace('_', ' ', $module));
    }
}
