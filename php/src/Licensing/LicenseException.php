<?php

namespace ZionEX\Platform\Licensing;

use RuntimeException;

/** A licence problem, with a plain message for the person and a code for the app (license_invalid, …). */
final class LicenseException extends RuntimeException
{
    public function __construct(string $message, public readonly string $reason = 'license_invalid')
    {
        parent::__construct($message);
    }
}
