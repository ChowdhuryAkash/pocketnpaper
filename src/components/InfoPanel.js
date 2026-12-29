import { Check, ChevronRight, Clock3, History, Pencil, Plus, X } from 'lucide-react';
import { BudgetPlanTree, TransactionBrowser } from './FinanceComponents';
import { CycleLabel } from './BudgetComponents';
import useSwipeToDismiss from './useSwipeToDismiss';
import { formatRupees } from '../utils/finance';

export default function InfoPanel({
  panel, setPanel, transactionView, setTransactionView,
  finance, cycle, setEditingTransaction, deleteTransaction, describeCycle, setEditor, greetingName,
  activeUser, users, activeUserId, switchLocalProfile, setProfileName, setCreateProfileOpen, deleteSetting,
  remoteBackupFileUrl, onRemoteBackupFileUrlChange, onOpenAnnouncementAdmin, canOpenAnnouncementAdmin,
}) {
  const swipeHandlers = useSwipeToDismiss(() => setPanel(null), Boolean(panel));
  const cycleIncome = finance.incomeOverrides?.[cycle.key] ?? finance.income;
  if (!panel) return null;
  return (
      <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPanel(null); }}>
        <section
          className={`sheet info-sheet ${panel === 'settings' ? 'settings-sheet' : ''}`}
          {...swipeHandlers}
        >
          <div className="sheet-handle" />
          <div className="sheet-title-row"><div><p className="eyebrow">{panel === 'history' ? 'YOUR MONEY, IN CONTEXT' : panel === 'profiles' ? 'PEOPLE ON THIS DEVICE' : 'YOUR LOCAL MONEY PLAN'}</p><h2>{panel === 'history' ? 'Transaction history' : panel === 'profiles' ? 'Switch profile' : 'Settings'}</h2></div><button className="icon-button" aria-label="Close" onClick={() => setPanel(null)}><X size={19} /></button></div>
          {panel === 'history' ? (
            <div className="history-list">
              {finance.transactions.length > 0
                ? <TransactionBrowser transactions={finance.transactions} view={transactionView} onViewChange={setTransactionView} emptyTitle="No transactions recorded" cycleStartDay={finance.cycleStartDay} onEdit={setEditingTransaction} onDelete={deleteTransaction} />
                : <div className="transaction-empty"><span className="empty-icon"><History size={17} /></span><strong>No transactions recorded</strong><p>Your entries will be kept on this device.</p></div>}
            </div>
          ) : panel === 'settings' ? (
            <div className="settings-list">
              <div className="setting-item"><span className="setting-symbol">₹</span><span><strong>Currency</strong><small>Indian Rupee (INR)</small></span></div>
              <div className="setting-item"><span className="setting-symbol"><Clock3 size={17} /></span><span><strong>Money cycle</strong><small>{describeCycle(finance.cycleStartDay)}</small></span><button className="budget-chip" aria-label="Edit money cycle" onClick={() => setEditor({ kind: 'cycle', mode: 'edit' })}>Edit <Pencil size={13} /></button></div>
              <button className="setting-item setting-action" onClick={() => setPanel('profiles')}><span className="setting-symbol">{greetingName.charAt(0).toUpperCase()}</span><span><strong>Local profile</strong><small>{activeUser?.name} · on this device</small><small className="local-profile-id">Profile ID: {activeUserId}</small></span><ChevronRight size={17} /></button>
              <div className="setting-intro"><strong>Remote backup</strong></div>
              <label className="field-label remote-backup-field">Google Drive backup file link<input type="url" value={remoteBackupFileUrl} onChange={(event) => onRemoteBackupFileUrlChange(event.target.value)} placeholder="https://drive.google.com/file/d/…/view" autoComplete="url" /></label>
              <p className="backup-security-note">Your file must allow anyone with its link to edit. Anyone with that link can read or change its backup.</p>
              <div className="setting-intro"><strong>Money flow</strong><small>Customize income, money parts, categories, and subcategories for this profile.</small></div>
              <figure className="money-flow-example">
                <img
                  className="money-flow-example-image"
                  src="/money-flow-example.svg"
                  alt="Illustrative money flow: Income or Salary branches into Expense with Fixed and Irregular categories, EMI, Savings, and Reserve Money. The categories shown are examples only."
                />
                <figcaption>Example only—not saved to your profile. Create your own flow below.</figcaption>
              </figure>
              <div className="income-setting"><span><strong>Monthly income</strong><small>Used for cycles without a custom amount</small></span><button className="budget-chip" aria-label="Edit monthly income" onClick={() => setEditor({ kind: 'defaultIncome', mode: 'edit' })}>{finance.income === null ? 'Set income' : formatRupees(finance.income)} <Pencil size={13} /></button></div>
              <div className="income-setting"><span><strong>Income for <CycleLabel label={cycle.label} /></strong><small>Override for this cycle only</small></span><button className="budget-chip" aria-label={`Edit income for ${cycle.label}`} onClick={() => setEditor({ kind: 'cycleIncome', mode: 'edit', cycleKey: cycle.key, cycleLabel: cycle.label })}>{cycleIncome === null ? 'Set income' : formatRupees(cycleIncome)} <Pencil size={13} /></button></div>
              <BudgetPlanTree
                allocations={finance.allocations}
                income={cycleIncome}
                cycleLabel={cycle.label}
                onEditItem={setEditor}
                onDeleteItem={deleteSetting}
                onAddItem={setEditor}
              />
              <p className="local-note">No account needed. Your budgets and transactions stay on this device.</p>
              {canOpenAnnouncementAdmin && <button className="announcement-admin-launch" type="button" onClick={onOpenAnnouncementAdmin}>Admin · app-wide announcement</button>}
            </div>
          ) : (
            <div className="profile-picker">
              <p>Each local profile keeps its own income, budgets, tasks, and transactions.</p>
              {users.map((user) => <button key={user.id} className={`profile-option ${user.id === activeUserId ? 'current-profile' : ''}`} onClick={() => switchLocalProfile(user)}><span className="profile-initial">{user.name.charAt(0).toUpperCase()}</span><span><strong>{user.name}</strong><small>{user.id === activeUserId ? 'Current profile' : 'Saved on this device'}</small></span>{user.id === activeUserId && <Check size={16} />}</button>)}
              <button className="add-allocation-button" onClick={() => { setProfileName(''); setCreateProfileOpen(true); }}><Plus size={15} /> Add another local profile</button>
            </div>
          )}
        </section>
      </div>
  );
}