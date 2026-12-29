export function getEditorName(finance, editor) {
  if (editor.kind === 'allocation') return finance.allocations.find((item) => item.id === editor.allocationId)?.name || '';
  const allocation = finance.allocations.find((item) => item.id === editor.allocationId);
  const category = allocation?.categories?.find((item) => item.id === editor.categoryId);
  if (editor.kind === 'category') return editor.mode === 'edit' ? category?.name || '' : '';
  return editor.mode === 'edit' ? category?.subcategories?.find((item) => item.id === editor.subcategoryId)?.name || '' : '';
}

export function getEditorBudget(finance, editor) {
  if (editor.kind === 'defaultIncome') return finance.income;
  if (editor.kind === 'cycleIncome') return finance.incomeOverrides?.[editor.cycleKey] ?? finance.income;
  if (editor.kind === 'cycle') return finance.cycleStartDay || 28;
  if (editor.kind === 'allocation') return editor.mode === 'edit' ? finance.allocations.find((item) => item.id === editor.allocationId)?.budget ?? '' : '';
  const category = finance.allocations.find((item) => item.id === editor.allocationId)?.categories?.find((item) => item.id === editor.categoryId);
  if (editor.kind === 'category') return editor.mode === 'edit' ? category?.budget ?? '' : '';
  return editor.mode === 'edit' ? category?.subcategories?.find((item) => item.id === editor.subcategoryId)?.budget ?? '' : '';
}

