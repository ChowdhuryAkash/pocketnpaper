import { Wallet } from 'lucide-react';
import { AllocationIcon } from './AllocationIcon';
import { BudgetRollup, BudgetSummary, CycleLabel } from './BudgetComponents';
import { formatRupees } from '../utils/finance';

export default function BudgetPlanTree({ allocations, income, transactions, cycleLabel }) {
  const showsSpending = Array.isArray(transactions);
  const entries = (transactions || []).filter((transaction) => transaction.type !== 'income');
  const orderedAllocations = [...allocations].sort((left, right) => {
    const leftIsExpense = left.id === 'expense' || left.name.trim().toLowerCase() === 'expense';
    const rightIsExpense = right.id === 'expense' || right.name.trim().toLowerCase() === 'expense';
    return leftIsExpense === rightIsExpense ? 0 : leftIsExpense ? -1 : 1;
  });
  const sumSpent = (matches) => entries.reduce((sum, transaction) => (
    matches(transaction) ? sum + Number(transaction.amount || 0) : sum
  ), 0);
  const totalSpent = entries.reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);
  const totalPlanned = orderedAllocations.reduce((sum, allocation) => sum + Number(allocation.budget || 0), 0);
  const getCategoryPlanTotal = (category) => (category.subcategories || []).length > 0
    ? category.subcategories.reduce((sum, subcategory) => sum + Number(subcategory.budget || 0), 0)
    : Number(category.budget || 0);
  const getAllocationPlanTotal = (allocation) => (allocation.categories || []).length > 0
    ? allocation.categories.reduce((sum, category) => sum + getCategoryPlanTotal(category), 0)
    : Number(allocation.budget || 0);

  return (
    <section className={`monthly-plan-tree ${showsSpending ? 'activity-plan-tree' : ''}`}>
      <div className="monthly-plan-heading"><span className="plan-art-icon"><Wallet size={16} /></span><span><strong>Cycle estimated plan</strong><small>{cycleLabel ? <><CycleLabel label={cycleLabel} /> · planned, spent, and remaining</> : 'Your budget, in one view'}</small></span><strong>{formatRupees(income)}</strong></div>
      {orderedAllocations.map((allocation) => <div className="plan-tree-allocation" key={allocation.id}>
        <div className="plan-tree-row plan-tree-main-row">
          <span className="plan-tree-name plan-tree-allocation-name"><AllocationIcon type={allocation.icon} size={14} />{allocation.name}</span>
          {showsSpending
            ? <BudgetSummary budget={allocation.budget} spent={sumSpent((transaction) => transaction.allocationId === allocation.id)} />
            : <BudgetRollup
              planned={getAllocationPlanTotal(allocation)}
              limit={allocation.budget}
              hasChildren={(allocation.categories || []).length > 0}
            />}
        </div>
        {(allocation.categories || []).map((category) => <div className="plan-tree-category" key={category.id}>
          <div className="plan-tree-row">
            <span className="plan-tree-name plan-tree-category-name">{category.name}</span>
            {showsSpending
              ? <BudgetSummary budget={category.budget} spent={sumSpent((transaction) => transaction.allocationId === allocation.id && transaction.categoryId === category.id)} />
              : <BudgetRollup
                planned={getCategoryPlanTotal(category)}
                limit={category.budget}
                hasChildren={(category.subcategories || []).length > 0}
              />}
          </div>
          {(category.subcategories || []).map((subcategory) => <div className="plan-tree-row plan-tree-subcategory" key={subcategory.id}>
            <span className="plan-tree-name plan-tree-subcategory-name">{subcategory.name}</span>
            {showsSpending
              ? <BudgetSummary budget={subcategory.budget} spent={sumSpent((transaction) => transaction.allocationId === allocation.id && transaction.categoryId === category.id && transaction.subcategoryId === subcategory.id)} />
              : <strong>{formatRupees(subcategory.budget)}</strong>}
          </div>)}
        </div>)}
      </div>)}
      <div className="plan-tree-total"><span>Total planned</span>
        {showsSpending ? <BudgetSummary budget={totalPlanned} spent={totalSpent} /> : <strong>{formatRupees(totalPlanned)}</strong>}
      </div>
    </section>
  );
}
