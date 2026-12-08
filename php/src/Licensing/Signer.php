<?php

namespace ZionEX\Platform\Licensing;

/**
 * Ed25519 signatures over canonical JSON (keys sorted, lists kept in order, slashes and Unicode unescaped), as used by
 * licence keys, check-in replies, release manifests and build stamps. Byte-for-byte the same as the Suite's
 * App\Domain\Licensing\Signer and SES Licensing's Rust signer, so a key signed by either checks here.
 */
final class Signer
{
    public static function canonical(array $data): string
    {
        $sort = function ($v) use (&$sort) {
            if (is_array($v)) {
                if (! array_is_list($v)) {
                    ksort($v);
                }

                return array_map($sort, $v);
            }

            return $v;
        };

        return json_encode($sort($data), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    public static function b64(string $bin): string
    {
        return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
    }

    public static function unb64(string $s): string|false
    {
        return base64_decode(strtr($s, '-_', '+/').str_repeat('=', (4 - strlen($s) % 4) % 4), true);
    }

    public static function sign(array $data, string $secretKey): string
    {
        return self::b64(sodium_crypto_sign_detached(self::canonical($data), $secretKey));
    }

    public static function verify(array $data, string $signature, string $publicKey): bool
    {
        $sig = self::unb64($signature);
        if ($sig === false || strlen($sig) !== SODIUM_CRYPTO_SIGN_BYTES || strlen($publicKey) !== SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES) {
            return false;
        }

        return sodium_crypto_sign_verify_detached($sig, self::canonical($data), $publicKey);
    }

    /**
     * Raw public keys by key id, from base64 strings (as kept in an app's config). Entries that are not valid base64
     * are left out rather than trusted.
     *
     * @param  array<string, string>  $base64Keys
     * @return array<string, string>
     */
    public static function keys(array $base64Keys): array
    {
        $keys = [];
        foreach ($base64Keys as $kid => $b64) {
            $k = base64_decode((string) $b64, true);
            if ($k !== false && strlen($k) === SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES) {
                $keys[$kid] = $k;
            }
        }

        return $keys;
    }
}
