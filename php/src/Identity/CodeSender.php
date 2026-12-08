<?php

namespace ZionEX\Platform\Identity;

use SensitiveParameter;

/**
 * Sends a sign-in code to a person, by whatever the app has (WhatsApp, SMS, e-mail). The app binds its own.
 * Returns where it went, masked for the screen ("WhatsApp …2222", "e-mail a…@x.com"), or null if it could not send.
 */
interface CodeSender
{
    public function send(TwoStepUser $user, #[SensitiveParameter] string $code, int $minutes): ?string;
}
