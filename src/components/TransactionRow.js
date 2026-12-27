import { useState } from 'react';
import { Banknote, ChevronDown, Pencil, Trash2 } from 'lucide-react';
import TransactionBudgetContext from './TransactionBudgetContext';
import { getCycle, getRelativeDateLabel, getTransactionDate, formatRupees } from '../utils/finance';

export default function TransactionRow({ transaction, transactions = [], allocations = [], cycleStartDay, mode = 'tree', onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const date = getTransactionDate(transaction);
  const fullDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const cycleKey = getCycle(date, cycleStartDay).key;
  const trail = [transaction.allocationName, transaction.categoryName, transaction.subcategoryName].filter(Boolean).join(' › ');
  const rowDescription = mode === 'date'
    ? [trail, transaction.comment].filter(Boolean).join(' · ')
    : [getRelativeDateLabel(date), transaction.comment].filter(Boolean).join(' · ');

  return (
    <article className={`transaction-entry ${expanded ? 'transaction-entry-expanded' : ''}`}>
      <div className="transaction-entry-actions">
        <button className="transaction-entry-main" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          <span className="transaction-entry-icon"><Banknote size={16} /></span>
          <span className="transaction-entry-copy"><strong>{transaction.title}</strong><small>{rowDescription}</small>
            {mode === 'date' && <TransactionBudgetContext transaction={transaction} transactions={transactions} allocations={allocations} />}
          </span>
          <strong className="transaction-entry-amount">{formatRupees(transaction.amount)}</strong>
          <ChevronDown size={14} className={expanded ? 'transaction-entry-chevron expanded' : 'transaction-entry-chevron'} />
        </button>
        {onEdit && transaction.type !== 'income' && <button className="transaction-edit-button" aria-label={`Edit ${transaction.title}`} onClick={() => onEdit(transaction)}><Pencil size={14} /></button>}
        {onDelete && <button className="transaction-edit-button transaction-delete-button" aria-label={`Delete ${transaction.title}`} onClick={() => onDelete(transaction.id)}><Trash2 size={14} /></button>}
      </div>
      {expanded && <div className="transaction-entry-details">
        <div><small>Date</small><strong>{fullDate}</strong></div>
        <div><small>Amount</small><strong>{formatRupees(transaction.amount)}</strong></div>
        <div><small>Money plan</small><strong>{trail || 'General'}</strong></div>
        <div><small>Cycle record</small><strong>{cycleKey}</strong></div>
        {transaction.comment && <div className="transaction-comment"><small>Comment</small><strong>{transaction.comment}</strong></div>}
      </div>}
    </article>
  );
}
