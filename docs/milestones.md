# Implementation checklist

Source of truth: [specification.txt](specification.txt). This is release 0.1.0, an incremental implementation. No full milestone is declared complete when required functionality remains missing. See [limitations](limitations.md) for the explicit gap list and [validation](validation.md) for execution evidence.

## 1. Foundation — core implemented

- [x] Electron/React/strict TypeScript, bundled offline assets, development commands.
- [x] SQLite migrations, WAL, foreign keys, transaction-backed services.
- [x] First-run owner + shop admin setup, login/logout, multi-shop creation/switching.
- [x] Argon2id, backoff, main-process sessions, role enforcement, scoped inputs/outputs.
- [x] Real dashboard, light/dark UI, sandboxed named preload API.
- [ ] Tailwind/shadcn, configurable idle locking, last-admin recovery and exhaustive foundation acceptance.

## 2. Inventory — core implemented

- [x] Model/size/color creation, unique stable barcodes, stock receipts/adjustments.
- [x] Weighted-average costs and auditable movements; nonnegative stock.
- [x] Variant editing and deactivation, manufacturer EAN-13, inventory pagination, XLSX mapping and import, counted stock adjustments.
- [ ] Model editing, multi-item purchase orders.

## 3. Billing — optional GST mode

- [x] Scanner/manual lookup, cart, fixed discounts, limits, held carts.
- [x] Atomic idempotent checkout, exact payments, fiscal numbering and immutable snapshots.
- [x] Own-invoice biller scope, full/partial credit notes/returns.
- [x] Configured GST sale snapshots and gross HSN/GST exports.
- [ ] GST compliance and credit-note review, percentage discounts, admin approval, shifts, exchange UI.

## 4. Printing — initial implementation

- [x] Escaped receipts and SVG Code 128, physical dimensions, preview and PDF API.
- [x] Real Electron PDF MediaBox verification for 58/80 mm, A4/A5 and 50×30 mm labels.
- [x] OS queue discovery/submission API; print result audit, sale independent from print.
- [x] Themed receipts, automatic roll height, queue selection, margins, A4 label sheets and reprint indicator.
- [x] Per-queue alignment, scale, test prints, scanner comparison and sample software decoding.
- [ ] Smaller label presets and long-content layout suite.
- [ ] Physical printer/scanner and Windows driver validation.

## 5. Administration — partial

- [x] Staff creation/deactivation, password-reset service, business identity and discount settings.
- [x] Real overview, recent invoices, low-stock view and scoped audit.
- [ ] Net GST reports, contact histories and charts.
- [x] Password reset UI, sales and payment reports, current stock valuation and estimated gross margin.

## 6. Data portability — manual core implemented

- [x] Scoped structured XLSX export with personal-data opt-in, string-safe cells and atomic rename.
- [x] Owner-authorized SQLite online backup and checksum manifest.
- [x] Staged full restore, integrity/checksum validation, pre-restore backup and rollback copy.
- [x] Optional per-shop workbook updates on changes.
- [ ] Configurable retention, encryption integration, background workers, export history and failure matrix.

## 7. Production polish — in progress

- [x] Unit/integration business-rule and portability tests.
- [x] Real Electron setup → catalog → sale → preview → restart test on Linux.
- [x] Linux/Windows CI and NSIS release workflow source, user/security/hardware/backup documentation.
- [ ] Windows CI execution, NSIS install/upgrade, demo mode, full accessibility and production acceptance.

## Decisions

MIT license. Owner credentials are separate from shop credentials. No default accounts, live cloud database, production sample data or automatic tax-rate lookup. Integer paise, half-up rounding and deterministic allocation. Actual hardware and cloud validation are separate release gates.

### Schema 3 additions

- [x] Seller tax settings, effective HSN rates, invoice snapshots and gross sales tax sheets.
- [x] Shop contacts, supplier-linked receipts and saved customer selection for admins.
- [x] Saved queue preferences, quick print and Windows hardware check script.
- [x] Daily local snapshots, retention and one-use installation-owner recovery.
- [ ] Physical queue and scanner acceptance, GST review, detailed credit notes and last-admin recovery.
