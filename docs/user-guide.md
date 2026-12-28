# User guide

1. Start Electron and create the installation owner and first shop/admin. Use a unique shop code. Passwords require at least 12 characters. Store the credentials securely.
2. Sign in with shop code, username and password. Admins land on Overview; billers land on New sale. Add another independent shop from the sign-in screen with device-owner credentials.
3. Inventory → Add footwear creates one variant for every size/color combination. Prices and costs are rupees in the UI, integer paise in storage. Opening stock is applied to each variant. Update stock for receipts or signed adjustments with a reason.
4. Staff accounts creates admin or biller users for the current shop. Billers cannot view costs, admin settings, inventory editing, labels, reports, audit or backups. Do not grant admin merely to bypass routine restrictions.
5. New sale → scan/search → select pairs → review quantities and discounts. F2 focuses search. F4 opens payment. Line and order discounts are fixed rupee amounts in this version. Biller discounts must remain within the shop limit on every line and in total.
6. Checkout records cash, UPI, card or other manually. Optional split records UPI as the second method (cash if primary is UPI). Payments must sum exactly to the payable amount. No gateway verifies payment. Optional cash tender validation checks it covers the cash amount; automatic change display is pending.
7. Confirm creates one immutable invoice. Use its dialog to preview, save PDF or print through the OS dialog. A print error does not undo the sale. Sales history reopens the same invoice. Billers see their own bills only.
8. Admin returns select quantity against an original item, a reason and sellable/damaged condition. The current UI records cash refunds. The service supports the defined payment methods. Refunds use original discounted values; returning all quantities refunds exactly the original line total. Damaged items are not put back into sellable stock.
9. Hold cart saves to the current user and business without reserving stock. Resume revalidates stock at checkout. Sign-out/account switch clears UI caches and cart; unheld work prompts before explicit logout/navigation.
10. Settings changes shop receipt identity/footer and biller discount limit. Old invoices retain their snapshots. Theme can be toggled in the header for the current run.
11. Exports & backups saves scoped workbooks or owner-authorized full backups and offers full restore. Read the backup guide first.

This development release supports non-GST billing only. Do not treat its arithmetic helper as tax compliance. Missing modules and workflows are listed in limitations.
