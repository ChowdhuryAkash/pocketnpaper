import { History, Pencil, RefreshCw, Settings } from 'lucide-react';

export default function AppHeader({ activeTab, onOpenHistory, onOpenSettings, onSyncBackup, isSyncingBackup }) {
  return (
        <header className="topbar">
          <a className="brand" href="#home" aria-label="Pocket n Paper home" onClick={(event) => event.preventDefault()}>
            <span className="brand-mark"><img src="/pnp.png" alt="" /></span>
            <span className="brand-name">Pocket <span className="brand-n-wrap"><Pencil className="brand-n-pen" size={12} /><i>n</i></span> Paper</span>
          </a>
          <div className="top-actions">
            {activeTab === 'money' && <button className="icon-button" aria-label="Transaction history" onClick={onOpenHistory}><History size={19} /></button>}
            <button className={`icon-button backup-sync-button ${isSyncingBackup ? 'syncing' : ''}`} aria-label={isSyncingBackup ? 'Syncing backup' : 'Sync backup'} title={isSyncingBackup ? 'Syncing backup' : 'Sync backup'} onClick={onSyncBackup} disabled={isSyncingBackup}><RefreshCw size={18} /></button>
            <button className="icon-button" aria-label="Settings" onClick={onOpenSettings}><Settings size={19} /></button>
          </div>
        </header>
  );
}