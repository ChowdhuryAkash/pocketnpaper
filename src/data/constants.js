export const FINANCE_STORAGE_KEY = 'pocket-finance-v2';
export const TASK_STORAGE_KEY = 'pocket-tasks';
export const initialFinance = {
  income: 27000,
  incomeOverrides: {},
  cycleStartDay: 28,
  allocations: [
    {
      id: 'expense',
      name: 'Expense',
      budget: 0,
      icon: 'banknote',
      categories: [
        { id: 'fixed', name: 'Fixed Expense', budget: 0, subcategories: [] },
        { id: 'irregular', name: 'Irregular Expense', budget: 0, subcategories: [] },
      ],
    },
    { id: 'saving', name: 'Saving', budget: 0, icon: 'saving' },
    { id: 'emi', name: 'EMI', budget: 0, icon: 'emi' },
    { id: 'reserve', name: 'Reserve', budget: 0, icon: 'reserve' },
  ],
  transactions: [],
};

export const initialTasks = [
  { id: 1, title: 'Pick up groceries', time: '10:30 AM', done: false, tag: 'Personal' },
  { id: 2, title: 'Send the project invoice', time: '12:00 PM', done: false, tag: 'Work' },
  { id: 3, title: 'Take a 20-minute walk', time: '3:30 PM', done: true, tag: 'Wellness' },
];

