import { formatRupees, getBudgetStatus } from '../utils/finance';

export default function BudgetSummary({ budget, spent }) {
  const remaining = Number(budget) - spent;
  const status = getBudgetStatus(budget, spent);
  return (
    <span className="budget-summary">
      {budget !== null && budget !== undefined && <strong>Plan {formatRupees(budget)}</strong>}
      <span className="budget-summary-details">
        <small>Spent {formatRupees(spent)}</small>
        {budget !== null && budget !== undefined && remaining !== 0 && (remaining < 0
          ? <small className={`budget-balance budget-status-${status} budget-over-glow`}>Over-expensed {formatRupees(Math.abs(remaining))}</small>
          : <small className={`budget-balance budget-status-${status}`}>Left {formatRupees(remaining)}</small>)}
      </span>
    </span>
  );
}
