<?php

namespace ZionEX\Platform\Identity\Passkeys;

use Spatie\LaravelPasskeys\Actions\GeneratePasskeyRegisterOptionsAction;
use Webauthn\AuthenticatorSelectionCriteria;

/**
 * A passkey counts as a second step, so the device must check the person (PIN, fingerprint, face): "preferred" would
 * let a bare security key through. The passkey is kept on the device (resident), so sign-in needs no user name.
 * Set as spatie/laravel-passkeys' generate_passkey_register_options action (config passkeys.actions).
 */
class RegisterOptions extends GeneratePasskeyRegisterOptionsAction
{
    public function authenticatorSelection(): AuthenticatorSelectionCriteria
    {
        return new AuthenticatorSelectionCriteria(
            userVerification: AuthenticatorSelectionCriteria::USER_VERIFICATION_REQUIREMENT_REQUIRED,
            residentKey: AuthenticatorSelectionCriteria::RESIDENT_KEY_REQUIREMENT_REQUIRED,
        );
    }

    protected function challenge(): string
    {
        return random_bytes(32);
    }
}
