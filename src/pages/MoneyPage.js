import { Banknote, Clock3, Settings, Wallet } from 'lucide-react';
import { BudgetPlanTree, TransactionBrowser } from '../components/FinanceComponents';
import { CycleLabel } from '../components/BudgetComponents';
import { formatOrdinal, formatRupees } from '../utils/finance';

export default function MoneyPage({
  todayLabel, greeting, greetingName, activeUser, cycle, cycleOptions, setSelectedCycleKey,
  finance, cycleIncome, hasCycleIncome, totalSpent, incomeRemaining, getBudgetStatus, totalBudget, amountToAllocate,
  moneyView, setMoneyView, setPanel, setEditor, cycleTransactions, transactionView, setTransactionView,
  setEditingTransaction, deleteTransaction,
}) {
  return (
<section className="page-content money-page" aria-label="Money">
            <div className="welcome-row">
              <div><p className="eyebrow">{todayLabel}</p><h1>{greeting}, {greetingName}<span className="brand-dot">.</span></h1></div>
              <span className="avatar" aria-label={`${activeUser?.name || 'Your'} profile`}>{greetingName.charAt(0).toUpperCase()}</span>
            </div>
            <section className="balance-card cycle-card">
              <div className="balance-top"><span className="balance-label">YOUR MONEY CYCLE</span><span className="cycle-badge"><Clock3 size={12} /> {cycle.startDay === 1 ? '1st – month end' : `${formatOrdinal(cycle.startDay)} – ${formatOrdinal(cycle.startDay - 1)}`}</span></div>
              <h2><CycleLabel label={cycle.label} /></h2>
              <p className="cycle-range">{cycle.range} <span>· stored as {cycle.key}</span></p>
              <div className="cycle-totals">
                <div><span>Cycle income</span><strong>{hasCycleIncome ? formatRupees(cycleIncome) : 'Set income'}</strong></div>
                <div><span>Spent this cycle</span><strong>{formatRupees(totalSpent)}</strong></div>
              </div>
              {hasCycleIncome && <div className="progress-track"><span style={{ width: `${cycleIncome > 0 ? Math.min(totalSpent / cycleIncome * 100, 100) : 0}%` }} /></div>}
              <div className="balance-footer">
                {!hasCycleIncome ? <span>Set income in Settings to track your balance.</span> : incomeRemaining !== 0 && <span className={`balance-status balance-status-${getBudgetStatus(cycleIncome, totalSpent)} ${incomeRemaining < 0 ? 'budget-over-glow' : ''}`}>
                  {incomeRemaining < 0
                    ? `−${formatRupees(Math.abs(incomeRemaining))} over-expensed`
                    : `+${formatRupees(incomeRemaining)} remaining`}
                </span>}
                {hasCycleIncome && <span>of {formatRupees(cycleIncome)}</span>}
              </div>
              <svg className="cycle-art" viewBox="0 0 132 112" aria-hidden="true">
                <circle cx="87" cy="48" r="37" fill="rgba(255,230,167,.18)" />
                <circle cx="104" cy="20" r="8" fill="#ffd46a" />
                <rect x="27" y="42" width="72" height="43" rx="12" transform="rotate(-12 27 42)" fill="#ffca55" />
                <rect x="39" y="49" width="72" height="43" rx="12" transform="rotate(8 39 49)" fill="#fff5d8" />
                <circle cx="76" cy="70" r="11" fill="#e98132" />
                <path d="M75 64v12m4-9c0-2-1-3-3-3h-2a3 3 0 0 0 0 6h2a3 3 0 0 1 0 6h-3c-2 0-3-1-3-3" fill="none" stroke="#fff9e9" strokeLinecap="round" strokeWidth="2" />
                <path d="m20 24 3 5 5 2-5 2-3 5-2-5-5-2 5-2 2-5Zm91 64 2 4 4 2-4 1-2 4-2-4-4-1 4-2 2-4Z" fill="#ffe59a" />
              </svg>
              <div className="balance-decoration decoration-one" /><div className="balance-decoration decoration-two" />
            </section>

            <div className="cycle-switcher" role="tablist" aria-label="Select money cycle">
              {cycleOptions.map((option, index) => (
                <button key={option.id} role="tab" aria-selected={cycle.id === option.id} className={cycle.id === option.id ? 'selected' : ''} onClick={() => setSelectedCycleKey(option.id)}>
                  <strong>{index === 0 ? 'This cycle' : index === 1 ? 'Last cycle' : `${index} cycles ago`}</strong>
                  <small><CycleLabel label={option.label} /> · {option.key}</small>
                </button>
              ))}
            </div>

            <div className={`allocation-total ${hasCycleIncome ? `allocation-${getBudgetStatus(cycleIncome, totalBudget)}` : 'allocation-unset'}`}>
              <div><span>Planned across your money</span><strong>{formatRupees(totalBudget)} {hasCycleIncome && <small>of {formatRupees(cycleIncome)}</small>}</strong></div>
              {!hasCycleIncome ? <span className="allocation-remaining">Set income to compare your plan.</span> : amountToAllocate !== 0 && <span className={`allocation-remaining allocation-status-${getBudgetStatus(cycleIncome, totalBudget)} ${amountToAllocate < 0 ? 'budget-over-glow' : ''}`}>{amountToAllocate < 0
                ? `−${formatRupees(Math.abs(amountToAllocate))} over-allocated`
                : `+${formatRupees(amountToAllocate)} unassigned`}</span>}
            </div>

            <div className="section-heading allocation-heading">
              <div><h2>{moneyView === 'plan' ? 'Planned budget' : 'Actual expenses'}</h2><p>{moneyView === 'plan' ? 'Your estimated cycle budget' : <><CycleLabel label={cycle.label} /> · {cycleTransactions.length} transactions</>}</p></div>
              <button className="text-button" onClick={() => { setPanel('settings'); setEditor(null); }}><Settings size={14} /> Edit plan</button>
            </div>
            <div className="money-mode-toggle" role="tablist" aria-label="Money view">
              <button role="tab" aria-selected={moneyView === 'plan'} className={moneyView === 'plan' ? 'selected' : ''} onClick={() => setMoneyView('plan')}><Wallet size={14} /> Budget plan</button>
              <button role="tab" aria-selected={moneyView === 'activity'} className={moneyView === 'activity' ? 'selected' : ''} onClick={() => setMoneyView('activity')}><Banknote size={14} /> Actual expenses</button>
            </div>
            {moneyView === 'plan' ? (
              <BudgetPlanTree allocations={finance.allocations} income={cycleIncome} transactions={cycleTransactions} cycleLabel={cycle.label} />
            ) : (
              <TransactionBrowser transactions={cycleTransactions} allocations={finance.allocations} view={transactionView} onViewChange={setTransactionView} emptyTitle="No transactions this cycle" cycleStartDay={finance.cycleStartDay} onEdit={setEditingTransaction} onDelete={deleteTransaction} />
            )}
          </section>
  );
}