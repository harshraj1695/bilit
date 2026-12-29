# Security and account recovery

Local application access control is not encryption or isolation from a malicious OS administrator. Use appropriate Windows account permissions, disk encryption and restricted backup destinations.

Passwords use Argon2id with 64 MiB memory, three iterations and one parallel lane. No default password or hidden master credential exists. First setup creates an owner and explicitly assigned shop admin. Shop admins cannot create other shops without valid installation-owner credentials. Owner credentials do not automatically open shop data. Owner backup/restore can access all shop data and is explicitly labeled.

Repeated failed credentials persist backoff in SQLite; five or more failures begin exponential delays, capped at 15 minutes. Sessions live in main-process memory and are lost on restart. Fifteen minutes of inactivity locks the session; UI input resets its timer. Lock/sign-out prompts when a cart is unsaved; idle lock discards an unheld cart. Hold important work first. Screen lock currently signs out rather than preserving a concealed cart.

Each operation validates a strict Zod input and output DTO and authorizes the current role. Cross-business IDs cannot widen scope. Costs are excluded from biller product and invoice DTOs. Biller invoice history is limited to their own bills. Async work is tied to session generation; renderer epochs discard results after switching accounts. Print windows close on login/logout. Native dialogs do not grant arbitrary renderer file paths.

The CSP denies remote connections and script sources. Window creation/navigation and permission requests are restricted. Document content is HTML escaped; templates cannot contain arbitrary user HTML/JS. No telemetry, cloud credentials, payment-card details or remote updates are used.

## Recovery

Shop admins can reset staff passwords. To prepare for forgotten installation-owner credentials, open Exports & backups → Owner recovery & daily backups and generate a code using owner credentials. Keep it private. Only the Argon2id digest is stored. Generating a replacement revokes the previous code. On the login screen choose Recover installation owner and enter username, code and a new password. A successful reset consumes the code and clears the owner lockout. Generate another code afterward. A full database restore also restores the credentials and recovery state of that snapshot. Owner recovery does not grant shop access.

Full backups include password hashes and all shops and are currently unencrypted. Workbook export omits all credentials and redacts customer/reference fields unless explicitly opted in. A SHA-256 manifest detects accidental corruption but does not authenticate an attacker-controlled backup. Only restore trusted backups.

## Release security gates

Review dependency advisories, review the pinned GitHub Actions commits, verify Windows data ACLs and sandbox behavior, test concurrent/stale requests and lockout, and review the unfinished restore/persistence edge cases in limitations. CI does not replace this review.
