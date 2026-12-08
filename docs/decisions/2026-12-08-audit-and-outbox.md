# Audit trail and outbox move into the platform (2026-12-08)

**Why now:** ZionEX Ecclesia's first part needs the audit trail and outbox (every change = one transaction, an audit
row and an outbox event). Ecclesia is the second app to need them, so they move here (owner rule 2026-12-06).

**Decided:**
- Same design and hash as the Suite (`App\Domain\Support`), so an audit chain means the same in both apps. The Suite
  keeps its own copy for now, as with licensing; it switches in a later step.
- Plain query-builder rows instead of Eloquent models for audit and outbox rows, so the package does not impose model
  classes on the app.
- `tenant_id` without a foreign key: the Suite's tenants table and Ecclesia's churches table differ.
- The Suite's sync groups and "HQ wins" branch rule stay in the Suite; `Outbox::publishRaw()` takes an optional group
  and the app decides.
- The recorder takes a guard closure instead of naming a licence class, so licensing and audit stay independent.
- Tests run on SQLite (fast, no server) and, in CI, on PostgreSQL, where the append-only triggers are checked.
