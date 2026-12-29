# Lalita POS

Offline Electron desktop application for footwear retail, developed on Linux with Windows x64 and Apple Silicon packaging workflows. Shop branding is configurable. SQLite is authoritative; Excel files are snapshots.

**Version 0.1.0 is a development release.** Read [limitations](docs/limitations.md) before deployment. Windows hardware and GST compliance have not been validated.

## Run on Ubuntu

Use Node 24 LTS and npm (the repository pins exact dependencies and commits its lockfile). Native dependencies require Python 3, make and a C++ compiler when prebuilt binaries are unavailable. Electron needs GTK 3, NSS, ALSA, GBM and an X11/Wayland desktop; headless CI uses Xvfb.

```sh
nvm use
npm ci
npm run native:electron
npm run dev
```

`dev` builds the application and starts Electron with bundled local assets; it does not use a browser-only server or require a network connection. Re-run after edits. Native SQLite binaries are ABI-specific: `npm run native:node` switches back for Vitest; `npm run native:electron` switches to Electron for desktop execution. Argon2 uses its supported native implementation.

```sh
npm run native:node
npm run lint
npm run typecheck
npm test
npm run build
npm run native:electron
npm run test:e2e
# On a headless Linux runner:
xvfb-run --auto-servernum npm run test:e2e
```

The Electron test creates an isolated temporary database and never touches production data. Development uses `Lalita POS Development`, production uses `Lalita POS`, under Electron's OS application-data directory. Application restart always signs out.

## First use

Create installation-owner credentials and the first shop/admin. These are separate identities. Enter the shop code and admin credentials to sign in. There are no default accounts or seeded production records. Passwords require 12–128 characters. Add footwear in Inventory: a size/color matrix creates distinct stable variants and opening stock. Add staff accounts, then use New sale. F2 focuses scanning/search; F4 opens payment. Confirming checkout records payments, finalizes the invoice and changes stock atomically. Printing is a separate operation after the sale.

Non-GST is the default. The optional GST workflow covers standard sales with shop-entered HSN rates. See [user guide](docs/user-guide.md) for setup and scope.

## Installers and releases

GitHub Actions runs checks on pushes and pull requests. Successful main builds provide a Windows installer artifact. **Pushing a matching version tag such as `v0.1.0` publishes a release automatically** once both native builds pass. Manual dispatch also publishes. See the [release process](docs/release-process.md) for signing, testing and checksums.

## Documentation

- [Implementation specification](docs/specification.txt)
- [Architecture](docs/architecture.md) and [data model](docs/data-model.md)
- [Security and recovery](docs/security.md)
- [User guide](docs/user-guide.md)
- [Printing and hardware](docs/printing-and-hardware.md)
- [Backup and restore](docs/backup-and-restore.md)
- [Release process](docs/release-process.md)
- [Validation results](docs/validation.md) and [known limitations](docs/limitations.md)

MIT license for project source; dependencies retain their respective licenses.

### Toolchain in the current workspace

This implementation session installed Node 24/npm 11 under `/tmp/lalita-toolchain` because the system Node is 18. While that temporary toolchain exists, launch with:

```sh
PATH=/tmp/lalita-toolchain/node_modules/.bin:$PATH npm run dev
```

Use a persistent Node 24 installation for normal development; `/tmp` is not durable tooling storage.
