<?php

namespace ZionEX\Platform\Identity;

use SensitiveParameter;

/**
 * A person who can sign in with a second step. The app's user model implements it and decides how changes are saved
 * and audited (keep the secret encrypted and the recovery codes hashed).
 */
interface TwoStepUser
{
    public function getAuthIdentifier();

    /** The authenticator app's secret, or null when the app is not set up. */
    public function getAppAuthenticationSecret(): ?string;

    public function saveAppAuthenticationSecret(#[SensitiveParameter] ?string $secret): void;

    /** The name the authenticator app shows under the issuer (usually the e-mail address). */
    public function getAppAuthenticationHolderName(): string;

    /** @return list<string>|null hashed recovery codes */
    public function getAppAuthenticationRecoveryCodes(): ?array;

    /** @param  list<string>|null  $codes  hashed recovery codes */
    public function saveAppAuthenticationRecoveryCodes(#[SensitiveParameter] ?array $codes): void;

    /** Whether this person's second step is a code by message (their administrator chose "Password and a code"). */
    public function usesSignInCode(): bool;
}
