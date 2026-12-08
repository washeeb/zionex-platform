<?php

namespace ZionEX\Platform\Identity;

use Illuminate\Support\Facades\RateLimiter;

/**
 * A person's second step at sign-in, as in the Suite: the authenticator app when they set one up, then a code by
 * message when their administrator chose "Password and a code". The first one they have is asked for; they may
 * switch to another they have. At most 5 wrong codes, then a wait.
 */
final class TwoStep
{
    public const TRIES = 5;

    public const LABELS = [AuthenticatorApp::ID => 'Authenticator app', SignInCode::ID => 'Code by message'];

    /** @return array<string, AuthenticatorApp|SignInCode> the ways this person has, first one first */
    public static function enabled(TwoStepUser $user): array
    {
        $out = [];
        if (($app = app(AuthenticatorApp::class))->isEnabled($user)) {
            $out[AuthenticatorApp::ID] = $app;
        }
        if ($user->usesSignInCode() && app()->bound(CodeSender::class)) {
            $out[SignInCode::ID] = app(SignInCode::class);
        }

        return $out;
    }

    public static function has(TwoStepUser $user): bool
    {
        return self::enabled($user) !== [];
    }

    /** The way asked for first; a code by message is sent now. */
    public static function start(TwoStepUser $user): ?string
    {
        $first = array_key_first(self::enabled($user));
        if ($first === SignInCode::ID) {
            app(SignInCode::class)->send($user);
        }

        return $first;
    }

    /** Seconds to wait, or null when another try is allowed. */
    public static function tooManyTries(TwoStepUser $user): ?int
    {
        return RateLimiter::tooManyAttempts(self::key($user), self::TRIES) ? RateLimiter::availableIn(self::key($user)) : null;
    }

    public static function tried(TwoStepUser $user): void
    {
        RateLimiter::hit(self::key($user));
    }

    public static function cleared(TwoStepUser $user): void
    {
        RateLimiter::clear(self::key($user));
    }

    private static function key(TwoStepUser $user): string
    {
        return 'zionex:two-step:'.$user->getAuthIdentifier();
    }
}
