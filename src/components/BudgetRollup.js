import { formatRupees } from '../utils/finance';

export default function BudgetRollup({ planned, limit, hasChildren }) {
  if (!hasChildren) return <strong>{formatRupees(limit)}</strong>;
  const difference = Number(limit || 0) - planned;
  const note = difference > 0
    ? `Unallocated ${formatRupees(difference)}`
    : difference < 0
      ? `Over allocated · short by ${formatRupees(Math.abs(difference))}`
      : '';

  return (
    <span className="plan-tree-rollup">
      <strong>{formatRupees(limit)}</strong>
      {note && <small className={`plan-tree-rollup-note budget-status-${difference > 0 ? 'safe' : 'danger'} ${difference < 0 ? 'budget-over-glow' : ''}`}>{note}</small>}
    </span>
  );
}
