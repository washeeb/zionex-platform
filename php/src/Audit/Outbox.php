<?php

namespace ZionEX\Platform\Audit;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use LogicException;

/**
 * Transactional outbox: an event is stored with the change and delivered later (sync to other servers, the member
 * app, connectors). Each event carries a snapshot of the record, so a receiver can apply it on its own; delivery is
 * at least once and receivers skip an event id they have seen. Hidden fields (the model's $hidden) are left out of
 * the snapshot.
 */
final class Outbox
{
    /** @param  array  $meta  what happened, for people and connectors (the snapshot says what it is now) */
    public function publish(Actor $actor, Model $aggregate, string $eventType, array $meta = []): array
    {
        return $this->publishRaw($actor, AuditLog::typeOf($aggregate), (string) $aggregate->getKey(), (int) ($aggregate->getAttribute('version') ?? 1),
            $eventType, ['snapshot' => $aggregate->attributesToArray(), 'meta' => $meta]);
    }

    public function publishRaw(Actor $actor, string $aggregateType, string $aggregateId, int $version, string $eventType, array $payload, ?string $group = null): array
    {
        if (DB::transactionLevel() === 0) {
            throw new LogicException('Outbox events must be written inside the domain transaction.');
        }
        $row = [
            'id' => (string) Str::uuid7(),
            'tenant_id' => $actor->tenantId,
            'origin_node' => (string) config('zionex.node_id'),
            'aggregate_type' => $aggregateType,
            'aggregate_id' => $aggregateId,
            'aggregate_version' => $version,
            'event_type' => $eventType,
            'sync_group' => $group,
            'payload' => json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
            'correlation_id' => $actor->requestId,
            'occurred_at' => now(),
        ];
        DB::table('outbox_events')->insert($row);

        return $row;
    }
}
