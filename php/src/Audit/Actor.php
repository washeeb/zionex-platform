<?php

namespace ZionEX\Platform\Audit;

/**
 * Who is making a change. Captured on the server (never taken from a request body) and kept by name in audit rows,
 * so renaming a person never rewrites history. tenantId is the church, company or denomination the change belongs to.
 */
final readonly class Actor
{
    public function __construct(
        public ?string $id,
        public string $name,
        public string $source, // web | api | pos | app | cli | system | sync
        public string $tenantId,
        public ?string $deviceId = null,
        public ?string $ip = null,
        public ?string $requestId = null,
        public ?object $user = null,
    ) {}

    /** A named service identity for installers, migrations and jobs: never a made-up person. */
    public static function system(string $tenantId, string $name, string $source = 'system'): self
    {
        return new self(id: null, name: $name, source: $source, tenantId: $tenantId);
    }
}
