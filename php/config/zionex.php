<?php

return [
    // The platform's own tables (audit trail and outbox). An app that already has its own, such as the Suite, sets this
    // to false in its config/zionex.php so they are not created twice; every other app leaves it on.
    'migrations' => true,

    // HMAC key for the audit chain. Without it no audit row is written (an unverifiable trail is worse than none).
    'audit_key' => env('ZIONEX_AUDIT_KEY', env('ERP_AUDIT_KEY')),

    // This server's name in audit rows and outbox events (head office, a branch, an assembly server).
    'node_id' => env('ZIONEX_NODE_ID', env('ERP_NODE_ID', 'hq')),

    'identity' => [
        // Cache key prefixes remembering each secret's last accepted authenticator code (replay protection). An app
        // moving from its own keys lists them here too, so nobody's protection resets on the switch.
        'code_keys' => ['zionex:two-step:code:'],
    ],
];
