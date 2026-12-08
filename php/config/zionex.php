<?php

return [
    // HMAC key for the audit chain. Without it no audit row is written (an unverifiable trail is worse than none).
    'audit_key' => env('ZIONEX_AUDIT_KEY', env('ERP_AUDIT_KEY')),

    // This server's name in audit rows and outbox events (head office, a branch, an assembly server).
    'node_id' => env('ZIONEX_NODE_ID', env('ERP_NODE_ID', 'hq')),
];
