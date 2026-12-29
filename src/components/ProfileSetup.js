import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import useSwipeToDismiss from './useSwipeToDismiss';

export default function ProfileSetup({
  activeUser, createProfileOpen, profileName, setProfileName, onCreate,
  onRestoreBackup, backupStatus, isSyncingBackup, onClose,
}) {
  const [restoreMode, setRestoreMode] = useState(false);
  const [backupFileUrl, setBackupFileUrl] = useState('');
  const swipeHandlers = useSwipeToDismiss(onClose, Boolean(activeUser && createProfileOpen));
  if (activeUser && !createProfileOpen) return null;

  function handleSubmit(event) {
    if (!restoreMode) {
      onCreate(event);
      return;
    }
    event.preventDefault();
    onRestoreBackup(backupFileUrl);
  }

  return (
      <div className="overlay profile-overlay" onMouseDown={(event) => {
        if (event.target === event.currentTarget && activeUser) onClose();
      }}>
        <form className="sheet profile-sheet" role="dialog" aria-modal="true" aria-labelledby="profile-setup-title" onSubmit={handleSubmit} {...swipeHandlers}>
          <div className="profile-art"><span className="profile-art-sun" /><span className="profile-art-paper"><img src="/pnp.png" alt="" /></span><span className="profile-art-spark">✦</span></div>
          <p className="eyebrow">{restoreMode ? 'WELCOME BACK' : activeUser ? 'A NEW LOCAL SPACE' : 'WELCOME TO POCKET N PAPER'}</p>
          <h2 id="profile-setup-title">{restoreMode ? 'Restore your backup' : activeUser ? 'Add a profile' : 'A little more personal.'}</h2>
          <p className="profile-caption">{restoreMode
            ? 'Paste the Drive file link you used before. Your saved profile and data will be restored before you can continue.'
            : activeUser
              ? 'A separate local profile keeps its data on this device.'
              : 'No sign-up—just enter your name. By default, your data stays on this device. Optional Drive backup is also available.'}</p>
          {restoreMode ? (
            <>
              <label className="field-label">Google Drive backup file link<input type="url" value={backupFileUrl} onChange={(event) => setBackupFileUrl(event.target.value)} placeholder="https://drive.google.com/file/d/…/view" autoComplete="url" required autoFocus /></label>
              {backupStatus && <p className={`profile-restore-status backup-status-${backupStatus.type}`} role="status">{backupStatus.message}</p>}
              <div className="profile-restore-actions">
                <button className="submit-button" type="submit" disabled={isSyncingBackup}>{isSyncingBackup ? 'Restoring…' : 'Sync and restore'} <ChevronRight size={17} /></button>
                <button className="profile-secondary-button" type="button" onClick={() => setRestoreMode(false)} disabled={isSyncingBackup}>Back</button>
              </div>
            </>
          ) : (
            <>
              <label className="field-label">Your name<input value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="e.g. Alex" autoComplete="given-name" maxLength="40" required autoFocus /></label>
              <button className="submit-button" type="submit">{activeUser ? 'Create local profile' : 'Start my money planning'} <ChevronRight size={17} /></button>
              {!activeUser && <button className="profile-secondary-button restore-entry-button" type="button" onClick={() => setRestoreMode(true)}>Already used it? Restore my backup</button>}
            </>
          )}
        </form>
      </div>
  );
}