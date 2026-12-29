# Lalita POS

Offline Electron desktop application for footwear retail, developed on Linux with Windows x64 and Apple Silicon packaging workflows. Shop branding is configurable. SQLite is authoritative; Excel files are snapshots.

**Version 0.1.1 is a development release.** Read [limitations](docs/limitations.md) before deployment. Windows hardware and GST compliance have not been validated.

## Install Lalita POS

Open [GitHub Releases](https://github.com/harshraj1695/bilit/releases) and expand **Assets** under the version you want. Choose the installer for the shop computer. The source code ZIP is for developers. The installed app needs no separate Node.js or Python setup.

| Computer | File | Installation |
| --- | --- | --- |
| Windows x64 | `Billing-Setup-<version>-win-x64.exe` | Open the EXE, select the installation folder and finish setup. Start **Lalita POS** from Start. |
| Mac with Apple silicon | `Billing-<version>-mac-arm64.dmg` | Check **Apple menu → About This Mac** for an Apple chip. Open the DMG, drag **Lalita POS** to Applications, eject the image and open the app from Applications. Intel Macs are unsupported. |

Before upgrading, [back up the shop database](docs/backup-and-restore.md). To check a download, compare the file hash with its line in the same release’s `SHA256SUMS.txt`. Run the appropriate command from Downloads with the actual file name.

**Windows PowerShell**

```powershell
Get-FileHash .\Billing-Setup-0.1.1-win-x64.exe -Algorithm SHA256
```

**macOS Terminal**

```sh
shasum -a 256 Billing-0.1.1-mac-arm64.dmg
```

Stop if the hash differs. A matching hash checks file integrity. It does not verify the publisher. Builds without signing credentials may be blocked by Windows or macOS. Keep security protections enabled and request a signed build from the distributor if blocked.

## Set up printers and a barcode reader

The app uses the printer queues installed on your computer. **Print one test from the operating system before opening Lalita POS.** The bundled macOS USB helper does not provide a printer driver or a direct USB option in the app.

| Equipment | Driver or mode to choose | First test |
| --- | --- | --- |
| Thermal receipt printer | Manufacturer’s graphical printer driver for the exact model, connection and OS, or supported AirPrint on Mac | Print a short receipt on the actual roll |
| Barcode label printer | Model-specific label driver with the correct resolution and stock type | Feed one label and print one Code 128 sample |
| A4 invoice printer | Supported system or manufacturer driver | Print an A4 page at 100% |
| USB or Bluetooth barcode reader | HID keyboard mode with Enter suffix | Scan into Notepad or TextEdit |

For a **TYSSO PRP-080II**, check the full model and interface on the underside. Look for an exact match in the [TYSSO peripheral driver center](https://www.tysso.com.tw/en/page/download_peripherals.html). If it is missing, ask TYSSO or the distributor for a driver for your OS and processor before buying or deploying. Support for this specific printer on Apple silicon and Windows remains unverified. Avoid substituting a similarly named driver. A USB serial driver alone creates a port, which is insufficient for graphical receipts.

### Windows printer setup

1. Load the paper and follow the manufacturer’s installation order. Some USB installers ask you to leave the cable disconnected until prompted. Use the Windows x64 driver from the manufacturer or Windows Update.
2. In Windows 11 open **Settings → Bluetooth & devices → Printers & scanners**. In Windows 10 use **Settings → Devices → Printers & scanners**. If the installer already created a queue, open it. Otherwise choose **Add device** or **Add a printer or scanner**.
3. For USB, use the port assigned to the connected printer. For Ethernet or Wi-Fi, connect to the same network and use **Add manually** with the printer’s IP address if discovery fails. Follow the manufacturer’s protocol and port settings. For Bluetooth, pair first and confirm the driver creates a printer queue.
4. Open **Printing preferences**. Choose the loaded stock, portrait orientation and 100% scale. For labels, set the exact width and height, select gap or black-mark sensing as applicable and run the printer’s media calibration. For rolls, use the correct roll width and enable cutting only if supported.
5. Open **Printer properties → Print Test Page**. A Windows test page may use considerable roll paper. For small labels, use the manufacturer’s single-label test. Give the queues distinct names such as **Counter Receipt** and **Stock Labels**.

See [Microsoft’s printer installation and troubleshooting guide](https://support.microsoft.com/en-us/windows/hardware/printer/fix-printer-connection-and-printing-problems-in-windows) for missing queues and stalled jobs.

### macOS printer setup

1. Connect the USB printer with a data-capable cable or join the printer’s network. For Bluetooth, pair under **System Settings → Bluetooth** and check that the printer supports macOS printing.
2. If the printer supports AirPrint, start with that option. Otherwise install the manufacturer’s driver for your macOS version and Apple silicon. Check that it supports custom receipt or label sizes.
3. Open **System Settings → Printers & Scanners → Add Printer, Scanner or Fax**. Select the printer. For a network printer missing from the list, use the **IP** tab, its address and the protocol specified by the manufacturer.
4. In **Use**, select AirPrint for a supported model or choose **Select Software** and the matching installed driver. Click **Add**. If neither option supports your printer, confirm compatibility with the supplier.
5. Open TextEdit and print a short line using **File → Print**. Pick the correct queue and paper size. If offered, use **Paper Size → Manage Custom Sizes** to define your stock. Set scale to 100% and disable automatic fitting. Save a preset for the counter.

See [Apple’s printer setup guide](https://support.apple.com/guide/mac-help/add-and-manage-printers-mh14004/mac) for USB and network options.

### Calibrate receipts and labels in Lalita POS

1. Complete [first use](#first-use), sign in as shop admin and open **Printer & scanner → Refresh printers**.
2. Choose **Document → Sales receipt** and the exact **Print queue**. Choose **System default** only if you want the destination to follow OS changes.
3. Enter the test dimensions in millimetres. Try **80 × 80** on an 80 mm roll or **58 × 80** on a 58 mm roll. Use **Preview test**, then **Print test** at 100%. **Test PDF** lets you inspect the layout separately.
4. Measure the 20 mm line and check the border, intended to sit 2 mm inside each edge. If the line is 19.8 mm at 100%, try 101%. If the print is 1 mm too far right, set **Horizontal mm** to −1. Positive values move right and down. Retest and choose **Save calibration**.
5. Repeat for **Barcode label** with the label queue and actual stock size, for example **50 × 30 mm**. Test dimensions do not change saved document sizes.
6. In **Sales history → Open bill**, select the same receipt queue and roll width. In **Barcode Studio**, select the label queue and set the stock dimensions. Save each profile separately. Verify one print through the system dialog before using quick print.

### Connect and test the barcode reader

1. Use the scanner manual’s programming barcodes to select **USB HID keyboard** or **Bluetooth HID keyboard**, enable **Code 128**, match the computer’s keyboard layout and set the suffix to **Enter**. Disable extra prefixes. Serial or COM mode requires a different integration.
2. For USB, plug the reader or its receiver into the computer. For Bluetooth, put it in pairing mode. On Windows use **Settings → Bluetooth & devices → Add device → Bluetooth**. On Mac use **System Settings → Bluetooth → Connect**.
3. Scan a printed code into Notepad on Windows or TextEdit on Mac. Check every character, including leading zeros, and confirm the cursor moves to the next line.
4. In **Printer & scanner**, leave **Expected barcode** set to `LP260129`. Click **Start scanning** and scan the printed test barcode three times. Look for three matches and zero mismatches. Repeat with a real inventory label after changing the expected code. This test does not create a sale.
5. In **New sale**, focus the scan field with **F2** or click it. On some Macs use **Fn + F2**. Scan one known SKU and confirm the correct size, colour and quantity before accepting payment.

### Troubleshooting at the counter

| Symptom | What to check |
| --- | --- |
| Printer missing in the app | Print from the OS first, then refresh printers. Check that the driver created a queue for the current user. |
| Job submitted but no paper | Check the queue, paused jobs, paper orientation, cover and connection. Check for pending jobs before reprinting the existing invoice. |
| Right edge clipped or labels drift | Match stock dimensions in the driver and app. Disable fit-to-page, calibrate the label sensor and retest at 100%. |
| Barcode prints but will not scan | Leave clear white margins, check darkness, enable Code 128 and try a wider label. |
| Scanner types text but checkout waits | Confirm the Enter suffix, focus the scan field and compare the exact scanned value with the inventory code. |

For additional checks, see [printing and hardware](docs/printing-and-hardware.md).

## First use

Create installation-owner credentials and the first shop/admin. These are separate identities. Enter the shop code and admin credentials to sign in. There are no default accounts or seeded production records. Passwords require 12–128 characters. Add footwear in Inventory: a size/color matrix creates distinct stable variants and opening stock. Add staff accounts, then use New sale. F2 focuses scanning/search; F4 opens payment. Confirming checkout records payments, finalizes the invoice and changes stock atomically. Printing is a separate operation after the sale.

Non-GST is the default. The optional GST workflow covers standard sales with shop-entered HSN rates. See [user guide](docs/user-guide.md) for setup and scope.

## Publishing installers

A push to `main` with a new package version publishes a tagged release after checks and both native builds pass. See the [release process](docs/release-process.md) for signing credentials, manual builds and checksums.

## Developer setup on Ubuntu

Use Node 24 LTS and npm (the repository pins exact dependencies and commits its lockfile). Native dependencies require Python 3, make and a C++ compiler when prebuilt binaries are unavailable. Electron needs GTK 3, NSS, ALSA, GBM and an X11/Wayland desktop; headless CI uses Xvfb.

```sh
nvm use
npm ci
npm run native:electron
npm run dev
```

`dev` builds the application and starts Electron with bundled local assets; it does not use a browser-only server or require a network connection. Re-run after edits. Native SQLite binaries are ABI-specific: `npm run native:node` switches back for Vitest; `npm run native:electron` switches to Electron for desktop execution. Argon2 uses its supported native implementation.

```sh
npm run native:node
npm run lint
npm run typecheck
npm test
npm run build
npm run native:electron
npm run test:e2e
# On a headless Linux runner:
xvfb-run --auto-servernum npm run test:e2e
```

The Electron test creates an isolated temporary database and never touches production data. Development uses `Lalita POS Development`, production uses `Lalita POS`, under Electron's OS application-data directory. Application restart always signs out.

## Documentation

- [Implementation specification](docs/specification.txt)
- [Architecture](docs/architecture.md) and [data model](docs/data-model.md)
- [Security and recovery](docs/security.md)
- [User guide](docs/user-guide.md)
- [Printing and hardware](docs/printing-and-hardware.md)
- [Backup and restore](docs/backup-and-restore.md)
- [Release process](docs/release-process.md)
- [Validation results](docs/validation.md) and [known limitations](docs/limitations.md)

MIT license for project source; dependencies retain their respective licenses.

### Toolchain in the current workspace

This implementation session installed Node 24/npm 11 under `/tmp/lalita-toolchain` because the system Node is 18. While that temporary toolchain exists, launch with:

```sh
PATH=/tmp/lalita-toolchain/node_modules/.bin:$PATH npm run dev
```

Use a persistent Node 24 installation for normal development; `/tmp` is not durable tooling storage.
