# Remote backup setup for all users

The app uses one shared Google Apps Script web app. The app owner configures its `/exec` URL once in Vercel. Each user creates a Drive text file, shares that file as **Anyone with the link - Editor**, and enters only their own Drive file link in the app.

## App owner's one-time setup

1. Open the Apps Script project and replace its `Code.gs` with [`google-apps-script/Code.gs`](./google-apps-script/Code.gs). Save it.
2. Select **Deploy → New deployment → Web app**.
3. Set **Execute as** to **Me** and **Who has access** to **Anyone**. Deploy and authorize the script's Drive access.
4. Copy the deployed web app URL ending in `/exec`. Do not use the script editor URL ending in `/edit`.
5. In Vercel, open the app project's **Settings → Environment Variables**. Add `REACT_APP_BACKUP_SCRIPT_URL` with the `/exec` URL as its value. Set it for Production (and Preview if desired), then redeploy the app.
6. Publish the updated PWA. The script endpoint is now included in the deployed app; users do not enter it in their Settings.

To enable app-wide announcements, open **Project Settings → Script Properties** in Apps Script and add:

- `ANNOUNCEMENT_ADMIN_PROFILE_ID` with the admin's profile ID. The Settings admin panel displays the active local profile ID.
- `ANNOUNCEMENT_ADMIN_TOKEN` with a long, random secret value.

The server requires both the active profile ID and admin token before publishing or clearing an announcement. The profile ID is an additional allowlist check, not a secret; keep the token in Script Properties and share it only with trusted admins. Never put the token in the React app or Vercel frontend environment variables. When updating an existing deployment, use **Deploy → Manage deployments → Edit → New version → Deploy** so the `/exec` endpoint runs the new code.

Do not set a Script Property for a single file ID. This script accepts per-user file IDs and checks that each requested file is a plain-text Drive file with link-sharing access set to Editor.

## Each user's setup

1. Create a new `.txt` file in Google Drive.
2. Open **Share → General access**, choose **Anyone with the link**, and set the permission to **Editor**.
3. Copy that file's Drive link.
4. In the PWA, open **Settings → Remote backup** and paste the Drive link. This is the only link each user needs to enter.
5. Tap the sync icon in the app header.

The Drive link is saved in that browser's local storage, not selected by profile name. Users on separate devices or browser profiles have separate local storage and can use different Drive files, even if they have the same display name. The home screen shows the last successful sync time for the active local profile.

After clearing site data, returning users can select **Already used it? Restore my backup** on the welcome screen, paste their Drive link, and sync without creating a new profile first. The app keeps the welcome gate active until a saved profile is restored; an empty file cannot complete this restore flow.

After creating a profile, Settings opens so the user can set monthly income or a cycle-specific amount, and customize money parts, categories, and subcategories. Income starts unset; the app uses it for budget and balance calculations only after the user enters an amount. No money parts, categories, or subcategories are prefilled. The example flow shown for an empty plan is guidance only and does not add anything. Each profile's name, unique ID, hierarchy, and records are saved by ID and included in backup/restore. A reminder appears when a recorded successful backup becomes more than 24 hours old.

## App-wide announcements

An admin can open **Settings → Admin · app-wide announcement**, use the matching profile, enter the token configured in Script Properties, and publish or clear one active message. The PWA checks for announcements when it opens and when it returns to the foreground. Each browser dismisses a given announcement once; publishing another message gives it a new ID, so users see it on their next online app open. The announcement is stored in Apps Script Properties, not in users' Drive backup files.

The first sync accepts an empty text file and writes JSON into it. Existing non-empty content must already be valid backup JSON; malformed text is rejected and not overwritten. The app merges records by ID: records present on only one side are retained, and local fields win when the same ID conflicts. After writing, the app reads the file again, verifies it, and then updates LocalStorage.

## How the shared endpoint selects a user's file

The app extracts the file ID from that user's Drive URL and sends it to the shared `/exec` endpoint. The script checks the ID format, retrieves the file as the deploying account, verifies the file is link-shareable for editing and has MIME type `text/plain`, then reads or writes its contents. It does not keep a fixed file ID in the script and does not create another Drive file.

## Security and limits

- There is no Google sign-in prompt in the PWA. The script owner authorizes Drive access once when deploying the script.
- **Anyone with a user's Drive link can read or edit that user's backup.** The app's shared endpoint is public and visible to users; anyone who has a file link can use it to read or overwrite that file through the app endpoint.
- The announcement read endpoint is public, but publishing and clearing require both the admin profile ID and the admin token stored in Apps Script Properties. The profile ID can be copied or spoofed, so it is not a substitute for the token.
- Backups are plain JSON, not encrypted. Do not use this design for confidential data.
- Because this shared script runs as the deploying account, it uses that account's Apps Script/Drive quotas for all users. It is intended for small-scale use; high traffic can hit quotas.
- Sync requests from different users can arrive concurrently, but the script lock serializes each read/write section across the shared deployment. Heavy traffic can queue or hit Apps Script execution/Drive quotas.
- Drive URLs are stored only in each user's browser LocalStorage, not in the backup. Clearing site data removes the URL, so that user must paste it again to restore.
- Deleted money parts and transactions are tracked and removed during sync. This requires the current `google-apps-script/Code.gs` to be deployed; with an older script, the app reports that the script needs updating instead of restoring those deleted records.
- Tasks, categories, and subcategories still use additive merging, so their deletions can return if they remain in the Drive backup.
