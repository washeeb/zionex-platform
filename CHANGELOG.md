# Changelog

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
