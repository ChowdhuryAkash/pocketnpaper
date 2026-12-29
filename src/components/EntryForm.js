import { CalendarDays, ChevronRight, X } from 'lucide-react';
import { CycleLabel } from './BudgetComponents';
import useSwipeToDismiss from './useSwipeToDismiss';
import { findPreferredItem, getCycle, parseDateInput, sortHierarchyItems } from '../utils/finance';

export default function EntryForm({
  open, activeTab, onClose, onSubmit, finance, selectedAllocation, setSelectedAllocation,
  selectedCategories, selectedCategory, setSelectedCategory, selectedSubcategory, setSelectedSubcategory,
  selectedTransactionDate, setSelectedTransactionDate, todayDate, transactionDateShortcuts,
}) {
  const swipeHandlers = useSwipeToDismiss(onClose, open);
  const orderedAllocations = sortHierarchyItems(finance.allocations, 'allocation');
  const orderedCategories = sortHierarchyItems(selectedCategories, 'category');
  const activeCategory = orderedCategories.find((item) => item.id === selectedCategory);
  const orderedSubcategories = sortHierarchyItems(activeCategory?.subcategories || [], 'subcategory');
  if (!open) return null;
  return (
      <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <form className="sheet form-sheet" onSubmit={onSubmit} {...swipeHandlers}>
          <div className="sheet-handle" />
          <div className="sheet-title-row"><div><p className="eyebrow">{activeTab === 'money' ? <CycleLabel label={getCycle(parseDateInput(selectedTransactionDate) || new Date(), finance.cycleStartDay).label} /> : 'MAKE IT COUNT'}</p><h2>{activeTab === 'money' ? 'Add a transaction' : 'Add a task'}</h2></div><button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={19} /></button></div>
          <label className="field-label">{activeTab === 'money' ? 'What was this for?' : 'What needs to get done?'}<input name="title" placeholder={activeTab === 'money' ? 'e.g. Electricity bill' : 'e.g. Call the dentist'} required autoFocus /></label>
          <label className="field-label">{activeTab === 'money' ? 'Amount (₹)' : 'Time or priority'}<div className="input-wrap"><input name={activeTab === 'money' ? 'amount' : 'time'} type={activeTab === 'money' ? 'number' : 'text'} placeholder={activeTab === 'money' ? undefined : 'Anytime'} min={activeTab === 'money' ? '1' : undefined} step={activeTab === 'money' ? '1' : undefined} required={activeTab === 'money'} /></div></label>
          {activeTab === 'money' && <div className="field-label transaction-date-field"><span>Transaction date</span><div className="transaction-date-controls">
            <div className="transaction-date-shortcuts">{transactionDateShortcuts.map((shortcut) => <button key={shortcut.label} type="button" className={`date-shortcut ${selectedTransactionDate === shortcut.date ? 'selected' : ''}`} aria-pressed={selectedTransactionDate === shortcut.date} onClick={() => setSelectedTransactionDate(shortcut.date)}>{shortcut.label}</button>)}</div>
            <label className="calendar-date-control"><span><CalendarDays size={14} /> Other date</span><input aria-label="Transaction date" name="transactionDate" type="date" max={todayDate} value={selectedTransactionDate} onChange={(event) => setSelectedTransactionDate(event.target.value)} required /></label>
          </div></div>}
          {activeTab === 'money' && <label className="field-label">Comment <textarea name="comment" rows="2" placeholder="Add a note (optional)" maxLength="280" /></label>}
          {activeTab === 'money' ? (
            <>
              <label className="field-label">Money part<select value={selectedAllocation} onChange={(event) => {
                const next = finance.allocations.find((item) => item.id === event.target.value);
                const category = findPreferredItem(next?.categories || [], 'fixed', 'fixed expense');
                const subcategory = findPreferredItem(category?.subcategories || [], 'smoke', 'smoke');
                setSelectedAllocation(event.target.value);
                setSelectedCategory(category?.id || '');
                setSelectedSubcategory(subcategory?.id || '');
              }} required><option value="">Choose a money part</option>{orderedAllocations.map((allocation) => <option key={allocation.id} value={allocation.id}>{allocation.name}</option>)}</select></label>
              {orderedCategories.length > 0 && <label className="field-label">Expense category<select value={selectedCategory} onChange={(event) => {
                const category = orderedCategories.find((item) => item.id === event.target.value);
                const subcategory = findPreferredItem(category?.subcategories || [], 'smoke', 'smoke');
                setSelectedCategory(event.target.value);
                setSelectedSubcategory(subcategory?.id || '');
              }} required><option value="">Choose a category</option>{orderedCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>}
              {orderedSubcategories.length > 0 && <label className="field-label">Subcategory<select value={selectedSubcategory} onChange={(event) => setSelectedSubcategory(event.target.value)} required><option value="">Choose a subcategory</option>{orderedSubcategories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            </>
          ) : <label className="field-label">List<select name="category" defaultValue="Personal">{['Personal', 'Work', 'Wellness', 'Other'].map((item) => <option key={item}>{item}</option>)}</select></label>}
          <button className="submit-button" type="submit">{activeTab === 'money' ? 'Save transaction' : 'Add to my day'} <ChevronRight size={17} /></button>
        </form>
      </div>
  );
}