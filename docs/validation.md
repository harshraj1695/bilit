# Validation record

Executed locally on Ubuntu/Linux, 28 December 2026. Development toolchain: temporary Node 24.24.0/npm 11.21.3; Electron 45.8.2. The preinstalled system Node 18 is too old for this project's pinned stack.

## Passed

- `npm run lint`: passed.
- `npm run typecheck`: passed (strict TypeScript).
- `npm test` with Node-native dependencies: **18 tests passed in 4 files**.
- `npm run build`: passed; bundled React renderer, Electron main/preload and migration resources.
- `npm run native:electron`: passed for Linux x64.
- `npm run test:e2e`: **1 expanded Electron workflow passed**.
- `npm exec electron-builder -- --dir --linux --x64`: unpacked Linux package built successfully.
- `node scripts/smoke-linux-package.mjs`: packaged executable launched to first-run setup using isolated temporary app data; `app.isPackaged` verified.
- `npm ci --dry-run --ignore-scripts --offline`: lockfile/install-plan validation passed. This command is a dry run, not a claim that a full offline fresh install ran.
- A fresh dependency-tree install from exact package versions and overrides succeeded. npm reported **0 audit vulnerabilities** at that time; this is time-specific, not a guarantee against future advisories.

## Domain and persistence coverage

Integer remainder allocation, configured inclusive/exclusive intra/interstate tax arithmetic, paise parsing and India fiscal-year boundary; catalog matrix uniqueness and opening ledger; weighted-average receipts; idempotent checkout and conflicting-key rejection; invalid-payment/oversell rollback; injected mid-transaction write-failure rollback; immutable invoice snapshots; proportional partial refunds; biller cost/admin restrictions; cross-shop IDs and DB foreign-key isolation; stale generation/sign-in cancellation; persistent failed-login backoff; workbook business isolation and formula-safe string cells; online backup/restore round trip and checksum corruption rejection; receipt escaping and SVG generation.

Tax tests use synthetic explicit rates only. They do not validate statutory GST compliance or an enabled GST billing workflow.

## Real Electron workflow

Created the owner and first shop through the UI, logged in, added footwear sizes and stock, checked out a sale, opened receipt preview, logged out, restarted, and found the persisted invoice. Direct IPC checks with a biller verified admin denial, no purchase-cost fields and no access to another cashier's invoices.

The same document HTML was rendered using Electron's actual PDF engine. MediaBox dimensions were checked within one point for 58×250 mm, 80×250 mm, A5, A4 and 50×30 mm labels. Generated PDFs and a UI screenshot are in ignored `test-results/` artifacts. The 58 mm receipt and label were rasterized with Poppler and visually inspected. These checks do not establish physical print/scanner compatibility.

During testing, duplicate dialog accessibility roles were found and fixed. Native HTML dialogs now provide focus containment and restore prior focus.

## Not executed / not claimed

GitHub-hosted Linux/Windows workflows, Windows EXE build/install/upgrade/uninstall, code signing, real print queue submission, physical output/scanner decoding, cloud upload verification, Hindi font coverage, full keyboard-only/minimum-width/high-DPI acceptance, large-data performance, disk-full/locked-workbook/crash-boundary restore failure matrix, previous released-schema migration and all unfinished v1 modules.

GitHub workflow actions are pinned to commits resolved from v6 release tags. This establishes immutable references, not proof of completed hosted CI or an exhaustive action source audit.
