# User guide

1. Start Electron and create the installation owner and first shop/admin. Use a unique shop code. Passwords require at least 12 characters. Store the credentials securely.
2. Sign in with shop code, username and password. Admins land on Overview; billers land on New sale. Add another independent shop from the sign-in screen with device-owner credentials.
3. Inventory → Add footwear creates one variant for every size/color combination. Prices and costs are rupees in the UI, integer paise in storage. Opening stock is applied to each variant. Update stock for receipts or signed adjustments with a reason.
4. Staff accounts creates admin or biller users for the current shop. Billers cannot view costs, admin settings, inventory editing, labels, reports, audit or backups. Do not grant admin merely to bypass routine restrictions.
5. New sale → scan/search → select pairs → review quantities and discounts. F2 focuses search. F4 opens payment. Line and order discounts are fixed rupee amounts in this version. Biller discounts must remain within the shop limit on every line and in total.
6. Checkout records cash, UPI, card or other manually. Select a second payment method and amount to split. Enter transaction references only, never card details. Payments must sum exactly to the payable amount. No gateway verifies payment. Optional cash tender validation checks it covers the cash amount; the dialog shows change or the outstanding balance.
7. Confirm creates one immutable invoice. Use its dialog to preview, save PDF or print through the OS dialog. A print error does not undo the sale. Sales history reopens the same invoice. Billers see their own bills only.
8. Admin returns select quantity against an original item, a reason and sellable/damaged condition. Select the refund method. The service supports the defined payment methods. Refunds use original discounted values; returning all quantities refunds exactly the original line total. Damaged items are not put back into sellable stock.
9. Hold cart saves to the current user and business without reserving stock. Resume revalidates stock at checkout. Sign-out/account switch clears UI caches and cart; unheld work prompts before explicit logout/navigation.
10. Settings changes shop receipt identity/footer and biller discount limit. Old invoices retain their snapshots. Theme can be toggled in the header and persists on this device.
11. Exports & backups saves scoped workbooks or owner-authorized full backups and offers full restore. Read the backup guide first.

GST mode is for evaluation. Have current requirements and rates reviewed before using invoices in a live business.

## Catalog and workbook updates

Inventory → Import XLSX accepts a plain first worksheet under 2 MB with at most 500 new models, 40 columns and 5,000 resulting variants. Download the template or map headers. Review each row before committing. Existing articles reject the entire batch. Use Edit for variant pricing, MRP, category, EAN-13, reorder point and availability. Stocktake converts a physical count into a signed adjustment and checks the previous balance.

Exports & backups → Choose workbook enables a dedicated file for this shop. It is replaced after login, catalog changes, sales and returns. Inventory groups movements by source and operation, Sales lists original sale lines, and Current_Inventory includes cost and balances. Use Reports for net refunds. A failed write leaves the sale committed. Check the local status and choose another file if necessary. The path is configured locally outside database backups.

## GST and contacts

Enter the registered shop name and address under Settings. Add HSN codes in the product form or Edit (shared by the model). Add an effective date and combined rate per HSN, choose inclusive or exclusive pricing and save the seller GSTIN to enable tax mode. Missing rates block checkout. Only standard forward-charge sales are supported. The seller state defaults from GSTIN. Check the place of supply in payment and enter buyer details for registered or interstate sales. GSTIN syntax is checked locally. Registration status is not verified. The GST_Sales and HSN_Summary workbook sheets cover gross sales before credit notes.

Admins use Contacts to create, edit, search and archive suppliers and customers. Select a supplier when receiving stock. Saved customer selection is admin-only. Personal contact sheets are included only when personal-data export is enabled.
