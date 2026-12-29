# Printing and hardware

No physical printer, scanner or Windows driver has been validated in this workspace. No claim of TYSSO PRP-080II, Bluetooth, cutter, mobile printer or universal driver compatibility is made.

The app uses Electron `getPrintersAsync`, hidden local print windows, `webContents.print` (native dialog) and `printToPDF`. The current Electron `PrinterInfo` type has no generic numeric status property; the API reports queue names and status as unknown. PDF and queue results are distinct from physical output. Print failure leaves the finalized invoice untouched, and reprinting uses the same invoice.

Sales history → Open bill provides two designs. Radha Krishna defaults to a vector lotus, flute and peacock feather with an exchange-only notice and folded hands. Classic uses the saved shop footer. The notice changes printed wording only. An authorized return still uses the existing credit note workflow. A previously submitted physical bill gets a REPRINT marker on subsequent renders. Submission cannot establish physical output.

Choose a system queue, roll width (48, 50, 58, 60, 76, 80, 100 or 110 mm), A6/A5/A4, Letter or custom dimensions. Automatic roll length measures the rendered receipt with a small allowance and caps page length at 1,000 mm. Disable it for fixed height. Margins must leave at least 36 mm of printable width. Review the preview after changing options.

Barcode Studio uses vector Code 128 with roll or A4 sheet output. Sheet mode uses equal margins and gaps in both axes. Start positions count from 1 across each row. Optional dotted guides mark sticker edges. Labels require at least 40 × 25 mm. Advanced profile settings and full field customization remain pending.

Automated Electron PDF tests verify physical MediaBox dimensions for 58×250 mm, 80×250 mm, A5, A4 and 50×30 mm labels. The 58 mm receipt and label PDF were also rasterized and visually inspected locally. Before deployment, expand inspection to every intended size, long names, many lines, margins, Hindi names and page breaks. Verify output at 100% scale. Check barcode module width/quiet zones on physical media and scan each format. System fonts are used; a bundled licensed Devanagari font remains pending. A preview is not proof of readable physical barcodes.

HID scanners are keyboard devices. Configure an Enter suffix. F2 focuses search; an exact single result can be added with Enter. Confirm scanner behavior with real codes and layout. Printer connection method (USB, paired Bluetooth, network) is independent of the print API; Windows must expose a working driver/queue. No raw ESC/POS is sent.

Admins can save separate receipt and label settings per shop. Quick print sends directly to the saved queue. Use the system dialog for the first physical test. Label mode, margin and dimensions are stored, while copies, starting position, gap and guides reset when reopening.

On Windows run the following from the repository with a synthetic SKU and your exact Windows queue name. The script checks the spooler, prompts for visual checks and compares the scanner result. It never sends a print job itself.

```powershell
.\scripts\windows-hardware.ps1 -PrinterName "Queue name" -ExpectedBarcode "Synthetic SKU"
```

## Printer & scanner setup

1. Install the printer driver so the operating system shows a print queue. Connect a USB keyboard-style reader or pair a Bluetooth reader in HID keyboard mode. Choose an Enter suffix (Tab also works). No separate scanner driver selection is needed for keyboard input.
2. Open **Printer & scanner** as an admin. Choose receipt or label and the print queue. Use the same queue in Sales history or Barcode Studio. System default has its own calibration and will follow the OS default if that changes.
3. Match the test width and height to the actual stock. Print at 100%, with automatic fit disabled. Check the border is 2 mm from the edges and measure the 20 mm line. If the line measures 19.8 mm at 100%, try 101%. If the left edge is 1 mm too far right, enter −1 mm horizontal offset. Positive offsets move right and down. Retest after each change. Save calibration only when satisfied. Reset followed by Save restores zero offsets and 100%. Test dimensions never overwrite paper presets.
4. Choose **Start scanning** and scan the test code LP260129 three times. Expect three exact matches and zero mismatches. Test a normal inventory label separately by replacing the expected value with its SKU. Keyboard entry also counts, so use the actual reader for physical acceptance. The diagnostic field never adds to a cart. At checkout F2 focuses the sales scan field.
5. Test an actual receipt and label at the intended resolution. New internal codes use L and 12 digits for more compact Code 128 printing. Existing codes are unchanged. For legacy long codes, try a wider label or higher resolution if a scan fails. Use the shop PC to verify print darkness, calibration and scanner readability before batch printing.
