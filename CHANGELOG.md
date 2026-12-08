# Changelog

## 0.3.0

### Added
- **Sign-in** (`ZionEX\Platform\Identity`), from the Suite and made general:
  - `TwoStepUser`: what an app's user model provides (secret, recovery codes, "code by message").
  - `AuthenticatorApp`: 16-character secret, QR code, codes accepted once (replay protection), 8 single-use
    recovery codes kept hashed. Cache key prefixes in `zionex.identity.code_keys`.
  - `SignInCode` + `CodeSender`: a six-digit code by the app's own channel, once, for 10 minutes, at most three
    in 10 minutes; only its hash is kept, in the session.
  - `TwoStep`: which second steps a person has (authenticator first), and 5 wrong tries then a wait.
  - `Passkeys\RegisterOptions` / `AuthenticationOptions` for spatie/laravel-passkeys: the device must check the
    person, and the passkey lives on the device.
- Now requires `pragmarx/google2fa-qrcode`, `bacon/bacon-qr-code` and `spatie/laravel-passkeys`.

## 0.2.0

### Added
- **Audit trail and outbox** (`ZionEX\Platform\Audit`, Laravel), as in the Suite:
  - `AuditLog`: a tamper-evident HMAC chain per tenant, written inside the change's transaction; secrets and the
    model's `auditRedacted()` fields are never stored. On PostgreSQL the table refuses updates and deletes.
  - `AuditVerifier`: finds altered, missing or re-ordered rows.
  - `Outbox`: an event with a snapshot of the record, stored with the change.
  - `Recorder`: change + audit row + outbox event in one transaction, with an app guard (such as "read-only
    licence") before every change.
  - `PlatformServiceProvider` (auto-discovered): config `zionex.audit_key` / `zionex.node_id` and the migration.
- `Licensing\MachineFingerprint`: the server's identity for binding a licence (OS machine id and the PostgreSQL
  cluster id, hashed), as in the Suite.
- The package now needs `illuminate/database` and `illuminate/support` 13. Licensing still works without Laravel.
- CI runs the tests on SQLite and PostgreSQL.

## 0.1.0

### Added
- **Licensing** (`synclytics/zionex-platform`, `ZionEX\Platform\Licensing`):
  - `Signer`: Ed25519 over canonical JSON, the same bytes as the Suite and SES Licensing.
  - `LicenseKey`: read, check and (for the licence server and tests) sign `SYN1-` keys, with `product` and `edition`.
  - `InstallationCode`: make and read `SYNREQ-` codes.
  - `LicenceRules` + `LicenceContext`: the Suite's licence states (active, warning, grace, read-only) and messages,
    with no database or framework, so any app can use them.
- **Design tokens** (`@washeeb/zionex-tokens`): the brand navy and each edition's name and colours, as JS, types and
  CSS variables (`[data-edition="pharmacy"]` swaps them).
- CI for both, and a tag-driven release.
