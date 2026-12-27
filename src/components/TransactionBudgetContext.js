import { getBudgetStatus, formatRupees } from '../utils/finance';

export default function TransactionBudgetContext({ transaction, transactions, allocations }) {
  const allocation = allocations.find((item) => item.id === transaction.allocationId);
  const category = allocation?.categories?.find((item) => item.id === transaction.categoryId);
  if (!category) return null;
  const spent = transactions.reduce((sum, entry) => (
    entry.allocationId === transaction.allocationId && entry.categoryId === transaction.categoryId
      ? sum + Number(entry.amount || 0)
      : sum
  ), 0);
  const remaining = Number(category.budget) - spent;
  const balanceLabel = remaining < 0
    ? `Over-expensed ${formatRupees(Math.abs(remaining))}`
    : remaining > 0
      ? `Left ${formatRupees(remaining)}`
      : '';

  return <small className="transaction-budget-context">{category.name} · Plan {formatRupees(category.budget)} · Spent {formatRupees(spent)}{balanceLabel && <> · <span className={`budget-status-${getBudgetStatus(category.budget, spent)} ${remaining < 0 ? 'budget-over-glow' : ''}`}>{balanceLabel}</span></>}</small>;
}
