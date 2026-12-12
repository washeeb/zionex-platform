<?php

namespace ZionEX\Platform\Licensing;

use DateTimeImmutable;

/**
 * The licence state of an installation, from a verified key payload and what the app knows about itself
 * (owner decisions 2026-10-15 and 2026-12-06, as in the Suite's LicenseManager):
 *
 *   active     all good
 *   warning    expiry within warnDays, licence server not reached for a while, or the server was moved
 *   grace      expired less than grace_days ago: everything still works, with a banner
 *   read_only  after the grace period, revoked, a modified copy, a key for another product or edition, another
 *              installation, a move not re-activated, or no check-in for too long. Data can be viewed, nothing else.
 *
 * "unlicensed" (no key at all) and a key that fails LicenseKey::verify() are the app's to report; this judges a key
 * that verified. The result's movedSince is set when a move is first seen, so the app can store it.
 */
final class LicenceRules
{
    /**
     * @return array{state: string, read_only: bool, message: ?string, license_id: string, short: string, customer: ?string, expires_at: string,
     *               days_left: int, limits: array, features: ?array, modules: ?array, checkin_url: ?string, product: string, edition: string,
     *               moved_since: ?DateTimeImmutable}
     */
    public static function evaluate(array $p, LicenceContext $c): array
    {
        $now = $c->now;
        $tz = $now->getTimezone();
        $grace = (int) ($p['grace_days'] ?? 14);
        $expires = new DateTimeImmutable((string) $p['expires_at'], $tz);
        $graceEnd = $expires->modify("+{$grace} days");
        $day = fn (DateTimeImmutable $d): string => $d->format('j M Y');
        $ask = "Ask {$c->vendorContact}";

        $status = ['license_id' => (string) $p['license_id'], 'short' => strtoupper(substr(str_replace('-', '', (string) $p['license_id']), -8)),
            'customer' => $p['customer'] ?? null, 'expires_at' => $expires->format(DATE_ATOM),
            'days_left' => (int) floor(($expires->getTimestamp() - $now->getTimestamp()) / 86400), 'limits' => $p['limits'] ?? [],
            'features' => $p['features'] ?? null, 'modules' => $p['modules'] ?? null, 'checkin_url' => $p['server_url'] ?? null,
            'product' => $p['product'] ?? 'zionex', 'edition' => $p['edition'] ?? 'suite', 'moved_since' => $c->movedSince];

        $readOnly = [];
        $warnings = [];
        if ($now >= $graceEnd) {
            $readOnly[] = "The licence expired on {$day($expires)} and the grace period has ended. Renew it to continue — you can still view your data.";
        } elseif ($now >= $expires) {
            $warnings[] = "The licence expired on {$day($expires)}. Everything keeps working until {$day($graceEnd)}; renew before then.";
        } elseif ($now >= $expires->modify("-{$c->warnDays} days")) {
            $warnings[] = "The licence expires on {$day($expires)}. Contact {$c->vendorContact} to renew.";
        }
        if ($c->revoked) {
            $readOnly[] = "This licence was withdrawn by {$c->vendor}".($c->revokedMessage ? ": {$c->revokedMessage}" : '.');
        }
        if ($c->tampered) {
            $readOnly[] = "This copy of the software has been modified, so it is read-only. Reinstall the release from {$c->vendorContact}.";
        }

        // A key names its product and edition; one without them is a ZionEX Suite key.
        $product = $status['product'];
        if ($product !== $c->product) {
            $readOnly[] = 'This licence key is for '.($c->productNames[$product] ?? $product).", not {$c->appName}. {$ask} for the key for this software.";
        }
        $keyEdition = $status['edition'];
        if ($c->editionIndustry !== null && $keyEdition !== 'suite' && $keyEdition !== $c->edition) {
            $readOnly[] = 'This licence is for '.($c->editionNames[$keyEdition] ?? $keyEdition).", but this copy is {$c->appName}."
                ." {$ask} for a {$c->appName} licence, or for the copy your licence is for.";
        }
        if ($c->editionIndustry !== null && $status['modules'] !== null && ! in_array($c->editionIndustry, $status['modules'], true)) {
            $readOnly[] = "This copy is {$c->appName}, but the licence does not include {$c->moduleName($c->editionIndustry)}."
                ." {$ask} for a {$c->appName} licence, or for the copy your licence is for.";
        }
        $absent = $c->editionModules !== null ? array_values(array_diff($status['modules'] ?? [], $c->editionModules)) : [];
        if ($absent) {
            $warnings[] = 'Your licence includes '.implode(', ', array_map($c->moduleName(...), $absent)).", which this copy of {$c->appName}"
                ." does not contain yet. {$ask} for the update that adds ".(count($absent) === 1 ? 'it' : 'them').'.';
        }

        if ($c->installationId !== null) {
            if (($p['installation_id'] ?? null) !== $c->installationId) {
                $readOnly[] = "This licence was issued for a different installation. {$ask} for a key for this one ({$c->licencePage} shows its code).";
            }
            $fp = $p['fingerprint'] ?? null;
            if (! empty($fp) && $fp !== 'unknown' && $c->fingerprint !== 'unknown' && $fp !== $c->fingerprint) {
                $since = $status['moved_since'] ??= $now;
                $until = $since->modify("+{$grace} days");
                $msg = "The software is now running on a different server. Ask {$c->vendorContact} to re-activate it ({$c->licencePage})";
                $now >= $until ? $readOnly[] = "{$msg}." : $warnings[] = "{$msg} before {$day($until)}.";
            }
            if (! empty($p['server_url']) && ! empty($p['checkin_days']) && $c->lastCheckin !== null) {
                $last = $c->lastCheckin;
                $due = $last->modify('+'.(int) $p['checkin_days'].' days');
                if ($now >= $due->modify("+{$grace} days")) {
                    $readOnly[] = "The licence server has not been reached since {$day($last)}. Connect {$c->serverName} to the internet to continue.";
                } elseif ($now >= $due) {
                    $warnings[] = "The licence server has not been reached since {$day($last)}. Connect {$c->serverName} to the internet before {$day($due->modify("+{$grace} days"))}.";
                }
            }
        }

        if ($readOnly) {
            return ['state' => 'read_only', 'read_only' => true, 'message' => $readOnly[0]] + $status;
        }
        if ($warnings) {
            return ['state' => $now >= $expires ? 'grace' : 'warning', 'read_only' => false, 'message' => $warnings[0]] + $status;
        }

        return ['state' => 'active', 'read_only' => false, 'message' => null] + $status;
    }
}
