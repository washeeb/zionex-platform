<?php

namespace ZionEX\Platform\Audit;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use LogicException;
use RuntimeException;

/**
 * Tamper-evident audit trail, as in the Suite: each row's hash = HMAC(key, previous hash . canonical row), one chain
 * per tenant. Rows are written inside the caller's transaction, so a rolled-back change leaves no row and a committed
 * change always has one. On PostgreSQL the table refuses updates and deletes.
 *
 * A model can list fields to hide with auditRedacted(): their values are never stored, only that they changed.
 */
final class AuditLog
{
    /** Fields that form the hashed body, in fixed order. */
    public const HASHED = [
        'id', 'tenant_id', 'seq', 'actor_id', 'actor_name', 'source', 'action', 'subject_type',
        'subject_id', 'branch_id', 'device_id', 'origin_node', 'changes', 'reason', 'occurred_at',
    ];

    /** Never stored, whatever the model says. */
    public const SECRETS = ['password', 'pin_hash', 'app_authentication_secret', 'app_authentication_recovery_codes',
        'enrollment_code_hash', 'remember_token', 'public_key'];

    /**
     * @param  array<string, array{0: mixed, 1: mixed}>  $changes  field => [before, after]
     * @return array<string, mixed> the row as written
     */
    public function record(Actor $actor, string $action, Model|string $subject, array $changes = [], ?string $reason = null, ?string $branchId = null): array
    {
        if (! is_string($subject) && method_exists($subject, 'auditRedacted')) {
            foreach ($subject->auditRedacted() as $field) {
                if (array_key_exists($field, $changes)) {
                    $changes[$field] = ['[redacted]', '[recorded]'];
                }
            }
        }

        return $this->recordRef($actor, $action, is_string($subject) ? $subject : self::typeOf($subject),
            is_string($subject) ? null : (string) $subject->getKey(), $changes, $reason, $branchId);
    }

    /** Same as record(), for a subject known only by type and id. */
    public function recordRef(Actor $actor, string $action, string $subjectType, ?string $subjectId, array $changes = [], ?string $reason = null, ?string $branchId = null): array
    {
        if (DB::transactionLevel() === 0) {
            throw new LogicException('Audit rows must be written inside the domain transaction.');
        }

        $head = DB::table('audit_chain_heads')->where('tenant_id', $actor->tenantId)->lockForUpdate()->first();
        if (! $head) {
            DB::table('audit_chain_heads')->insert(['tenant_id' => $actor->tenantId, 'last_seq' => 0, 'last_hash' => str_repeat('0', 64)]);
            $head = DB::table('audit_chain_heads')->where('tenant_id', $actor->tenantId)->lockForUpdate()->first();
        }

        $now = now();
        $row = [
            'id' => (string) Str::uuid7(),
            'tenant_id' => $actor->tenantId,
            'seq' => (int) $head->last_seq + 1,
            'actor_id' => $actor->id,
            'actor_name' => $actor->name,
            'source' => $actor->source,
            'action' => $action,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'branch_id' => $branchId,
            'device_id' => $actor->deviceId,
            'origin_node' => (string) config('zionex.node_id'),
            // Through JSON, so the hashed form equals what the database gives back when verifying.
            'changes' => json_decode(json_encode(self::redact($changes)), true),
            'reason' => $reason,
            // Seconds: the column round-trips them exactly, so the verifier can rebuild the hash.
            'occurred_at' => $now->utc()->format('Y-m-d\TH:i:s\Z'),
        ];
        $row['prev_hash'] = $head->last_hash;
        $row['hash'] = self::hash($head->last_hash, $row);

        DB::table('audit_events')->insert(['changes' => json_encode($row['changes'] ?: new \stdClass), 'occurred_at' => $now->utc()->format('Y-m-d H:i:s'),
            'ip' => $actor->ip, 'request_id' => $actor->requestId, 'received_at' => $now] + $row);
        DB::table('audit_chain_heads')->where('tenant_id', $actor->tenantId)->update(['last_seq' => $row['seq'], 'last_hash' => $row['hash']]);

        return $row;
    }

    public static function hash(string $prevHash, array $row): string
    {
        $key = (string) config('zionex.audit_key');
        if ($key === '') {
            throw new RuntimeException('ZIONEX_AUDIT_KEY is not set; refusing to write unverifiable audit rows.');
        }
        $body = [];
        foreach (self::HASHED as $field) {
            $body[$field] = $row[$field] ?? null;
        }

        return hash_hmac('sha256', $prevHash.self::canonical($body), $key);
    }

    public static function canonical(mixed $value): string
    {
        if (is_array($value)) {
            if (! array_is_list($value)) {
                ksort($value);
            }
            $value = array_map(fn ($v) => is_array($v) ? json_decode(self::canonical($v), true) : $v, $value);
        }

        return json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
    }

    public static function typeOf(Model $model): string
    {
        return Str::snake(class_basename($model));
    }

    private static function redact(array $changes): array
    {
        foreach ($changes as $field => $pair) {
            if (in_array($field, self::SECRETS, true)) {
                $changes[$field] = ['[redacted]', '[changed]'];
            }
        }

        return $changes;
    }
}
