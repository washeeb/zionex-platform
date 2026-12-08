<?php

namespace ZionEX\Platform\Identity;

use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use SensitiveParameter;

/**
 * Second step by a six-digit code sent to the person (the app's CodeSender: WhatsApp, SMS or e-mail), as in the
 * Suite. It works once for 10 minutes. The code is never stored or logged: only its hash, in the person's session.
 * At most three are sent in 10 minutes.
 */
final class SignInCode
{
    public const ID = 'signin_code';

    public const MINUTES = 10;

    public const SENDS = 3;

    public function __construct(private CodeSender $sender) {}

    public function isEnabled(TwoStepUser $user): bool
    {
        return $user->usesSignInCode();
    }

    /** Send a new code. Returns where it went, or null when too many were sent or it could not be sent. */
    public function send(TwoStepUser $user): ?string
    {
        $key = 'zionex:signin-code:'.$user->getAuthIdentifier();
        if (RateLimiter::tooManyAttempts($key, self::SENDS)) {
            return null;
        }
        RateLimiter::hit($key, self::MINUTES * 60);
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        session()->put($this->sessionKey($user), [Hash::make($code), now()->addMinutes(self::MINUTES)->getTimestamp()]);

        return $this->sender->send($user, $code, self::MINUTES);
    }

    public function verify(TwoStepUser $user, #[SensitiveParameter] string $code): bool
    {
        [$hash, $until] = session($this->sessionKey($user)) ?? [null, 0];
        if (! $hash || now()->getTimestamp() > $until || ! Hash::check(trim($code), $hash)) {
            return false;
        }
        session()->forget($this->sessionKey($user));

        return true;
    }

    public static function maskEmail(string $email): string
    {
        [$name, $domain] = array_pad(explode('@', $email, 2), 2, '');

        return mb_substr($name, 0, 1).'…@'.$domain;
    }

    private function sessionKey(TwoStepUser $user): string
    {
        return 'zionex:signin_code:'.$user->getAuthIdentifier();
    }
}
