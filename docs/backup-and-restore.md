# Backup and restore

SQLite in the local Electron userData directory is the live database. Never relocate it to a cloud-sync folder. XLSX snapshots are human-readable exports, not disaster-recovery databases and not automatically merged back.

## Shop workbook

Admins can save an XLSX snapshot through a native save dialog. Sheets currently include Business, Products, Variants_Stock, Stock_Movements, Sales, Sale_Items, Payments and Returns. Headers explicitly identify paise amounts. Frozen rows, filters and readable widths are included. IDs and user text are string cells, never formulas. Customer name/mobile and payment references are redacted by default; personal-data inclusion requires explicit opt-in. Credentials and unrelated shops are never exported.

The workbook writes a unique temporary sibling, then renames it. Default filenames are timestamped, preserving previous exports. When a destination is locked, an error is returned and the last good file remains. A temporary file may remain after failure. Scheduled versioned snapshots, workers, detailed purchase and credit-note sheets and Excel currency presentation are outstanding.

## Full installation backup

Requires the installation-owner username/password, even from an admin session. Select a restricted destination directory. SQLite online backup creates a consistent `database.sqlite` inside a unique application-owned directory; `manifest.json` records format/schema/version/time and SHA-256. Backups contain all shops and password hashes, are currently unencrypted, and require secure OS storage. No cloud-provider credentials are stored. A completed local write is not verified cloud upload.

## Restore

The restore form warns that every shop/account is replaced, requires current installation-owner credentials, and requires `RESTORE ALL SHOPS`. Select the backup directory. The service copies the database to a staged local path, checks checksum/schema, SQLite integrity and foreign keys, then creates a pre-restore online snapshot. It closes SQLite, renames the old database to a rollback path and places the staged database at the live path. Failed placement attempts to restore the original. Success restarts the app logged out. Use credentials contained in the restored backup.

Pre-restore and rollback files are intentionally retained; scheduled cleanup excludes these recovery files. Keep these files restricted. Restore currently accepts schema versions 1, 2 and 3, full-installation format. It does not merge individual businesses. Shop admins get scoped XLSX exports, not cross-shop database copies. Logo/assets are not yet supported, so there are no asset directories in current backups.

The test suite includes service-level backup/restore round trips and checksum-corruption rejection. Windows rename/lock behavior, crashes at each restore boundary, in-flight export/restore interactions and real cloud-folder errors still require broader acceptance testing. Do not rely on an untested backup for a live shop.

## Scheduled installation copies

Under Exports & backups open Owner recovery & daily backups, select Choose daily backup folder and enter installation-owner credentials. The app checks at launch and every minute while running, creating one successful local snapshot per India date. Use Check schedule to see the folder and last local copy. A missing drive is retried while open. Keep the destination private and encrypted at the OS level. No provider upload is verified.

Cleanup after success keeps the latest 30 calendar days and one per older calendar week within 84 days. Only tracked scheduled snapshots in the active folder are considered. Manual copies, old destinations and recovery snapshots remain. Disabling or changing the destination clears local tracking for the previous schedule. The schedule lives beside the database and is excluded from backups.

Starting a full restore disables the current schedule before staging, including if validation fails. Re-enable it with the appropriate installation-owner account after checking the destination.
