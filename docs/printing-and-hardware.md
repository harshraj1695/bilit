# Printing and hardware

No physical printer, scanner or Windows driver has been validated in this workspace. No claim of TYSSO PRP-080II, Bluetooth, cutter, mobile printer or universal driver compatibility is made.

The app uses Electron `getPrintersAsync`, hidden local print windows, `webContents.print` (native dialog) and `printToPDF`. The current Electron `PrinterInfo` type has no generic numeric status property; the API reports queue names and status as unknown. PDF and queue results are distinct from physical output. Print failure leaves the finalized invoice untouched, and reprinting uses the same invoice.

Receipts support 58/80 mm and A4/A5 selectors plus explicit custom physical dimensions within validated bounds. CSS sets physical page size, repeating table headers and no row splitting. Receipt height is currently selected manually; automatic roll length and rich layout design are pending. Labels use one physical page per label, 40×25 mm minimum, with vector Code 128 and quiet-zone padding. A4 label grid, smaller verified labels, printer profiles, calibration, field toggles, reprint watermarks, test pages and saved templates remain pending.

Automated Electron PDF tests verify physical MediaBox dimensions for 58×250 mm, 80×250 mm, A5, A4 and 50×30 mm labels. The 58 mm receipt and label PDF were also rasterized and visually inspected locally. Before deployment, expand inspection to every intended size, long names, many lines, margins, Hindi names and page breaks. Verify output at 100% scale. Check barcode module width/quiet zones on physical media and scan each format. System fonts are used; a bundled licensed Devanagari font remains pending. A preview is not proof of readable physical barcodes.

HID scanners are keyboard devices. Configure an Enter suffix. F2 focuses search; an exact single result can be added with Enter. Confirm scanner behavior with real codes and layout. Printer connection method (USB, paired Bluetooth, network) is independent of the print API; Windows must expose a working driver/queue. No raw ESC/POS is sent.
