<?php

namespace ZionEX\Platform\Licensing;

/**
 * The installation code a client sends to get a key: "SYNREQ-<base64url canonical JSON>" with the installation id,
 * the machine fingerprint and the build id. Not signed: it only tells the vendor what to bind the key to.
 */
final class InstallationCode
{
    public static function make(string $installationId, string $fingerprint, ?string $buildId): string
    {
        return 'SYNREQ-'.Signer::b64(Signer::canonical(['installation_id' => $installationId, 'fingerprint' => $fingerprint, 'build_id' => $buildId]));
    }

    /** @return array{installation_id: string, fingerprint: string, build_id: ?string} */
    public static function read(string $code): array
    {
        $code = trim($code);
        $json = str_starts_with($code, 'SYNREQ-') ? Signer::unb64(substr($code, 7)) : false;
        $data = $json === false ? null : json_decode($json, true);
        if (! is_array($data) || empty($data['installation_id'])) {
            throw new LicenseException('That is not an installation code (it starts with SYNREQ-).');
        }

        return $data + ['fingerprint' => 'unknown', 'build_id' => null];
    }
}
