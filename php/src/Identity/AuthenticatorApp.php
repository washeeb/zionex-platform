<?php

namespace ZionEX\Platform\Identity;

use Closure;
use Illuminate\Cache\Lock;
use Illuminate\Cache\Repository;
use Illuminate\Contracts\Cache\LockProvider;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use PragmaRX\Google2FAQRCode\Google2FA;
use SensitiveParameter;

/**
 * Two-step sign-in with an authenticator app, as in the Suite:
 *   - a 16-character secret, kept encrypted on the person;
 *   - 8 recovery codes, "10 letters-10 letters", kept hashed; each works once;
 *   - a code is accepted within 8 periods either side (4 minutes), and once accepted no earlier or equal code works
 *     again, so someone who saw a code cannot reuse it.
 *
 * The cache keys that remember the last accepted code are set in config (zionex.identity.code_keys), so an app that
 * already has its own can keep them and nobody's replay protection resets on the switch.
 */
final class AuthenticatorApp
{
    public const ID = 'app';

    public const RECOVERY_CODES = 8;

    public const WINDOW = 8;

    public function __construct(private Google2FA $google2fa) {}

    public function isEnabled(TwoStepUser $user): bool
    {
        return filled($user->getAppAuthenticationSecret());
    }

    public function generateSecret(): string
    {
        return $this->google2fa->generateSecretKey(16);
    }

    /** The picture to scan: the issuer (the church's or company's name) and the person, as the app will show them. */
    public function qrCodeDataUri(TwoStepUser $user, #[SensitiveParameter] string $secret, ?string $issuer = null): string
    {
        $qr = $this->google2fa->getQRCodeInline(strip_tags($issuer ?? (string) config('app.name')), $user->getAppAuthenticationHolderName(), $secret);

        return str_starts_with($qr, 'data:') ? $qr : 'data:image/svg+xml;base64,'.base64_encode($qr);
    }

    /** @return list<string> */
    public function generateRecoveryCodes(): array
    {
        return array_map(fn () => Str::random(10).'-'.Str::random(10), range(1, self::RECOVERY_CODES));
    }

    /** @param  list<string>|null  $codes */
    public function saveRecoveryCodes(TwoStepUser $user, #[SensitiveParameter] ?array $codes): void
    {
        $user->saveAppAuthenticationRecoveryCodes($codes === null ? null : array_map(fn (string $c) => Hash::make($c), $codes));
    }

    /** The code the app shows now (tests). */
    public function currentCode(#[SensitiveParameter] string $secret): string
    {
        return $this->google2fa->getCurrentOtp($secret);
    }

    /** Whether the code is right. With $once, a code (and every earlier one) is accepted only once. */
    public function verifyCode(#[SensitiveParameter] string $code, #[SensitiveParameter] string $secret, bool $once = false): bool
    {
        if (! $once) {
            return (bool) $this->google2fa->verifyKey($secret, $code, self::WINDOW);
        }
        $keys = array_map(fn (string $prefix) => $prefix.hash('sha256', $secret), self::codeKeys());

        return $this->withLock($keys[0].':lock', function (?Lock $lock, Repository $cache) use ($keys, $code, $secret): bool {
            $last = $this->lastAccepted($cache, $keys);
            if ($last === false) {
                return false;
            }
            $period = $this->google2fa->verifyKeyNewer($secret, $code, $last ?? $this->google2fa->getTimestamp() - self::WINDOW - 1, self::WINDOW);
            if ($period === false) {
                return false;
            }
            $last = $this->lastAccepted($cache, $keys);
            if ($last === false || ($last !== null && $period <= $last) || ($lock !== null && ! $lock->isOwnedByCurrentProcess())) {
                return false;
            }
            foreach ($keys as $k) {
                $cache->forever($k, $period);
            }

            return true;
        });
    }

    /** A recovery code: right and not used yet; it is then used up. */
    public function verifyRecoveryCode(TwoStepUser&Model $user, #[SensitiveParameter] string $code): bool
    {
        $lock = 'zionex:two-step:recovery:'.hash('sha256', $user::class.':'.$user->getAuthIdentifier()).':lock';

        return $this->withLock($lock, fn (?Lock $held) => DB::transaction(function () use ($user, $code, $held): bool {
            /** @var (TwoStepUser&Model)|null $locked */
            $locked = $user::query()->whereKey($user->getKey())->lockForUpdate()->first();
            $left = [];
            $ok = false;
            foreach ($locked?->getAppAuthenticationRecoveryCodes() ?? [] as $hash) {
                if (! $ok && Hash::check($code, $hash)) {
                    $ok = true;

                    continue;
                }
                $left[] = $hash;
            }
            if (! $ok || ($held !== null && ! $held->isOwnedByCurrentProcess())) {
                return false;
            }
            $locked->saveAppAuthenticationRecoveryCodes($left);
            $user->setRawAttributes($locked->getAttributes(), true);

            return true;
        }));
    }

    /** @return list<string> key prefixes; the secret's SHA-256 is added to each */
    private static function codeKeys(): array
    {
        $keys = config('zionex.identity.code_keys');

        return $keys ? array_values($keys) : ['zionex:two-step:code:'];
    }

    /** @param  list<string>  $keys */
    private function lastAccepted(Repository $cache, array $keys): int|false|null
    {
        $last = null;
        foreach ($keys as $k) {
            $t = $cache->get($k);
            if (is_string($t) && ctype_digit($t)) {
                $t = (int) $t;
            }
            if ($t === null) {
                continue;
            }
            if (! is_int($t)) {
                return false;
            }
            $last = $last === null ? $t : max($last, $t);
        }

        return $last;
    }

    /** @param  Closure(?Lock, Repository): bool  $run */
    private function withLock(string $name, Closure $run): bool
    {
        /** @var Repository $cache */
        $cache = Cache::store();
        $store = $cache->getStore();
        $lock = $store instanceof LockProvider ? $store->lock($name, 60) : null;
        if (! $lock instanceof Lock) {
            return $run(null, $cache);
        }

        return $lock->block(10, fn () => $run($lock, $cache));
    }
}
