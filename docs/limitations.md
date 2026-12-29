# Outstanding limitations — release 0.1.0

This is a working incremental implementation, **not the complete production v1 requested in the specification**. These are explicit delivery gaps, not silently functional placeholders.

## Release-blocking gaps

- GST mode supports shop-entered effective HSN rates, inclusive or exclusive prices, state-based CGST/SGST or IGST, historical invoice snapshots and gross GST/HSN Excel sheets. GSTIN checks cover structure only. Outstanding work includes value slabs, UTGST/cess, reverse charge, credit-note tax reporting, B2B/B2C registers, required particulars review, legal validation and e-invoicing. Do not rely on these documents for filing.
- Windows-native CI, NSIS installation/upgrade/uninstall, signing, physical printers and scanners have not been executed in this Linux workspace. Authored workflows must pass on GitHub and customer hardware must be tested.
- Daily full backups run while the app is open. They are unencrypted. Retention is fixed, with no cloud upload verification. Windows file locks, interrupted restore and concurrent job testing remain outstanding.
- Owner recovery requires a code generated beforehand. Losing both the code and owner password remains unrecoverable. Recovery of the last shop admin by an authorized owner is still pending.
- GitHub Actions v6 tags have been resolved to immutable commit SHAs; the workflows still need actual hosted-runner execution.

## Inventory and purchasing

Implemented: matrix creation, stable internal Code 128 values, searchable variants, weighted-average stock receipts, reasoned adjustments and movement ledger. Missing: model and size/color editing, multi-line purchase documents, images, per-variant pricing at creation, existing-article import updates, catalogs above 500 in label selection and held-cart resumption, and separate damaged-stock valuation.

## Billing and account workflows

Implemented: cart quantities, fixed rupee line/order discounts, per-line and aggregate biller limits, exact recorded split payments, held carts, idempotent atomic checkout, immutable seller/item/cost snapshots, own-invoice biller access, full/partial returns and credit-note numbering. Missing: percentage discounts, discount reasons and interactive admin approval, price overrides, customer history and recorded consent timestamps, splits across more than two payment methods, cash shifts/reconciliation, explicit void workflow, linked exchange settlement UI and credit-note printing. Return UI supports refund method selection and one sellable/damaged choice for the batch; service supports the declared refund methods and item conditions.

Lock currently signs out; idle lock discards an unheld cart. Idle period is fixed at 15 minutes, not configurable. Held carts are user-scoped and do not reserve stock. Theme persists on this device. Staff admins can reset passwords.

## Printing

Implemented: escaped structured receipt template, roll and A4 grid SVG Code 128, automatic receipt length, Radha Krishna and Classic receipts, reprint marking, printer selection, queue-specific calibration, test pages, HID scan checks, dimension inputs, preview, PDF path and native print-dialog submission/history. Missing: full template/label designer, small label presets, DPI/raster fallback, saved fine-grained label settings, driver status UI, all label-field controls, broader decode coverage and bundled Devanagari fonts. Electron PDF page dimensions are verified for five layouts; long-content, Hindi-font and real-scanner validation must be expanded before deployment.

## Reporting and portability

Dashboard uses real DB totals and recent bills; no fabricated charts. Date-range reports show net receipts by method, refunds, estimated margin and live stock valuation. net GST/HSN reporting after returns and charts are pending. Workbook sheets reflect only implemented entities. Currency columns explicitly use paise rather than styled rupees; richer formatting, remaining sheets, export history and scheduled versioned snapshots are pending. The optional three-sheet workbook refreshes on sign-in and inventory or sale changes. A large workbook can delay checkout confirmation after commit. Workbook work is not yet offloaded to a worker; large exports need performance validation. A failed export may retain a temporary sibling file. No business-only database restore or Excel disaster restore is offered.

## Architecture and UI

Strict TypeScript, Zod input/output DTOs, sandboxed allowlisted IPC, local SQLite, scoped permissions, query-cache clearing, session epochs, dark/light styling and native focus-trapped dialogs are implemented. The UI currently uses authored CSS and Lucide, not the specified Tailwind/shadcn layer. Text is not yet externalized for localization. Services contain scoped SQL directly rather than separate persistence-only repositories. No separate interactive demo launch mode exists; automated synthetic fixtures use isolated test databases. Testing Library component coverage, full accessibility/high-DPI review, large-catalog performance and broader migration tests remain outstanding.

## Next implementation order

1. Finish model editing and supplier/customer structures without changing isolation guarantees.
2. Implement reviewed tax configuration, effective rules, immutable tax snapshots, compliant document layouts and tax reporting tests.
3. Complete print profiles, small labels, physical calibration and scanned barcode/PDF checks.
4. Finish background workbook/backup scheduling, retention, recovery UX and failure-injection tests.
5. Complete staff/admin/report UI, localization/accessibility and acceptance coverage, then validate Windows installer and real hardware.
