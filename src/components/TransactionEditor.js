import { useState } from 'react';
import { Check, X } from 'lucide-react';
import useSwipeToDismiss from './useSwipeToDismiss';
import { getDateInputValue, getTransactionDate, isAfterToday, parseDateInput, sortHierarchyItems } from '../utils/finance';

export default function TransactionEditor({ transaction, allocations, onClose, onSave }) {
  const swipeHandlers = useSwipeToDismiss(onClose, Boolean(transaction));
  const [allocationId, setAllocationId] = useState(allocations.some((allocation) => allocation.id === transaction.allocationId)
    ? transaction.allocationId
    : sortHierarchyItems(allocations, 'allocation')[0]?.id || '');
  const initialAllocation = allocations.find((allocation) => allocation.id === allocationId);
  const initialCategories = sortHierarchyItems(initialAllocation?.categories || [], 'category');
  const initialCategoryId = initialCategories.find((category) => category.id === transaction.categoryId)?.id
    || initialCategories[0]?.id
    || '';
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const initialCategory = initialAllocation?.categories?.find((category) => category.id === initialCategoryId);
  const [subcategoryId, setSubcategoryId] = useState(initialCategory?.subcategories?.some((subcategory) => subcategory.id === transaction.subcategoryId)
    ? transaction.subcategoryId
    : '');
  const [transactionDate, setTransactionDate] = useState(transaction.transactionDate || getDateInputValue(getTransactionDate(transaction)));
  const allocation = allocations.find((item) => item.id === allocationId);
  const orderedAllocations = sortHierarchyItems(allocations, 'allocation');
  const categories = sortHierarchyItems(allocation?.categories || [], 'category');
  const category = categories.find((item) => item.id === categoryId);
  const subcategories = sortHierarchyItems(category?.subcategories || [], 'subcategory');
  const todayDate = getDateInputValue();

  function submitEdit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') || '').trim();
    const amount = Number(form.get('amount'));
    const date = parseDateInput(transactionDate);
    if (!title || !Number.isInteger(amount) || amount <= 0 || !date || isAfterToday(date) || !allocation) return;

    onSave({
      title,
      amount,
      transactionDate,
      type: 'expense',
      allocationId: allocation.id,
      allocationName: allocation.name,
      categoryId: category?.id || '',
      categoryName: category?.name || '',
      subcategoryId: subcategories.find((item) => item.id === subcategoryId)?.id || '',
      subcategoryName: subcategories.find((item) => item.id === subcategoryId)?.name || '',
      comment: String(form.get('comment') || '').trim(),
    });
  }

  return (
    <div className="overlay editor-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form className="sheet editor-sheet transaction-editor-sheet" onSubmit={submitEdit} {...swipeHandlers}>
        <div className="sheet-handle" />
        <div className="sheet-title-row"><div><p className="eyebrow">UPDATE YOUR RECORD</p><h2>Edit transaction</h2></div><button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={19} /></button></div>
        <label className="field-label">What was this for?<input name="title" defaultValue={transaction.title} required autoFocus /></label>
        <label className="field-label">Amount (₹)<input name="amount" type="number" min="1" step="1" defaultValue={transaction.amount} required /></label>
        <label className="field-label">Transaction date<input aria-label="Transaction date" type="date" max={todayDate} value={transactionDate} onChange={(event) => setTransactionDate(event.target.value)} required /></label>
        <label className="field-label">Money part<select value={allocationId} onChange={(event) => {
          const next = allocations.find((item) => item.id === event.target.value);
          setAllocationId(event.target.value);
          setCategoryId(sortHierarchyItems(next?.categories || [], 'category')[0]?.id || '');
          setSubcategoryId('');
        }} required>{orderedAllocations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {categories.length > 0 && <label className="field-label">Expense category<select value={categoryId} onChange={(event) => {
          setCategoryId(event.target.value);
          setSubcategoryId('');
        }} required>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        {subcategories.length > 0 && <label className="field-label">Subcategory<select value={subcategoryId} onChange={(event) => setSubcategoryId(event.target.value)} required><option value="">Choose a subcategory</option>{subcategories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        <label className="field-label">Comment <textarea name="comment" rows="2" defaultValue={transaction.comment || ''} maxLength="280" /></label>
        <button className="submit-button" type="submit">Save transaction changes <Check size={16} /></button>
      </form>
    </div>
  );
}
