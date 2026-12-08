# Starting the ZionEX Platform (2026-12-08)

**Asked:** step 3 of the product-line plan (Suite repo `docs/decisions/2026-12-06-zionex-product-line.md`): shared
packages that the Suite and ZionEX Ecclesia both use.

**Decided (owner, 2026-12-08):**
- The first release holds the repo, its packaging and release process, and **licensing** only, because Ecclesia needs
  licensing on day one. Other parts (sign-in, roles, audit and outbox, sync, notifications, the Fluent shell) move when
  Ecclesia needs them.
- **The Suite keeps its own licensing code for now.** It switches to this package in a later step, once Ecclesia has
  proven it. Why: client releases stay untouched, and the Suite's public CI does not yet need a token for this private
  repo. Until then the two copies must agree; `LicenseKeyTest` holds a key signed by the Suite to prove the bytes match.

**How it is built, and why:**
- **One repo, one version** for every package. Fewer moving parts than a version per package; split later if one
  package starts changing much faster than the rest.
- **PHP without Laravel.** The licence rules take what the app knows (`LicenceContext`) and return the state; the app
  does its own database reads and writes. So the rules test in milliseconds, and an app on another framework could
  use them.
- **Composer from Git tags, npm from GitHub Packages** (the plan's choice). No Packagist account, and both are private
  to the GitHub account. The npm scope is `@washeeb` because GitHub Packages needs the account name as the scope.
- **`dist/` is built, not committed**, and `composer.lock` is not committed (a library's lock file is ignored by the
  apps that install it). CI runs `composer audit` on a fresh install.
- **The tokens package holds a copy of the edition colours** from the Suite's `branding/product/brand.json`. When the
  Suite moves to the package it reads them from here and its copy goes.
- Ecclesia's own colours are not added yet: they are chosen with its brand.
