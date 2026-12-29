export const FINANCE_STORAGE_KEY = 'pocket-finance-v2';
export const TASK_STORAGE_KEY = 'pocket-tasks';
export const INCOME_PRESET_MIGRATION_VERSION = 1;
export const initialFinance = {
  income: null,
  incomeOverrides: {},
  incomePresetMigrationVersion: INCOME_PRESET_MIGRATION_VERSION,
  cycleStartDay: 28,
  allocations: [],
  transactions: [],
};

export const initialTasks = [
  { id: 1, title: 'Pick up groceries', time: '10:30 AM', done: false, tag: 'Personal' },
  { id: 2, title: 'Send the project invoice', time: '12:00 PM', done: false, tag: 'Work' },
  { id: 3, title: 'Take a 20-minute walk', time: '3:30 PM', done: true, tag: 'Wellness' },
];

