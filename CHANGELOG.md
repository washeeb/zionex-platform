# Changelog

## Unreleased

### Fixed
- **Lists and dialogs read properly** (owner 2026-12-17): a table's columns take the room their content needs instead
  of equal shares, so a long summary is no longer squeezed beside half-empty columns (cells wrap with `break-word`,
  which leaves a column its natural width); a badge or a button keeps its words on one line inside its outline;
  dialog buttons that do not fit move to a second row instead of breaking their words (`styles.css`).
- **Amounts stay on one line**: `words.keepMoneyTogether` turns the space after a currency sign or code into a
  no-break space ("GH₵ 15.00" never splits); `DataTable` applies it to its text cells.

## 0.9.0

### Changed
- **Calm slate surfaces in every ZionEX app** (owner 2026-12-13): light pages soft off-white (#F8FAFC) with white
  cards, slate borders (#E2E8F0) and deep-slate text (#0F172A, #475569); dark pages deep slate (#0F172A) with cards a
  step lighter (#1E293B) and off-white and cool-grey text (#F1F5F9, #94A3B8). No pure black anywhere, the focus ring
  and disabled controls included. Links in the organisation's colour now read on the page as well as on cards.
- **ZionEX Zoe's colour is sky blue on slate** (#0284C7 light, #38BDF8 dark, icon #0C4A6E to #0F172A), gold kept as
  its second colour; it was wine and maroon.

## 0.8.0

### Added
- **Backup destinations** (`ZionEX\Platform\Backup\Destinations`), taken from the Suite: copy a backup to a folder
  (USB drive, second disk, network share), S3-compatible storage (Backblaze B2, Wasabi, AWS…), Google Drive or another
  server by SFTP; list the copies there newest first, fetch one back, delete old ones, and `test` a destination by
  writing and removing a small file. The app keeps its list of destinations (settings encrypted) and decides which
  types it allows (the Suite: off-site copies are a paid add-on; Zoe: free, owner 2026-12-13).
- Needs `illuminate/http`, `guzzlehttp/psr7` (2 or 3) and `phpseclib/phpseclib` 3.

## 0.7.1

- Licence messages: `LicenceContext` takes `licencePage` (where the app shows the licence, default "Settings → Licence")
  and `serverName` (default "head office"), so each app's messages use its own menu words. Zoe passes
  "Church → Licence" and "the server".

## 0.7.0

### Added
- **Backups** (`ZionEX\Platform\Backup`), taken from the Suite so every ZionEX app backs up the same way (ZionEX Zoe
  first, owner 2026-12-12). `BackupArchive` makes one encrypted file holding the database (pg_dump), the server's
  `.env` and the app's files; `verify` checks it, `drill` restores it into a scratch database and compares row counts,
  `restore` puts it back. `BackupCrypto` is the Suite's format (Argon2id and XChaCha20-Poly1305, "SYNBAK1"), so a
  backup made by either app reads in both. `PgTools` runs PostgreSQL's tools with the password kept off the command
  line. The app keeps the list of runs, the passphrase, the schedule and who may ask.
- A backup that names a file outside its own folders is refused before anything is written.

### Changed
- Needs `symfony/process` (every Laravel app already has it). Both npm packages are 0.7.0; the office UI needs
  tokens ^0.7.0.

## 0.6.0

### Added
- **Package files on every release.** The GitHub release carries `zionex-platform-<version>.zip` (the Composer
  package, for a Composer "artifact" repository) and both npm package files. An app can keep them in its own
  repository, so its client servers and CI need no access to this private repository (the Suite does, owner
  2026-12-11). Built by `scripts/composer_artifact.py`; the same commit gives the same file.

### Changed
- **`zionex.migrations`** (default `true`): an app that already has its own audit and outbox tables (the Suite) sets
  it to `false` in its `config/zionex.php`, and the platform's are not created. Apps that use them change nothing.
- Both npm packages are 0.6.0; the office UI needs tokens ^0.6.0.

## 0.5.0

### Added
- **Counted words** (owner 2026-12-11, after a review queue said "1 line(s) sold at a price different from the current
  one" and nobody could tell which line): `ZionEX\Platform\Support\Words` (PHP) and
  `@washeeb/zionex-office-ui/words` (browser, no React; also `words` from the package root). `count(3, 'line')` →
  "3 lines", `verb(n, 'has', 'have')`, `list([...])` → "A, B and 4 more", `qty('-2.000', 'BOX')` → "-2 BOX",
  `fit(text, 255)` cuts at a word. Every ZionEX product says "1 line" or "3 lines", never "line(s)".

### Changed
- Both npm packages are 0.5.0; the office UI needs tokens ^0.5.0.

## 0.4.0

### Added
- **`@washeeb/zionex-office-ui`**, a new npm package: the ZionEX back office's look and building blocks, taken from
  the Suite and made shared, so every ZionEX product looks like ZionEX in its own variation.
  - The frame (`Shell`) in both looks (menu across the top or at the side; a phone always gets the top), with the
    organisation's name and logo first and "Powered by" the product, search (Ctrl+K or /) over pages, actions and
    records, Create, To-do, Recent pages, Favourites, the calculator, the bell and the person's menu.
  - `ZionexProvider` (theme with WCAG contrast, light and dark), `AuthFrame` (sign-in page), `ReportProblem`,
    connection notices, the unsaved-changes question, idle sign-out helpers.
  - Pages: `PageBody`, `PageHead`, `Card`, `Figures`, `DataTable`, `Pager`, `FilterPanel`, `ExportMenu`,
    `SaveBar` (pinned flush), `useLoad`.
  - The portal (`PortalBoard`, `Tiles`, `Reminders`): panels each person drags, hides and arranges.
  - `variation(key, artwork)`: the Suite (Business Portal, woven tiles) and **ZionEX Zoe** (Church Portal, wine to
    navy band, gold marker, stained-glass tiles, menu at the side).
- **Tokens:** `products.zoe` (wine `#9F1239`, gold `#C9A227`, symbol: cross), `look(key)`, CSS for
  `[data-product="zoe"]`, and artwork per product and edition under `@washeeb/zionex-tokens/artwork/<key>`
  (marks, logos, loader; Zoe's has a cross cut from the centre module).
- The repo is an npm workspace (`npm test` at the root runs both packages); CI runs it, and a release publishes
  both packages.

### Changed
- The church app is **ZionEX Zoe** (it was ZionEX Ecclesia): product key `zoe` in comments and tests.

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
