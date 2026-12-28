# Architecture

The renderer is React + strict TypeScript, built by Vite. TanStack Query owns fetched state; cart state is ephemeral React state. All assets are local. A context-isolated, sandboxed preload exposes named methods only. There is no renderer Node integration, SQL, arbitrary filesystem, shell, or raw IPC API.

The Electron main process validates sender identity (main frame and bundled renderer URL), input schemas and output DTOs. `Application` dispatches a finite operation set. Auth, inventory and billing services own permission checks; host-only document and file operations check capabilities before opening native dialogs. All shop queries derive the business ID from the main-process session. The renderer cannot submit an authoritative business or role. Session generation and renderer request epochs reject stale responses on account switch.

SQLite uses foreign keys, WAL, a busy timeout, business-qualified foreign keys, migrations and transactions. Single-instance locking prevents two normal app processes opening the installation concurrently. Logical invoice and audit immutability is reinforced with SQL triggers. This is not protection from an OS administrator.

Checkout revalidates available stock, prices, discounts and payments in one synchronous transaction. It allocates the fiscal invoice number, saves seller/customer/item/cost snapshots, payments, stock decrement, movement and audit event. Idempotency compares both key and normalized request contents. Printing occurs after commit and cannot roll back or duplicate a sale. Partial returns use cumulative proportional rounding so all partial refunds sum exactly to the original discounted line total.

Money uses integer paise. Proportional allocation uses BigInt and largest remainder, with original line order breaking ties. Weighted-average stock cost rounds half-up to one paise per pair. Current runtime sales are explicitly non-GST; tax utility fixtures are synthetic configured arithmetic examples, not statutory tax rates.

Print documents are generated from escaped values and fixed code-owned templates. SVG Code 128 labels use bwip-js. Dedicated hidden sandboxed Electron windows render PDFs and submit native print jobs. Queue submission is not physical output confirmation.

Workbook export takes a business-scoped snapshot and writes a temporary file before rename. Full-installation backup uses SQLite's online backup API plus a SHA-256 manifest. Restore stages and validates a copy, retains a pre-restore backup, closes the database and replaces it with rollback on replacement failure. There is no live cloud database.

## Current architectural debt

Services currently contain scoped SQL directly rather than a separate repository layer. Long-running workbook generation is asynchronous but not moved to a worker yet. Tailwind/shadcn, localization extraction and independent UI component tests are outstanding. See limitations for the complete feature gap list.

## References consulted

- Electron security: https://www.electronjs.org/docs/latest/tutorial/security
- Electron print/PDF API: https://www.electronjs.org/docs/latest/api/web-contents/
- Electron release/support schedule: https://releases.electronjs.org/schedule
- electron-builder NSIS: https://www.electron.build/nsis/

Actual npm-resolved versions are pinned in package.json and package-lock.json. Review support and advisories again before release.
