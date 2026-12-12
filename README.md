# ZionEX Platform

The parts every ZionEX app shares: the Suite (and its editions) and ZionEX Zoe. Private to SyncLytics.

| Package | What it is | Install |
|---|---|---|
| `synclytics/zionex-platform` (Composer) | PHP 8.4, Laravel 13. `ZionEX\Platform\Licensing`: licence keys, installation codes and the licence rules. `ZionEX\Platform\Audit`: audit trail, outbox and the recorder. `ZionEX\Platform\Identity`: authenticator app, codes by message, passkey options. `ZionEX\Platform\Backup`: encrypted backups, checks, restore drill and restore | Composer, from this Git repo |
| `@washeeb/zionex-tokens` (npm) | Brand, edition and product colours as JS and CSS variables, and each one's artwork (marks, logos, loader) | npm, from GitHub Packages |
| `@washeeb/zionex-office-ui` (npm) | The ZionEX back office (React + Fluent UI 9): frame, search, portal, lists, forms, sign-in page; each product in its own variation | npm, from GitHub Packages |

**Rule:** code moves here from the Suite **only when a second app needs it** (owner decision 2026-12-06), so neither
product waits on the other. Licensing is first because Zoe needs it on day one.

## Using it in an app

**Composer** (the app's `composer.json`):

```json
"repositories": [{ "type": "vcs", "url": "https://github.com/washeeb/zionex-platform" }],
"require": { "synclytics/zionex-platform": "^0.1" }
```

This repo is private, so Composer needs a GitHub token that can read it: on a PC, `composer config --global
github-oauth.github.com <token>`; in GitHub Actions, a repository secret passed as `COMPOSER_AUTH`. Never commit the
token.

**npm** (the app's `.npmrc`):

```
@washeeb:registry=https://npm.pkg.github.com
```

then `npm install @washeeb/zionex-tokens @washeeb/zionex-office-ui`. Reading needs a token with `read:packages` (`NODE_AUTH_TOKEN`).

### Licensing in a few lines

```php
use ZionEX\Platform\Licensing\{LicenceContext, LicenceRules, LicenseKey, LicenseException, Signer};

$payload = LicenseKey::verify($keyText, Signer::keys(config('license.public_keys')));   // throws LicenseException
$status = LicenceRules::evaluate($payload, new LicenceContext(
    now: new DateTimeImmutable(), product: 'zoe', appName: 'ZionEX Zoe',
    vendor: 'SyncLytics', vendorContact: 'SyncLytics (…)', installationId: $installationId, fingerprint: $fingerprint,
    lastCheckin: $lastCheckin, movedSince: $movedSince,
));
// $status['state']: active | warning | grace | read_only; store $status['moved_since'] if it is new.
```

The rules do no database or network work: the app reads its own state and passes it in. They match the Suite's
`LicenseManager` message for message; `LicenseKeyTest` checks a key signed by the Suite verifies here byte for byte.

### Backups in a few lines

```php
use ZionEX\Platform\Backup\{BackupArchive, PgTools};

$c = config('database.connections.pgsql');
$archive = new BackupArchive(new PgTools($c, (string) config('backup.pg_bin')));
$made = $archive->make($file, $passphrase, $workDir, ['files_dir' => storage_path('app'), 'skip' => ['backups'],
    'env_file' => base_path('.env'), 'counted' => ['members', 'gifts'], 'manifest' => ['app' => 'ZionEX Zoe']]);
$archive->verify($file, $passphrase, $workDir);   // readable, checksum right, pg_restore can read the dump
$archive->drill($file, $passphrase, $workDir);    // ['ok' => true, 'counts' => ['members' => [120, 120], …]]
```

Every method throws `BackupException` with words for the person who asked. The work folder is removed afterwards.

### Audit trail and outbox

Set `ZIONEX_AUDIT_KEY` (a long random secret, kept like a password) and `ZIONEX_NODE_ID`, run the migrations, then
change data only through the recorder:

```php
$recorder = app(\ZionEX\Platform\Audit\Recorder::class);
$recorder->guardWith(fn () => $licence->assertWritable());           // once, at boot
$recorder->save(Actor::system($churchId, 'Installer'), $assembly, 'assembly.created');
```

`tenant_id` has no foreign key in the package's tables; each app keeps its own tenant table.

## Versions

Semantic versioning, one version for the whole repo. An app pins `^0.x` and moves up on purpose, so a platform change
never breaks an app by surprise. To release:

1. Add `## X.Y.Z` to `CHANGELOG.md` and set `packages/tokens/package.json` and `packages/office-ui/package.json` to `X.Y.Z`.
2. Merge to `main`, then tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. The Release workflow tests, publishes both npm packages and makes the GitHub release. Composer reads the tag.

## Development

```
composer install && vendor/bin/phpunit
npm install && npm test        # both npm packages, from the root
```

### The office look in an app

```tsx
import '@washeeb/zionex-office-ui/styles.css'
import * as artwork from '@washeeb/zionex-tokens/artwork/zoe'
import { variation, ZionexProvider, Shell } from '@washeeb/zionex-office-ui'

const ZOE = variation('zoe', artwork)
// <ZionexProvider variation={ZOE} dark={dark}><Shell variation={ZOE} … /></ZionexProvider>
```

## Decisions

See `docs/decisions/`.
