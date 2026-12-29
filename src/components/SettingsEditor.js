import { Check, X } from 'lucide-react';
import { getEditorBudget, getEditorName } from './FinanceComponents';
import useSwipeToDismiss from './useSwipeToDismiss';

export default function SettingsEditor({ editor, finance, onClose, onSubmit }) {
  const swipeHandlers = useSwipeToDismiss(onClose, Boolean(editor));
  if (!editor) return null;
  const budget = getEditorBudget(finance, editor);
  return (
      <div className="overlay editor-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <form className="sheet editor-sheet" onSubmit={onSubmit} {...swipeHandlers}>
          <div className="sheet-handle" />
          <div className="sheet-title-row"><div><p className="eyebrow">PERSONALIZE YOUR PLAN</p><h2>{editor.kind === 'cycle' ? 'Edit money cycle' : editor.kind === 'cycleIncome' ? `Income · ${editor.cycleLabel}` : editor.kind === 'defaultIncome' ? 'Monthly income' : `${editor.mode === 'add' ? 'Add' : 'Edit'} ${editor.kind === 'allocation' ? 'money part' : editor.kind}`}</h2></div><button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={19} /></button></div>
          {editor.kind !== 'cycle' && editor.kind !== 'cycleIncome' && editor.kind !== 'defaultIncome' && <label className="field-label">Name<input name="name" defaultValue={getEditorName(finance, editor)} placeholder={editor.kind === 'allocation' ? 'e.g. Investment' : editor.kind === 'category' ? 'e.g. Fixed Expense' : 'e.g. Electricity'} required autoFocus /></label>}
          <label className="field-label">{editor.kind === 'cycleIncome' ? 'Income for this cycle (₹)' : editor.kind === 'defaultIncome' ? 'Monthly income (₹)' : editor.kind === 'cycle' ? 'Cycle starts on day' : 'Estimated budget (₹)'}<div className="input-wrap"><input name="budget" type="number" min={editor.kind === 'cycle' ? '1' : '0'} max={editor.kind === 'cycle' ? '28' : undefined} step="1" defaultValue={budget === 0 && editor.kind !== 'defaultIncome' && editor.kind !== 'cycleIncome' ? '' : budget ?? ''} required autoFocus={editor.kind === 'cycleIncome' || editor.kind === 'defaultIncome' || editor.kind === 'cycle'} /></div></label>
          <button className="submit-button" type="submit">Save changes <Check size={16} /></button>
        </form>
      </div>
  );
}