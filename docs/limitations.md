# Outstanding limitations — release 0.1.0

This is a working incremental implementation, **not the complete production v1 requested in the specification**. These are explicit delivery gaps, not silently functional placeholders.

## Release-blocking gaps

- Runtime billing is **non-GST only**. Tax arithmetic is tested with explicit synthetic rates, but there is no effective-dated tax configuration, GSTIN/place-of-supply validation, tax invoice/credit-note layout, HSN/GST registers, legal review or current-rule verification. No statutory rate is hardcoded into sales.
- Windows-native CI, NSIS installation/upgrade/uninstall, signing, physical printers and scanners have not been executed in this Linux workspace. Authored workflows must pass on GitHub and customer hardware must be tested.
- Full-installation backup/restore service is tested locally, but Windows file locks, crash-at-every-stage behavior, restore/export concurrency and cloud-folder failure scenarios need further acceptance testing. Backups are unencrypted. No background scheduling, retention or upload verification exists.
- Forgotten installation-owner recovery and authorized owner-assisted shop recovery are not implemented. There is no hidden master password.
- GitHub Actions v6 tags have been resolved to immutable commit SHAs; the workflows still need actual hosted-runner execution.

## Inventory and purchasing

Implemented: matrix creation, stable internal Code 128 values, searchable variants, weighted-average stock receipts, reasoned adjustments and movement ledger. Missing: edit/inactivate catalog UI, manufacturer EAN-13 assignment/validation, supplier directory and purchasing documents, images, MRP, categories, per-variant matrix pricing, XLSX import/mapping/error wizard, pagination above the explicit 500-result cap, stocktake UI and separate damaged-stock valuation.

## Billing and account workflows

Implemented: cart quantities, fixed rupee line/order discounts, per-line and aggregate biller limits, exact recorded split payments, held carts, idempotent atomic checkout, immutable seller/item/cost snapshots, own-invoice biller access, full/partial returns and credit-note numbering. Missing: percentage discounts, discount reasons and interactive admin approval, price overrides, customer directory/consent controls, payment-reference UI, generic multi-method splits, change display, cash shifts/reconciliation, explicit void workflow, linked exchange settlement UI and credit-note printing. Return UI currently records cash refunds and supports one sellable/damaged choice for the batch; service supports the declared refund methods and item conditions.

Lock currently signs out; idle lock discards an unheld cart. Idle period is fixed at 15 minutes, not configurable. Held carts are user-scoped and do not reserve stock. Password reset is implemented in the API but its staff UI is pending. Theme choice lasts for the current run.

## Printing

Implemented: escaped structured receipt template, one-label-per-page SVG Code 128, dimension inputs, preview, PDF path and native print-dialog submission/history. Missing: full template/label designer, A4 sticker grid, dynamic roll length, complete preset library, calibrated margins/offsets, DPI/raster fallback, saved default queue/profiles, printer status UI, silent setup/test workflow, reprint indicator, all label-field controls, barcode decode testing and bundled Devanagari fonts. Electron PDF page dimensions are verified for five layouts; long-content, Hindi-font and real-scanner validation must be expanded before deployment.

## Reporting and portability

Dashboard uses real DB totals and recent bills; no fabricated charts. Full date-range/profit/payment/GST/HSN reports and Recharts charts are pending. Workbook sheets reflect only implemented entities. Currency columns explicitly use paise rather than styled rupees; richer formatting, remaining sheets, export history and automatic dirty snapshot jobs are pending. Workbook work is not yet offloaded to a worker; large exports need performance validation. A failed export may retain a temporary sibling file. No business-only database restore or Excel disaster restore is offered.

## Architecture and UI

Strict TypeScript, Zod input/output DTOs, sandboxed allowlisted IPC, local SQLite, scoped permissions, query-cache clearing, session epochs, dark/light styling and native focus-trapped dialogs are implemented. The UI currently uses authored CSS and Lucide, not the specified Tailwind/shadcn layer. Text is not yet externalized for localization. Services contain scoped SQL directly rather than separate persistence-only repositories. No separate interactive demo launch mode exists; automated synthetic fixtures use isolated test databases. Testing Library component coverage, full accessibility/high-DPI review, large-catalog performance and prior-version migration tests remain outstanding.

## Next implementation order

1. Finish inventory editing/import and supplier/customer structures without changing isolation guarantees.
2. Implement reviewed tax configuration, effective rules, immutable tax snapshots, compliant document layouts and tax reporting tests.
3. Complete print profiles, A4 labels, physical calibration and scanned barcode/PDF checks.
4. Finish background workbook/backup scheduling, retention, recovery UX and failure-injection tests.
5. Complete staff/admin/report UI, localization/accessibility and acceptance coverage, then validate Windows installer and real hardware.
