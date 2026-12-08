<?php

namespace ZionEX\Platform\Licensing;

/**
 * A licence key: "SYN1-<payload>.<signature>" (base64url). The payload says who may run the software, on which
 * installation, until when and with what limits:
 *
 *   {v, kid, license_id, customer, installation_id, fingerprint, issued_at, expires_at, grace_days, checkin_days,
 *    server_url, limits: {branches, devices, users}, features: [...], modules: [...], product?, edition?, dev?}
 *
 * A limit of null means unlimited. product (zionex, ecclesia, …) and edition (suite, pharmacy, …) are written only
 * when chosen; a key without them is a ZionEX Suite key.
 */
final class LicenseKey
{
    public static function encode(array $payload, string $signature): string
    {
        return 'SYN1-'.Signer::b64(Signer::canonical($payload)).'.'.$signature;
    }

    /** Sign a payload with a vendor secret key and return the key text. For the licence server and tests only. */
    public static function issue(array $payload, string $secretKey): string
    {
        return self::encode($payload, Signer::sign($payload, $secretKey));
    }

    /** @return array{payload: array, signature: string} */
    public static function decode(string $key): array
    {
        $key = (string) preg_replace('/\s+/', '', $key);
        if (! str_starts_with($key, 'SYN1-') || substr_count($key, '.') !== 1) {
            throw new LicenseException('That is not a licence key for this software.');
        }
        [$p, $sig] = explode('.', substr($key, 5));
        $json = Signer::unb64($p);
        $payload = $json === false ? null : json_decode($json, true);
        if (! is_array($payload) || ($payload['v'] ?? null) !== 1 || empty($payload['license_id']) || empty($payload['expires_at'])) {
            throw new LicenseException('The licence key is damaged. Copy it again exactly as sent.');
        }

        return ['payload' => $payload, 'signature' => $sig];
    }

    /**
     * Decode and check the signature against the keys the app trusts (raw keys by id, see Signer::keys()).
     *
     * @param  array<string, string>  $trustedKeys
     */
    public static function verify(string $key, array $trustedKeys, string $vendor = 'SyncLytics'): array
    {
        $k = self::decode($key);
        $kid = $k['payload']['kid'] ?? null;
        if (! is_string($kid) || ! isset($trustedKeys[$kid]) || ! Signer::verify($k['payload'], $k['signature'], $trustedKeys[$kid])) {
            throw new LicenseException("This licence key was not issued by {$vendor} (signature check failed).");
        }

        return $k['payload'];
    }
}
