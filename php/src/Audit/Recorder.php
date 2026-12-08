<?php

namespace ZionEX\Platform\Audit;

use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * The one way domain services change data: the change, its audit row and its outbox event in one transaction; any
 * exception rolls back all three. An app passes a guard (for example "refuse when the licence is read-only") that
 * runs before every transaction.
 */
final class Recorder
{
    private ?Closure $guard = null;

    public function __construct(public readonly AuditLog $audit, public readonly Outbox $outbox) {}

    /** Run before every change, e.g. fn () => $licence->assertWritable(). */
    public function guardWith(?Closure $guard): void
    {
        $this->guard = $guard;
    }

    /**
     * @template T
     *
     * @param  callable(): T  $mutation
     * @return T
     */
    public function transaction(callable $mutation): mixed
    {
        if ($this->guard) {
            ($this->guard)();
        }

        return DB::transaction($mutation, 3);
    }

    /** A model's unsaved changes as field => [before, after]. */
    public static function diff(Model $model, array $ignore = ['updated_at', 'created_at', 'version']): array
    {
        $changes = [];
        foreach ($model->getDirty() as $field => $after) {
            if (! in_array($field, $ignore, true)) {
                $changes[$field] = [$model->exists ? $model->getOriginal($field) : null, $model->getAttribute($field)];
            }
        }

        return $changes;
    }

    /**
     * Save with an audit row and an outbox event; a save with no change writes nothing. A model with a version column
     * (default 1 in its $attributes) has it raised on every update, for optimistic locking and sync.
     */
    public function save(Actor $actor, Model $model, string $action, ?string $reason = null, ?string $branchId = null, array $meta = []): Model
    {
        return $this->transaction(function () use ($actor, $model, $action, $reason, $branchId, $meta) {
            $changes = self::diff($model);
            if ($model->exists && $changes === []) {
                return $model;
            }
            if ($model->exists && array_key_exists('version', $model->getAttributes())) {
                $model->setAttribute('version', (int) $model->getOriginal('version') + 1);
            }
            $model->save();
            $this->audit->record($actor, $action, $model, $changes, $reason, $branchId);
            $this->outbox->publish($actor, $model, $action, ['changes' => array_keys($changes)] + $meta);

            return $model;
        });
    }
}
