import { Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { AllocationIcon } from './AllocationIcon';
import { BudgetRollup, BudgetSummary, CycleLabel } from './BudgetComponents';
import { formatRupees, sortHierarchyItems } from '../utils/finance';

export default function BudgetPlanTree({
  allocations, income, transactions, cycleLabel, onEditItem, onDeleteItem, onAddItem,
}) {
  const showsSpending = Array.isArray(transactions);
  const entries = (transactions || []).filter((transaction) => transaction.type !== 'income');
  const orderedAllocations = sortHierarchyItems(allocations, 'allocation');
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
  const renderActions = (kind, allocation, category, subcategory) => {
    if (!onEditItem) return null;
    const item = { kind, allocationId: allocation.id };
    if (category) item.categoryId = category.id;
    if (subcategory) item.subcategoryId = subcategory.id;
    const name = subcategory?.name || category?.name || allocation.name;
    return (
      <span className="plan-tree-actions">
        <button className="mini-icon" aria-label={`Edit ${name}`} onClick={() => onEditItem({ ...item, mode: 'edit' })}><Pencil size={12} /></button>
        {onDeleteItem && <button className="mini-icon delete-icon" aria-label={`Remove ${name}`} onClick={() => onDeleteItem(item)}><Trash2 size={12} /></button>}
      </span>
    );
  };

  return (
    <section className={`monthly-plan-tree ${showsSpending ? 'activity-plan-tree' : ''} ${onEditItem ? 'editable-plan-tree' : ''}`}>
      <div className="monthly-plan-heading"><span className="plan-art-icon"><Wallet size={16} /></span><span><strong>Cycle estimated plan</strong><small>{cycleLabel ? <><CycleLabel label={cycleLabel} /> · planned, spent, and remaining</> : 'Your budget, in one view'}</small></span><strong>{income === null ? 'Set income' : formatRupees(income)}</strong></div>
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
          {renderActions('allocation', allocation)}
        </div>
        {sortHierarchyItems(allocation.categories || [], 'category').map((category) => <div className="plan-tree-category" key={category.id}>
          <div className="plan-tree-row">
            <span className="plan-tree-name plan-tree-category-name">{category.name}</span>
            {showsSpending
              ? <BudgetSummary budget={category.budget} spent={sumSpent((transaction) => transaction.allocationId === allocation.id && transaction.categoryId === category.id)} />
              : <BudgetRollup
                planned={getCategoryPlanTotal(category)}
                limit={category.budget}
                hasChildren={(category.subcategories || []).length > 0}
              />}
            {renderActions('category', allocation, category)}
          </div>
          {sortHierarchyItems(category.subcategories || [], 'subcategory').map((subcategory) => <div className="plan-tree-row plan-tree-subcategory" key={subcategory.id}>
            <span className="plan-tree-name plan-tree-subcategory-name">{subcategory.name}</span>
            {showsSpending
              ? <BudgetSummary budget={subcategory.budget} spent={sumSpent((transaction) => transaction.allocationId === allocation.id && transaction.categoryId === category.id && transaction.subcategoryId === subcategory.id)} />
              : <strong>{formatRupees(subcategory.budget)}</strong>}
            {renderActions('subcategory', allocation, category, subcategory)}
          </div>)}
          {onAddItem && <button className="inline-add" onClick={() => onAddItem({ kind: 'subcategory', mode: 'add', allocationId: allocation.id, categoryId: category.id })}><Plus size={12} /> Add subcategory</button>}
        </div>)}
        {onAddItem && <button className="inline-add category-add" onClick={() => onAddItem({ kind: 'category', mode: 'add', allocationId: allocation.id })}><Plus size={12} /> Add category</button>}
      </div>)}
      <div className="plan-tree-total"><span>Total planned</span>
        {showsSpending ? <BudgetSummary budget={totalPlanned} spent={totalSpent} /> : <strong>{formatRupees(totalPlanned)}</strong>}
      </div>
      {onAddItem && <button className="add-allocation-button settings-add" onClick={() => onAddItem({ kind: 'allocation', mode: 'add' })}><Plus size={14} /> Add a money part</button>}
    </section>
  );
}
