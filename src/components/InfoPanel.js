import { Check, ChevronRight, Clock3, History, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AllocationIcon, BudgetPlanTree, TransactionBrowser } from './FinanceComponents';
import { CycleLabel } from './BudgetComponents';
import useSwipeToDismiss from './useSwipeToDismiss';
import { formatRupees } from '../utils/finance';

export default function InfoPanel({
  panel, setPanel, transactionView, setTransactionView,
  finance, cycle, setEditingTransaction, deleteTransaction, describeCycle, setEditor, greetingName,
  activeUser, users, activeUserId, switchLocalProfile, setProfileName, setCreateProfileOpen, deleteSetting,
}) {
  const swipeHandlers = useSwipeToDismiss(() => setPanel(null), Boolean(panel));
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
              <button className="setting-item setting-action" onClick={() => setPanel('profiles')}><span className="setting-symbol">{greetingName.charAt(0).toUpperCase()}</span><span><strong>Local profile</strong><small>{activeUser?.name} · on this device</small></span><ChevronRight size={17} /></button>
              <div className="setting-intro"><strong>Income & allocations</strong><small>Set this cycle’s income and plan each rupee. Budgets save automatically.</small></div>
              <div className="income-setting"><span><strong>Income for <CycleLabel label={cycle.label} /></strong><small>Default {formatRupees(finance.income)} · change for this cycle only</small></span><button className="budget-chip" onClick={() => setEditor({ kind: 'cycleIncome', mode: 'edit', cycleKey: cycle.key, cycleLabel: cycle.label })}>{formatRupees(finance.incomeOverrides?.[cycle.key] ?? finance.income)} <Pencil size={13} /></button></div>
              <div className="settings-allocation-list">
                {finance.allocations.map((allocation) => (
                  <div className="settings-allocation" key={allocation.id}>
                    <div className="settings-allocation-head">
                      <span className="setting-symbol"><AllocationIcon type={allocation.icon} size={16} /></span>
                      <span><strong>{allocation.name}</strong><small>Estimated budget · {formatRupees(allocation.budget)}</small></span>
                      <button className="mini-icon" aria-label={`Edit ${allocation.name}`} onClick={() => setEditor({ kind: 'allocation', mode: 'edit', allocationId: allocation.id })}><Pencil size={14} /></button>
                      <button className="mini-icon delete-icon" aria-label={`Remove ${allocation.name}`} onClick={() => deleteSetting({ kind: 'allocation', allocationId: allocation.id })}><Trash2 size={14} /></button>
                    </div>
                    {(allocation.categories || []).map((category) => (
                      <div className="settings-category" key={category.id}>
                        <div className="settings-category-head">
                          <span><strong>{category.name}</strong><small>Budget · {formatRupees(category.budget)}</small></span>
                          <button className="mini-icon" aria-label={`Edit ${category.name}`} onClick={() => setEditor({ kind: 'category', mode: 'edit', allocationId: allocation.id, categoryId: category.id })}><Pencil size={13} /></button>
                          <button className="mini-icon delete-icon" aria-label={`Remove ${category.name}`} onClick={() => deleteSetting({ kind: 'category', allocationId: allocation.id, categoryId: category.id })}><Trash2 size={13} /></button>
                        </div>
                        {(category.subcategories || []).map((subcategory) => (
                          <div className="settings-subcategory" key={subcategory.id}>
                            <span>{subcategory.name} <small>{formatRupees(subcategory.budget)}</small></span>
                            <button className="mini-icon" aria-label={`Edit ${subcategory.name}`} onClick={() => setEditor({ kind: 'subcategory', mode: 'edit', allocationId: allocation.id, categoryId: category.id, subcategoryId: subcategory.id })}><Pencil size={12} /></button>
                            <button className="mini-icon delete-icon" aria-label={`Remove ${subcategory.name}`} onClick={() => deleteSetting({ kind: 'subcategory', allocationId: allocation.id, categoryId: category.id, subcategoryId: subcategory.id })}><Trash2 size={12} /></button>
                          </div>
                        ))}
                        <button className="inline-add" onClick={() => setEditor({ kind: 'subcategory', mode: 'add', allocationId: allocation.id, categoryId: category.id })}><Plus size={13} /> Add subcategory</button>
                      </div>
                    ))}
                    {allocation.categories && <button className="inline-add category-add" onClick={() => setEditor({ kind: 'category', mode: 'add', allocationId: allocation.id })}><Plus size={13} /> Add expense category</button>}
                  </div>
                ))}
              </div>
              <button className="add-allocation-button settings-add" onClick={() => setEditor({ kind: 'allocation', mode: 'add' })}><Plus size={15} /> Add a money part</button>
              <BudgetPlanTree allocations={finance.allocations} income={finance.incomeOverrides?.[cycle.key] ?? finance.income} />
              <p className="local-note">No account needed. Your budgets and transactions stay on this device.</p>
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