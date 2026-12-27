import { useMemo } from 'react';
import { Banknote, CalendarDays, ChevronDown, ListTodo, Wallet } from 'lucide-react';
import { BudgetSummary } from './BudgetComponents';
import TransactionRow from './TransactionRow';
import { getDateInputValue, getRelativeDateLabel, getTransactionDate } from '../utils/finance';

export function TransactionBrowser({ transactions, allocations = [], view, onViewChange, emptyTitle, cycleStartDay = 28, onEdit, onDelete }) {
  const tree = useMemo(() => {
    const allocationGroups = new Map();
    transactions.forEach((transaction) => {
      const allocationName = transaction.allocationName || 'Other';
      const allocationKey = transaction.allocationId || allocationName;
      const allocationPlan = allocations.find((allocation) => allocation.id === transaction.allocationId);
      if (!allocationGroups.has(allocationKey)) allocationGroups.set(allocationKey, {
        name: allocationName,
        budget: allocationPlan?.budget,
        spent: 0,
        categories: new Map(),
      });
      const allocation = allocationGroups.get(allocationKey);
      allocation.spent += Number(transaction.amount);
      const categories = allocation.categories;
      const categoryName = transaction.categoryName || 'General';
      const categoryKey = transaction.categoryId || categoryName;
      const categoryPlan = allocationPlan?.categories?.find((category) => category.id === transaction.categoryId);
      if (!categories.has(categoryKey)) categories.set(categoryKey, {
        name: categoryName,
        budget: categoryPlan?.budget,
        spent: 0,
        subcategories: new Map(),
      });
      const category = categories.get(categoryKey);
      category.spent += Number(transaction.amount);
      const subcategories = category.subcategories;
      const subcategoryName = transaction.subcategoryName || '';
      const subcategoryKey = transaction.subcategoryId || subcategoryName;
      const subcategoryPlan = categoryPlan?.subcategories?.find((subcategory) => subcategory.id === transaction.subcategoryId);
      if (!subcategories.has(subcategoryKey)) subcategories.set(subcategoryKey, {
        name: subcategoryName,
        budget: subcategoryPlan?.budget,
        spent: 0,
        entries: [],
      });
      const subcategory = subcategories.get(subcategoryKey);
      subcategory.spent += Number(transaction.amount);
      subcategory.entries.push(transaction);
    });

    return Array.from(allocationGroups, ([key, allocation]) => ({
      key,
      name: allocation.name,
      budget: allocation.budget,
      spent: allocation.spent,
      categories: Array.from(allocation.categories, ([categoryKey, category]) => ({
        key: categoryKey,
        name: category.name,
        budget: category.budget,
        spent: category.spent,
        subcategories: Array.from(category.subcategories, ([subcategoryKey, subcategory]) => ({
          key: subcategoryKey,
          ...subcategory,
        })),
      })),
    })).sort((left, right) => {
      const leftOrder = allocations.findIndex((allocation) => allocation.id === left.key);
      const rightOrder = allocations.findIndex((allocation) => allocation.id === right.key);
      const leftIsExpense = left.key === 'expense' || left.name.trim().toLowerCase() === 'expense';
      const rightIsExpense = right.key === 'expense' || right.name.trim().toLowerCase() === 'expense';
      if (leftIsExpense !== rightIsExpense) return leftIsExpense ? -1 : 1;
      return (leftOrder < 0 ? Number.MAX_SAFE_INTEGER : leftOrder) - (rightOrder < 0 ? Number.MAX_SAFE_INTEGER : rightOrder);
    });
  }, [transactions, allocations]);

  const byDate = useMemo(() => {
    const groups = new Map();
    [...transactions].sort((left, right) => {
      const dateOrder = getTransactionDate(right) - getTransactionDate(left);
      if (dateOrder !== 0) return dateOrder;
      const leftOrder = allocations.findIndex((allocation) => allocation.id === left.allocationId);
      const rightOrder = allocations.findIndex((allocation) => allocation.id === right.allocationId);
      const leftIsExpense = left.allocationId === 'expense' || left.allocationName?.trim().toLowerCase() === 'expense';
      const rightIsExpense = right.allocationId === 'expense' || right.allocationName?.trim().toLowerCase() === 'expense';
      if (leftIsExpense !== rightIsExpense) return leftIsExpense ? -1 : 1;
      return (leftOrder < 0 ? Number.MAX_SAFE_INTEGER : leftOrder) - (rightOrder < 0 ? Number.MAX_SAFE_INTEGER : rightOrder);
    }).forEach((transaction) => {
      const date = getTransactionDate(transaction);
      const key = getDateInputValue(date);
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label: getRelativeDateLabel(date),
          entries: [],
        });
      }
      groups.get(key).entries.push(transaction);
    });
    return Array.from(groups.values());
  }, [transactions, allocations]);

  return (
    <div className="transaction-browser">
      <div className="transaction-view-toggle" role="tablist" aria-label="Transaction sorting">
        <button role="tab" aria-selected={view === 'tree'} className={view === 'tree' ? 'selected' : ''} onClick={() => onViewChange('tree')}><ListTodo size={13} /> By hierarchy</button>
        <button role="tab" aria-selected={view === 'date'} className={view === 'date' ? 'selected' : ''} onClick={() => onViewChange('date')}><CalendarDays size={13} /> By date</button>
      </div>
      {transactions.length === 0 ? (
        <div className="transaction-empty"><span className="empty-icon"><Banknote size={17} /></span><strong>{emptyTitle}</strong><p>Add your first entry to start tracking.</p></div>
      ) : view === 'tree' ? (
        <div className="transaction-tree">
          {tree.map((allocation) => <details className="transaction-tree-part" key={allocation.key}>
            <summary className="transaction-tree-allocation-summary">
              <span className="tree-node-icon"><Wallet size={14} /></span>
              <span className="transaction-tree-title">{allocation.name}</span>
              <BudgetSummary budget={allocation.budget} spent={allocation.spent} />
              <ChevronDown size={14} className="hierarchy-chevron" />
            </summary>
            <div className="transaction-tree-children">
              {allocation.categories.map((category) => <details className="transaction-tree-category" key={category.key}>
                <summary className="transaction-tree-category-summary">
                  <span className="transaction-tree-category-name">{category.name}</span>
                  <BudgetSummary budget={category.budget} spent={category.spent} />
                  <ChevronDown size={13} className="hierarchy-chevron" />
                </summary>
                <div className="transaction-tree-children">
                  {category.subcategories.map((subcategory) => {
                    const transactionRows = [...subcategory.entries]
                      .sort((left, right) => getTransactionDate(right) - getTransactionDate(left))
                      .map((transaction) => <TransactionRow key={transaction.id} transaction={transaction} cycleStartDay={cycleStartDay} mode="tree" onEdit={onEdit} onDelete={onDelete} />);
                    if (!subcategory.name) {
                      return <div className="transaction-tree-direct-entries" key={subcategory.key}>{transactionRows}</div>;
                    }
                    return (
                      <details className="transaction-tree-subcategory" key={subcategory.key}>
                        <summary className="transaction-tree-subcategory-summary">
                          <span className="transaction-tree-subcategory-name">{subcategory.name}</span>
                          <BudgetSummary budget={subcategory.budget} spent={subcategory.spent} />
                          <ChevronDown size={12} className="hierarchy-chevron" />
                        </summary>
                        <div className="transaction-tree-entries">{transactionRows}</div>
                      </details>
                    );
                  })}
                </div>
              </details>)}
            </div>
          </details>)}
        </div>
      ) : (
        <div className="transaction-date-list">
          {byDate.map((group) => <section className="transaction-date-group" key={group.key}>
            <h3><CalendarDays size={14} /> {group.label}</h3>
            {group.entries.map((transaction) => <TransactionRow key={transaction.id} transaction={transaction} transactions={transactions} allocations={allocations} cycleStartDay={cycleStartDay} mode="date" onEdit={onEdit} onDelete={onDelete} />)}
          </section>)}
        </div>
      )}
    </div>
  );
}
