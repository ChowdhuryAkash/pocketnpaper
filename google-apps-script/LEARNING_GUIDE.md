# Pocket n Paper remote backup: learning guide

This guide explains how the PWA's backup, restore, and app-wide announcement flows work, why they use an Apps Script web app, and how the code pieces fit together.

## 1. The moving parts

There are three parts:

1. **The PWA in the browser** keeps the live app data in `window.localStorage`.
2. **The shared Google Apps Script web app** is one server-side bridge for all users. Its `/exec` URL is set once as the app owner's `REACT_APP_BACKUP_SCRIPT_URL` Vercel environment variable and included in the deployed PWA. It runs with the Google Drive permission of the account that deployed it.
3. **Each user's Drive text file** stores that user's JSON snapshot. The user-specific Drive link is saved only in that user's browser.

The same Apps Script deployment also stores a single active app-wide announcement in Script Properties. Announcement text is separate from users' Drive backup files.

The Drive sharing URL is a link to a Drive page, not a file-writing API. A browser page also cannot directly write to Drive through that URL. The shared Apps Script URL is the API endpoint; each user's Drive file URL tells the app which file to use. The browser sends the file ID to the script, and the script checks its format, link-edit sharing permission, and plain-text MIME type before accessing it. There is no single file ID hardcoded in the script.

The PWA does not show a Google sign-in screen. The script owner authorizes Drive access once while deploying the script. The shared endpoint is public and included in the app, but it can only access files when the caller provides that file's ID and the file is configured as link-editable.

## 2. Where the app's local data lives

The app's records are JSON strings in LocalStorage. The relevant keys are:

| Key | Contents |
| --- | --- |
| `pocket-local-users-v1` | All local profile names and IDs |
| `pocket-active-user-v1` | Currently selected profile ID |
| `pocket-finance-v2:<profile-id>` | That profile's income, budgets, hierarchy, and transactions |
| `pocket-tasks:<profile-id>` | That profile's tasks |

The app reads and writes profile data in [`src/App.js`](../src/App.js). The backup code deliberately includes only these keys. The user's Drive URL is stored under `pocket-remote-backup-file-url-v1` in LocalStorage, so it is not copied into the Drive backup. Users on separate devices or browser profiles have separate LocalStorage; their links are not matched by profile name. The last successful sync time is stored under a key scoped to the active profile ID. The shared Apps Script endpoint is configured at build time with the `REACT_APP_BACKUP_SCRIPT_URL` environment variable; individual users do not enter it.

Each profile stores its own finance object under `pocket-finance-v2:<profile-id>`. On first profile creation, Settings opens to guide the user through setting monthly or cycle-specific income and adding/removing money parts, categories, and subcategories. Income starts unset, and budget/balance calculations use it only after the user enters an amount. Categories can belong to any money part. These hierarchy edits are persisted under that profile ID and included in backup/restore. A reminder is shown once the last successful sync is more than 24 hours old.

A fresh profile starts with `income: null` and an empty `allocations` array. On first load after this change, the old preset income amounts are cleared from saved base income and cycle overrides once; other saved amounts are preserved. The illustrative setup in Settings is static guidance only; it is never inserted into LocalStorage or a backup.

## 3. What the Drive file contains

The file's text is replaced with JSON in this shape:

```json
{
  "version": 1,
  "updatedAt": "2026-12-29T10:00:00.000Z",
  "storage": {
    "pocket-local-users-v1": [
      { "id": "profile-id", "name": "Alex" }
    ],
    "pocket-active-user-v1": "profile-id",
    "pocket-finance-v2:profile-id": {
      "income": null,
      "incomeOverrides": {},
      "incomePresetMigrationVersion": 1,
      "cycleStartDay": 28,
      "allocations": [],
      "transactions": []
    },
    "pocket-tasks:profile-id": []
  }
}
```

The example is abbreviated; the actual `storage` values contain all locally saved profiles and their data. This is readable JSON, not encrypted data. Do not manually edit the file unless you understand the schema. An empty text file is accepted as a new backup; non-empty invalid JSON is rejected rather than overwritten.

## 4. What happens when Sync is tapped

The flow is implemented by [`src/utils/remoteBackup.js`](../src/utils/remoteBackup.js), called from [`src/App.js`](../src/App.js):

1. Validate that the app owner configured an HTTPS Apps Script `/exec` URL and that the user entered a Google Drive file URL.
2. Read the user's per-file ID from the Drive URL.
3. Collect and parse the app's LocalStorage data keys.
4. Send a `GET` request to the Apps Script endpoint with `action=read`, `fileId`, and a temporary JSONP callback. JSONP lets the browser read the response cross-origin without opening a Google login window.
5. Merge the returned remote `storage` with the local snapshot.
6. Submit the merged JSON to Apps Script as a normal HTML form targeted at a hidden iframe. This avoids browser CORS restrictions on cross-origin write responses.
7. The script takes a short project lock, reads the latest file content, merges it with the incoming snapshot, and writes the result. The lock prevents two writes from simultaneously replacing each other's newly added records.
8. Fetch the file again and verify it contains the records sent by this device. The client also accepts additional records added by another sync.
9. Only after verification succeeds, write the verified remote snapshot into LocalStorage.
10. Refresh React state so the profile and data on screen match LocalStorage.

Network, format, timeout, and verification errors are shown in the app. A failed verification leaves LocalStorage unchanged.

## 5. Merge rules and deletion behavior

The merge helper is `mergeBackupStorage()` in [`src/utils/remoteBackup.js`](../src/utils/remoteBackup.js):

- It only accepts the app data keys listed above.
- Arrays of objects with IDs are combined by ID.
- A record present only remotely is kept; a record present only locally is added.
- If an ID exists on both sides, their object fields are merged, with the local value winning when the same field conflicts.
- Nested objects and arrays (for example profiles, transactions, and tasks) use the same rules.
- Values without IDs are kept once when their JSON values are identical.
- Deleted money parts are recorded in each profile's `deletedAllocationIds` list. The client and Apps Script remove those IDs from merged allocations so a remote copy cannot restore them.
- Deleted transactions are recorded in each profile's `deletedTransactionIds` list. The client and Apps Script remove those IDs from merged transactions so a remote copy cannot restore them.

This is still an additive merge for tasks. If a task is deleted on a device but still exists in the remote file, the remote copy can be added back on the next sync. Deletions of categories and subcategories are also not tracked yet.

After updating the app, update the Apps Script project with the current [`Code.gs`](./Code.gs) and redeploy it. If the deployed script is outdated, the app detects when a deleted money part or transaction returns in the verified response and reports that the script needs updating rather than reloading that item locally.

For the first restore on a newly initialized profile, the app selects the remote active profile when the just-created local profile still has untouched defaults. This makes restored data appear immediately rather than leaving the screen on a blank starter profile.

The app disables the Sync button while a request is running, but it does not lock every editing control. Avoid adding or editing records until the success message appears. All users share the same Apps Script project lock, so concurrent requests can arrive but each read/write section is serialized across users. High traffic may queue or hit Apps Script execution/Drive quotas. Simultaneous syncs of the same file may still have conflicting edits to the same record, with the last incoming version winning.

## 6. Configure the Apps Script bridge

1. Open `script.google.com` and create or open the app owner's Apps Script project.
2. Copy the contents of [`Code.gs`](./Code.gs) into the project's `Code.gs` file and save. The project editor URL ending in `/edit` is not the API endpoint.
3. Choose **Deploy → New deployment → Web app**.
4. Set **Execute as** to **Me** and **Who has access** to **Anyone**. Deploy and authorize Drive access when prompted.
5. Copy the deployed web app URL ending in `/exec`.
6. In Vercel, add `REACT_APP_BACKUP_SCRIPT_URL` with that `/exec` URL and redeploy the PWA.
7. Each user creates their own plain-text Drive file, shares it as **Anyone with the link - Editor**, enters that file link in Settings, and taps Sync.

`Code.gs` defines `doGet()` for reading and `doPost()` for writing. Both call `getBackupFile_()`, which validates the requested ID, then checks the Drive file's link-sharing permission and MIME type before using `DriveApp.getFileById()`. Each user supplies a different allowed file link; the script does not create another file.

The setup instructions are also in [`REMOTE_BACKUP_SETUP.md`](./REMOTE_BACKUP_SETUP.md).

## 6. App-wide announcements

To enable announcements, add `ANNOUNCEMENT_ADMIN_PROFILE_ID` and `ANNOUNCEMENT_ADMIN_TOKEN` under **Project Settings → Script Properties**. The first is the allowed local profile ID; the second must be a long random value kept out of the frontend and Vercel client-side environment variables. The Settings admin panel displays the active profile ID. Update the active web app deployment to a new version after changing `Code.gs`.

The PWA reads the active message on app launch and when the page returns to the foreground. The message has a unique ID, and each browser stores the ID it dismissed in LocalStorage. Publishing a new message creates a new ID and prompts users again. The admin control is in Settings; publishing and clearing are verified by reading the announcement back. `doPost()` checks both the submitted profile ID and token against Script Properties before changing the active message. The profile ID is not a secret, so the token remains necessary. The read endpoint is public, so announcement text is not private.

## 7. Restoring after clearing browser data

Clearing site data removes the app records and the user's saved Drive file URL. The shared endpoint is part of the deployed app and does not need to be re-entered. The Drive file remains separate from browser storage. To restore:

1. Open the same deployed PWA URL.
2. On the welcome screen, select **Already used it? Restore my backup** and enter the user's Drive file URL.
3. Tap **Sync and restore** and wait for the success message. The app verifies the backup contains a saved profile before finishing; it does not create a new profile first.

The Drive file URL is stored only in this browser's LocalStorage; it is not part of the backup. Keep it somewhere you can retrieve it if you clear site data or move to another device.

## 8. Security and operational notes

- The endpoint is intentionally deployed for **Anyone** and has no user sign-in. Its URL is included in the public PWA. A caller also needs the user's Drive file ID; anyone with that link can read or overwrite the backup through the endpoint.
- The Drive file link is configured for link-based editing. This design offers convenience, not confidentiality or protection against tampering.
- The script runs as its deploying Google account. That account must have access to the configured file.
- All users share the same Apps Script deployment and consume its owner's Apps Script/Drive quotas. It is suitable for small-scale use; high traffic can hit quotas.
- Sync requires an internet connection. Regular app use still works offline using LocalStorage.
- The React tests cover the merge rules and settings input, but they do not contact Google Drive. Test the live endpoint with non-critical data before relying on it.
- A successful sync replaces the text file's contents with the JSON snapshot. Keep a separate copy before changing the script or file setup.
- The app checks and verifies JSON writes, but it does not keep Drive file revision history or automatic dated backup copies.
