import { History, Pencil, Settings } from 'lucide-react';

export default function AppHeader({ activeTab, onOpenHistory, onOpenSettings }) {
  return (
        <header className="topbar">
          <a className="brand" href="#home" aria-label="Pocket n Paper home" onClick={(event) => event.preventDefault()}>
            <span className="brand-mark"><img src="/pnp.png" alt="" /></span>
            <span className="brand-name">Pocket <span className="brand-n-wrap"><Pencil className="brand-n-pen" size={12} /><i>n</i></span> Paper</span>
          </a>
          {activeTab === 'money' ? (
            <div className="top-actions">
              <button className="icon-button" aria-label="Transaction history" onClick={onOpenHistory}><History size={19} /></button>
              <button className="icon-button" aria-label="Settings" onClick={onOpenSettings}><Settings size={19} /></button>
            </div>
          ) : (
            <button className="icon-button" aria-label="Settings" onClick={onOpenSettings}><Settings size={19} /></button>
          )}
        </header>
  );
}