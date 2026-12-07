# Changelog

All notable changes to the "stun" package are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [4.0.0] - 2026-12-07

### Added

- RFC 8489 (STUN 2020) support:
  - attributes `MESSAGE-INTEGRITY-SHA256`, `PASSWORD-ALGORITHM`, `PASSWORD-ALGORITHMS`, `USERHASH` and `ALTERNATE-DOMAIN`
  - `StunRequest#addMessageIntegritySha256()`, `addUserhash()`, `addPasswordAlgorithm()`, `addPasswordAlgorithms()`, `addAlternateDomain()`
  - `StunResponse#getMessageIntegritySha256()`, `getUserhash()`, `getPasswordAlgorithm()`, `getPasswordAlgorithms()`, `getAlternateDomain()`
  - `validateMessageIntegritySha256()`
  - constants `STUN_ATTR_*` for the new attributes and `STUN_PASSWORD_ALGORITHM_MD5` / `STUN_PASSWORD_ALGORITHM_SHA_256`
- RFC 8656 / 7635 / 8016 / 6062 / 7982 / 5780 attribute and error-code constants from the IANA STUN registry (`REQUESTED_ADDRESS_FAMILY`, `ACCESS_TOKEN`, `MOBILITY_TICKET`, `CONNECTION_ID`, `CACHE_TIMEOUT`, `TRANSACTION_TRANSMIT_COUNTER`, error codes 440 and 443, ...).
- RFC 7064 `stuns:` URIs: `request("stuns://host")` uses TLS over TCP, default port 5349. Options `rejectUnauthorized` and `ca`.
- Tests for the CLI server, TLS requests and every RFC 8489 attribute.
- `release.yml` workflow: a `v*` tag publishes to npm via trusted publishing (OIDC, with provenance) and creates a GitHub release from this changelog.
- TypeScript declarations, generated from the JSDoc (`types/`, `npm run test:types` checks them with a consumer file).
- Opt-in online tests (`npm run test:online`) against public STUN and STUNS servers, run weekly by `online.yml`.

### Changed

- **Breaking:** requires Node.js >= 22.2.
- **Breaking:** RFC 3489 ("classic STUN") messages are no longer supported. The magic cookie is required: `StunServer` silently drops datagrams without it, `decode()` throws. `StunMessage#isLegacy()` and `kStunLegacyTransactionIdLength` are removed.
- **Breaking:** `stuns:` URLs must use a host name, IP literals are rejected (RFC 8489 section 8).
- **Breaking:** constants follow the IANA registry: reason of 401 is "Unauthenticated", 300 is "Try Alternate". Removed `STUN_CODE_STALE_CREDENTIALS`, `STUN_CODE_GLOBAL_FAILURE` and `STUN_ATTR_ORIGIN` (GICE-only or unassigned).
- `MESSAGE-INTEGRITY` and `MESSAGE-INTEGRITY-SHA256` can be used together (RFC 8489 section 9.1.2).
- **Breaking:** `request()` returns a promise only. Callbacks are no longer supported.
- **Breaking:** debug logging uses `NODE_DEBUG=stun` (was `DEBUG=stun:request`).
- **Breaking:** `addUsername()` limit is 512 bytes (was 513 characters); `addPriority()` takes an unsigned 32-bit integer.
- IPv6 addresses are formatted per RFC 5952 (longest zero run is compressed).
- Internal state uses private class fields instead of `Symbol` keys. `StunMessage` exposes package-internal `_type`, `_transactionId`, `_cookie` and `_attributes` accessors.
- Tests run on `node:test` and no longer need internet access.
- Linting and formatting use oxlint and oxfmt.
- CI: current action versions, `npm ci`, npm cache, Ubuntu/Windows/macOS on all LTS versions, native lcov coverage, least-privilege permissions.
- **Breaking:** `package.json` has an `exports` map, so deep imports such as `stun/src/lib/constants` no longer work. Use the public API.
- Dependencies and dev dependencies are pinned to exact versions (`save-exact`), and every GitHub Action is pinned to a commit SHA. Dependabot updates npm packages and actions weekly.
- oxlint runs the `correctness`, `suspicious` and `perf` categories with the node, promise, import, unicorn and oxc plugins.
- CI tests the `engines` floor (Node 22.2.0) and all maintained LTS lines, checks the types and the published file list, and verifies npm signatures. The third-party `node-lts-versions` action is gone.
- Built-in modules are required with the `node:` prefix.
- Only `src/` and `CHANGELOG.md` are published to npm.

### Removed

- Dependencies `ip`, `is-stun`, `buffer-xor`, `minimist`, `debug`, `universalify` and `turbo-crc32` (now `node:util`, `node:zlib` and small inline helpers). Runtime dependencies are `binary-data` and `ip2buf`.
- Development dependencies `jest`, `eslint`, `prettier` and `eslint-plugin-prettier`.

### Fixed

- CLI: the server listened on an unbound socket and never answered; replies now carry the request transaction id.
- Error codes were decoded as `errorClass * (code + 100)`; now `errorClass * 100 + code`.
- `StunResponse#getFingerprint()` and `getPriority()` always returned `undefined`.
- Retry timeout overflowed for large values (`<<`); now `timeout * 2 ** retries`. After the last transmission the client waits `16 * RTO` (RFC 8489 section 6.2.1), so a transaction fails after 39.5 s with defaults, was 63.5 s.
- `MESSAGE-INTEGRITY` is compared in constant time.
- `decode()` rejects messages shorter than 20 or longer than 65535 bytes.

## [3.0.0] - 2025-11-11

- dep(eslint): update to 9.39.1
- dep(jest): update to 30.2.0
- Breaking: require node.js >= 18

## [2.1.17] - 2023-12-16

- dep(eslint): update to 8.55.0
- dep(ip): update to 2.0.0

## [2.1.16] - 2023-12-09

- dep(meow): replace with minimist
- dep(parse-url): replace with native URL
    - require node.js >= 10
- ci: replace Travis with GHA


## [2.1.0] - 2019-11-23

- `stun.request` supports promise interface.


## [2.0.0] - 2019-06-02

- Add `request()` method to simplify client-side requests. Follow the `STUN` specification.
- All STUN-related errors inherit `StunError`. See `StunMessageError` and `StunResponseError`.
- `StunMessage` class was replaced by `StunRequest` and `StunResponse`. They represent outgoing and incoming messages. The main difference is that you cannot change incoming message.
- Added simple CLI, use `npx stun` or `npx stun -p 3478`.
- Another incompatible API changes.

[Unreleased]: https://github.com/rumaf/stun/compare/v4.0.0...HEAD
[4.0.0]: https://github.com/rumaf/stun/releases/tag/v4.0.0
