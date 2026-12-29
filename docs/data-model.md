# Data model

Migration 002 adds variant EAN-13, MRP in paise and category. Existing v1 installations get a pre-upgrade SQLite snapshot. Migration 001 initializes schema version 1 (`PRAGMA user_version`). IDs are random UUIDs. Timestamps are UTC ISO strings. Invoice FY uses Asia/Kolkata and April–March boundaries. Sales use `YY-YY/000001`, credit notes use `CNYY-YY/000001`; each business/FY/series has its own counter. Exhaustion above six sequence digits is blocked.

- `installation_owners`: separate owner credential, no implicit business assignment.
- `businesses`, `users`: unique shop code and business-local usernames; admin/biller roles.
- `login_attempts`: persistent backoff for owner and shop credentials.
- `products`, `variants`: article/model, size system, label, color and stable SKU/barcode; business-local uniqueness.
- `stock_balances`, `stock_movements`: nonnegative integer pairs, weighted average cost, signed append-only service movements with actor and reason.
- `invoices`, `invoice_items`, `payments`: immutable sales and descriptive snapshots; cost snapshot stays out of biller DTOs.
- `invoice_sequences`: transactional numbers.
- `returns`, `return_items`: original invoice/item linkage, credit note, condition, refund method and cumulative quantities.
- `held_carts`: business + creator scoping; never reserves stock.
- `audit_events`: append-only operational audit, no passwords.
- `print_jobs`: submitted/failed/canceled, not paper-output claims.

Products, variants, users and invoices have `(business_id,id)` unique keys and their dependent tables use business-qualified foreign keys. Every business query uses the current session scope. Business and account deletions are not exposed. Finalized invoice/item and audit mutations/deletions are rejected by triggers.

Stock ledger reconciliation: sum `stock_movements.quantity` by business/variant must equal `stock_balances.quantity`. Opening stock, receipts, adjustments, sale decrements and sellable returns all add movements transactionally. Damaged returns do not add sellable stock; damaged inventory is recorded in return items but does not yet have a separate balance/valuation ledger.

Schema 3 adds contacts, purchase references, tax configuration and sales snapshots, printer profiles and hashed owner recovery. Scheduled backup configuration is installation-local outside SQLite.
