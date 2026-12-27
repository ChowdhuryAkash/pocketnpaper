import { FINANCE_STORAGE_KEY, initialFinance } from '../data/constants';

export function getTodayLabel(date) {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date).toUpperCase();
}

export function readStoredValue(key, fallback) {
  const saved = window.localStorage.getItem(key);
  return saved ? JSON.parse(saved) : fallback;
}

export function readUserFinance(userId) {
  const saved = readStoredValue(`${FINANCE_STORAGE_KEY}:${userId}`, initialFinance);
  const allocations = saved.allocations.filter((allocation) => (
    allocation.id !== 'lend' && allocation.name.trim().toLowerCase() !== 'lend'
  ));
  const cycleStartDay = Number.isInteger(saved.cycleStartDay) && saved.cycleStartDay >= 1 && saved.cycleStartDay <= 28
    ? saved.cycleStartDay
    : 28;
  const incomeOverrides = { ...(saved.incomeOverrides || {}) };
  if (!saved.incomeOverrides && Number.isInteger(saved.income) && saved.income > 0 && saved.income !== 27000) {
    incomeOverrides[getCycle(new Date(), cycleStartDay).key] = saved.income;
  }
  return {
    ...saved,
    income: 27000,
    incomeOverrides,
    allocations,
    cycleStartDay,
  };
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getCycle(date = new Date(), cycleStartDay = 28) {
  const startDay = Math.min(28, Math.max(1, Number(cycleStartDay) || 28));
  const startMonth = new Date(date.getFullYear(), date.getMonth(), 1);
  if (date.getDate() < startDay) startMonth.setMonth(startMonth.getMonth() - 1);
  const start = new Date(startMonth.getFullYear(), startMonth.getMonth(), startDay);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, startDay - 1);
  const key = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}`;
  const monthFormat = new Intl.DateTimeFormat('en-IN', { month: 'short' });
  const rangeFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
  const startMonthLabel = monthFormat.format(start);
  const endMonthLabel = monthFormat.format(end);
  return {
    key,
    id: getDateInputValue(start),
    label: startMonthLabel === endMonthLabel ? startMonthLabel : `${startMonthLabel}–${endMonthLabel}`,
    range: `${rangeFormat.format(start)} – ${rangeFormat.format(end)}`,
    startDay,
    startDate: start,
  };
}

export function getDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateInput(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return getDateInputValue(date) === value ? date : null;
}

export function getTransactionDate(transaction) {
  return parseDateInput(transaction.transactionDate) || new Date(transaction.createdAt);
}

export function isAfterToday(date) {
  const today = new Date();
  return date > new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
}

export function formatOrdinal(number) {
  const remainder = number % 100;
  if (remainder >= 11 && remainder <= 13) return `${number}th`;
  if (number % 10 === 1) return `${number}st`;
  if (number % 10 === 2) return `${number}nd`;
  if (number % 10 === 3) return `${number}rd`;
  return `${number}th`;
}

export function describeCycle(startDay) {
  return startDay === 1
    ? '1st of each month – the last day of that month'
    : `${formatOrdinal(startDay)} of each month – ${formatOrdinal(startDay - 1)} of the next month`;
}

export function getRelativeDateLabel(date) {
  const dateValue = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date();
  const todayValue = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const daysFromToday = Math.round((dateValue - todayValue) / 86400000);
  if (daysFromToday === 0) return 'Today';
  if (daysFromToday === -1) return 'Yesterday';
  if (daysFromToday === 1) return 'Tomorrow';
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}

export function formatRupees(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function getBudgetStatus(budget, spent) {
  const plannedAmount = Math.max(0, Number(budget) || 0);
  const spentAmount = Math.max(0, Number(spent) || 0);
  return plannedAmount - spentAmount > 0 ? 'safe' : 'danger';
}

export function findPreferredItem(items, preferredId, preferredName) {
  return items.find((item) => item.id === preferredId || item.name.trim().toLowerCase() === preferredName)
    || items[0];
}


