import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';
import {
  assertRestorableBackup,
  clearAnnouncement,
  collectAppStorage,
  fetchActiveAnnouncement,
  mergeBackupStorage,
  publishAnnouncement,
} from './utils/remoteBackup';

jest.mock('./utils/remoteBackup', () => {
  const actual = jest.requireActual('./utils/remoteBackup');
  return {
    ...actual,
    clearAnnouncement: jest.fn(),
    fetchActiveAnnouncement: jest.fn(),
    publishAnnouncement: jest.fn(),
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  fetchActiveAnnouncement.mockImplementation(() => new Promise(() => {}));
  window.localStorage.clear();
  window.localStorage.setItem('pocket-local-users-v1', JSON.stringify([{ id: 'test-user', name: 'Alex Morgan' }]));
  window.localStorage.setItem('pocket-active-user-v1', 'test-user');
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify({
    income: 64000,
    cycleStartDay: 28,
    allocations: [
      { id: 'expense', name: 'Expense', budget: 18000, icon: 'banknote', categories: [
        { id: 'fixed', name: 'Fixed Expense', budget: 0, subcategories: [] },
        { id: 'irregular', name: 'Irregular Expense', budget: 0, subcategories: [] },
      ] },
      { id: 'saving', name: 'Saving', budget: 7000, icon: 'saving' },
      { id: 'emi', name: 'EMI', budget: 0, icon: 'emi' },
      { id: 'reserve', name: 'Reserve', budget: 2000, icon: 'reserve' },
    ],
    transactions: [],
  }));
});

test('merges remote-only records and keeps local content for matching record IDs', () => {
  const remote = {
    'pocket-local-users-v1': [{ id: 'remote-user', name: 'Remote' }],
    'pocket-finance-v2:remote-user': {
      allocations: [{ id: 'expense', name: 'Expense', categories: [] }],
      transactions: [
        { id: 'same', title: 'Remote title', amount: 10 },
        { id: 'remote-only', title: 'Remote record', amount: 20 },
      ],
    },
  };
  const local = {
    'pocket-local-users-v1': [{ id: 'local-user', name: 'Local' }],
    'pocket-finance-v2:remote-user': {
      allocations: [{ id: 'expense', name: 'Expense updated locally', categories: [] }],
      transactions: [{ id: 'same', title: 'Local title', amount: 15 }, { id: 'local-only', title: 'Local record', amount: 30 }],
    },
    'unrelated-key': { shouldNotSync: true },
  };

  const merged = mergeBackupStorage(local, remote);

  expect(merged['pocket-local-users-v1']).toEqual([
    { id: 'remote-user', name: 'Remote' },
    { id: 'local-user', name: 'Local' },
  ]);
  expect(merged['pocket-finance-v2:remote-user']).toMatchObject({
    allocations: [{ id: 'expense', name: 'Expense updated locally' }],
    transactions: [
      { id: 'same', title: 'Local title', amount: 15 },
      { id: 'remote-only', title: 'Remote record', amount: 20 },
      { id: 'local-only', title: 'Local record', amount: 30 },
    ],
  });
  expect(merged).not.toHaveProperty('unrelated-key');
});

test('deleted money parts stay deleted when a remote copy still exists', () => {
  const merged = mergeBackupStorage({
    'pocket-finance-v2:test-user': {
      allocations: [],
      deletedAllocationIds: ['emi', 'reserve'],
    },
  }, {
    'pocket-finance-v2:test-user': {
      allocations: [
        { id: 'emi', name: 'EMI' },
        { id: 'reserve', name: 'Reserve' },
        { id: 'expense', name: 'Expense' },
      ],
    },
  });

  expect(merged['pocket-finance-v2:test-user'].allocations).toEqual([
    { id: 'expense', name: 'Expense' },
  ]);
  expect(merged['pocket-finance-v2:test-user'].deletedAllocationIds).toEqual(['emi', 'reserve']);
});

test('deleted transactions stay deleted when a remote copy still exists', () => {
  const merged = mergeBackupStorage({
    'pocket-finance-v2:test-user': {
      transactions: [],
      deletedTransactionIds: ['deleted-transaction'],
    },
  }, {
    'pocket-finance-v2:test-user': {
      transactions: [
        { id: 'deleted-transaction', title: 'Old bill', amount: 25 },
        { id: 'kept-transaction', title: 'Current bill', amount: 50 },
      ],
    },
  });

  expect(merged['pocket-finance-v2:test-user'].transactions).toEqual([
    { id: 'kept-transaction', title: 'Current bill', amount: 50 },
  ]);
  expect(merged['pocket-finance-v2:test-user'].deletedTransactionIds).toEqual(['deleted-transaction']);
});

test('identifies malformed local backup data without including its contents', () => {
  window.localStorage.setItem('pocket-finance-v2:test-user', '{"income": 10} trailing');

  expect(() => collectAppStorage(window.localStorage))
    .toThrow('Local app data for "pocket-finance-v2:test-user" is not valid JSON');
});

test('preserves the active profile ID as plain text in backup storage', () => {
  const storage = collectAppStorage(window.localStorage);

  expect(storage['pocket-active-user-v1']).toBe('test-user');
  expect(storage['pocket-local-users-v1']).toContainEqual({ id: 'test-user', name: 'Alex Morgan' });
});

test('requires a valid saved profile before restoring a backup', () => {
  expect(() => assertRestorableBackup({})).toThrow(/No saved profile was found/);
  expect(() => assertRestorableBackup({
    'pocket-active-user-v1': 'missing-user',
    'pocket-local-users-v1': [{ id: 'other-user', name: 'Alex' }],
  })).toThrow(/No saved profile was found/);
  expect(() => assertRestorableBackup({
    'pocket-active-user-v1': 'saved-user',
    'pocket-local-users-v1': [{ id: 'saved-user', name: 'Alex' }],
  })).not.toThrow();
});

test('shows each new app-wide announcement until dismissed', async () => {
  const firstAnnouncement = { id: 'notice-1', message: 'A service update is coming.' };
  const nextAnnouncement = { id: 'notice-2', message: 'A new announcement.' };
  fetchActiveAnnouncement
    .mockResolvedValueOnce({ announcement: firstAnnouncement, adminProfileId: 'test-user' })
    .mockResolvedValueOnce({ announcement: nextAnnouncement, adminProfileId: 'test-user' });
  render(<App />);
  await act(async () => { await Promise.resolve(); });

  expect(await screen.findByRole('dialog', { name: /a message for you/i })).toHaveTextContent(firstAnnouncement.message);
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(window.localStorage.getItem('pocket-dismissed-announcement-v1')).toBe(firstAnnouncement.id);
  expect(screen.queryByRole('dialog', { name: /a message for you/i })).not.toBeInTheDocument();

  await act(async () => {
    fireEvent.focus(window);
    await Promise.resolve();
  });
  expect(await screen.findByRole('dialog', { name: /a message for you/i })).toHaveTextContent(nextAnnouncement.message);
});

test('publishes an app-wide message from the settings admin control', async () => {
  const announcement = { id: 'notice-3', message: 'Maintenance tonight.' };
  fetchActiveAnnouncement.mockResolvedValueOnce({ announcement: null, adminProfileId: 'test-user' });
  publishAnnouncement.mockResolvedValue(announcement);
  render(<App />);
  await act(async () => { await Promise.resolve(); });

  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(screen.getByRole('button', { name: /admin.*app-wide announcement/i }));
  fireEvent.change(screen.getByLabelText('Admin token'), { target: { value: 'server-side-secret' } });
  fireEvent.change(screen.getByLabelText(/message for all users/i), { target: { value: announcement.message } });
  fireEvent.click(screen.getByRole('button', { name: /send to all users/i }));

  expect(await screen.findByText(/announcement published/i)).toBeInTheDocument();
  expect(publishAnnouncement).toHaveBeenCalledWith('test-user', 'server-side-secret', announcement.message);
  expect(window.localStorage.getItem('server-side-secret')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /close announcement admin/i }));
  expect(await screen.findByRole('dialog', { name: /a message for you/i })).toHaveTextContent(announcement.message);
});

test('hides the announcement admin control when another profile is active', async () => {
  fetchActiveAnnouncement.mockResolvedValueOnce({
    announcement: { id: 'public-notice', message: 'Public notice.' },
    adminProfileId: 'other-profile',
  });
  render(<App />);
  await act(async () => { await Promise.resolve(); });
  expect(await screen.findByRole('dialog', { name: /a message for you/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));

  expect(screen.queryByRole('button', { name: /admin.*app-wide announcement/i })).not.toBeInTheDocument();
});

test('shows the last verified backup time for the active profile', () => {
  const lastBackupAt = '2026-12-29T10:00:00.000Z';
  window.localStorage.setItem(`pocket-remote-backup-last-sync-v1:test-user`, lastBackupAt);

  const { container } = render(<App />);

  expect(container.querySelector('.backup-last-sync time')).toHaveAttribute('dateTime', lastBackupAt);
});

test('reminds when the last successful backup is over 24 hours old', () => {
  window.localStorage.setItem(
    'pocket-remote-backup-last-sync-v1:test-user',
    new Date(Date.now() - (25 * 60 * 60 * 1000)).toISOString(),
  );
  render(<App />);

  expect(screen.getByRole('dialog', { name: /time to back up/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /set up backup/i }));

  expect(screen.queryByRole('dialog', { name: /time to back up/i })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
});

test('stores only the per-user Drive backup link in Settings', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: 'Sync backup' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  const fileInput = screen.getByLabelText(/google drive backup file link/i);
  fireEvent.change(fileInput, { target: { value: 'https://drive.google.com/file/d/test-file-id/view?usp=sharing' } });
  expect(window.localStorage.getItem('pocket-remote-backup-file-url-v1'))
    .toBe('https://drive.google.com/file/d/test-file-id/view?usp=sharing');
  expect(screen.queryByLabelText(/apps script web app url/i)).not.toBeInTheDocument();
});

function chooseTransactionDropdowns() {
  const moneyPart = screen.queryByLabelText('Money part');
  if (!moneyPart) return;
  fireEvent.change(moneyPart, { target: { value: 'expense' } });
  const category = screen.queryByLabelText('Expense category');
  if (category) fireEvent.change(category, { target: { value: 'fixed' } });
  const subcategory = screen.queryByLabelText('Subcategory');
  if (subcategory) {
    const option = Array.from(subcategory.options).find((item) => item.value);
    if (option) fireEvent.change(subcategory, { target: { value: option.value } });
  }
}

function expandTransactionHierarchy() {
  Array.from(document.querySelectorAll('.transaction-tree details')).forEach((disclosure) => {
    if (!disclosure.open) fireEvent.click(disclosure.querySelector('summary'));
  });
}

test('opens the Money page with the saved income and 28-to-27 cycle plan', () => {
  render(<App />);

  expect(screen.getByRole('region', { name: /money/i })).toBeInTheDocument();
  const brandLink = screen.getByRole('link', { name: /pocket n paper home/i });
  expect(brandLink.querySelector('.brand-mark img')).toHaveAttribute('src', '/pnp.png');
  expect(screen.getAllByText('₹64,000').length).toBeGreaterThan(0);
  expect(screen.getByText(/28th – 27th/i)).toBeInTheDocument();
  expect(screen.queryByText('Lend')).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /actual expenses/i })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByRole('tab', { name: /budget plan/i }));
  expect(screen.getByText('Fixed Expense')).toBeInTheDocument();
  expect(screen.getByText('Irregular Expense')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /transaction history/i })).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: /main navigation/i })).toBeInTheDocument();
});

test('emphasizes month names in cycle labels across the dashboard', () => {
  const { container } = render(<App />);

  expect(container.querySelectorAll('.cycle-card .cycle-label-month')).toHaveLength(2);
  expect(container.querySelectorAll('.cycle-switcher .cycle-label-month').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('tab', { name: /budget plan/i }));
  expect(container.querySelector('.monthly-plan-heading .cycle-label-month')).toBeInTheDocument();
  expect(container.querySelectorAll('.plan-tree-main-row')).toHaveLength(4);
});

test('shows the profile photo button between Money and To-do and opens the celebration', () => {
  render(<App />);

  const navigation = within(screen.getByRole('navigation', { name: /main navigation/i }));
  const buttons = navigation.getAllByRole('button');
  expect(buttons.map((button) => button.getAttribute('aria-label') || button.textContent.trim())).toEqual([
    'Money',
    'Open Pocket n Paper celebration',
    'To-do',
  ]);
  expect(buttons[1].querySelector('img')).toHaveAttribute('src', '/my_pro_photo.png');
  expect(navigation.getByText('Self purpose made 😁')).toBeInTheDocument();
  fireEvent.click(buttons[1]);

  const celebration = screen.getByRole('dialog');
  expect(within(celebration).getByRole('heading', { name: /made for my use.*but let’s use everyone/i })).toBeInTheDocument();
  expect(within(celebration).getByText(/sharing is caring/i)).toBeInTheDocument();
  expect(celebration.querySelector('.celebration-portrait img')).toHaveAttribute('src', '/my_pro_photo.png');
  expect(celebration.querySelector('.celebration-logo-badge img')).toHaveAttribute('src', '/pnp.png');
  expect(window.history.state).toMatchObject({ pocketCelebration: true });
  window.history.replaceState(null, '', window.location.href);
  fireEvent.popState(window, { state: null });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('asks only for a name on first use and leaves income unset', () => {
  window.localStorage.clear();
  render(<App />);

  expect(document.querySelector('.profile-art-paper img')).toHaveAttribute('src', '/pnp.png');
  expect(screen.getByText(/no sign-up—just enter your name/i)).toBeInTheDocument();
  expect(screen.getByText(/by default, your data stays on this device/i)).toBeInTheDocument();
  expect(screen.getByText(/optional drive backup is also available/i)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Jamie Patel' } });
  expect(screen.queryByLabelText(/monthly income/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /start my money planning/i }));

  expect(screen.getByRole('heading', { name: /good (morning|afternoon|evening), jamie/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  expect(screen.getByAltText(/illustrative money flow/i)).toHaveAttribute('src', '/money-flow-example.svg');
  expect(JSON.parse(window.localStorage.getItem('pocket-local-users-v1'))[0].name).toBe('Jamie Patel');
  expect(window.localStorage.getItem('pocket-active-user-v1')).toBeTruthy();
  const activeId = window.localStorage.getItem('pocket-active-user-v1');
  const finance = JSON.parse(window.localStorage.getItem(`pocket-finance-v2:${activeId}`));
  expect(finance.income).toBeNull();
  expect(finance.incomeOverrides).toEqual({});
  expect(screen.getByText('Set income in Settings to track your balance.')).toBeInTheDocument();
  expect(finance.allocations).toEqual([]);
});

test('lets a new profile set its monthly income from an empty field', () => {
  window.localStorage.clear();
  render(<App />);
  fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Jamie Patel' } });
  fireEvent.click(screen.getByRole('button', { name: /start my money planning/i }));

  const settings = screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet');
  fireEvent.click(within(settings).getByRole('button', { name: /edit monthly income/i }));
  const incomeInput = screen.getByLabelText(/monthly income \(₹\)/i);
  expect(incomeInput).toHaveValue(null);
  fireEvent.change(incomeInput, { target: { value: '47000' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  const profileId = window.localStorage.getItem('pocket-active-user-v1');
  expect(JSON.parse(window.localStorage.getItem(`pocket-finance-v2:${profileId}`)).income).toBe(47000);
  expect(screen.getAllByText('₹47,000').length).toBeGreaterThan(0);
});

test('lets a returning user start restore without creating a new profile', () => {
  window.localStorage.clear();
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: /already used it\? restore my backup/i }));

  expect(screen.getByRole('heading', { name: /restore your backup/i })).toBeInTheDocument();
  expect(document.querySelector('.app-screen')).toHaveAttribute('inert');
  expect(screen.getByLabelText(/google drive backup file link/i)).toBeInTheDocument();
  expect(screen.queryByLabelText(/your name/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /sync and restore/i })).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('pocket-local-users-v1'))).toEqual([]);
  expect(window.localStorage.getItem('pocket-active-user-v1')).toBeNull();
});

test('keeps new profiles separate and can switch back to another local user', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(within(screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet')).getByRole('button', { name: /local profile/i }));
  fireEvent.click(screen.getByRole('button', { name: /add another local profile/i }));
  fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Sam Lee' } });
  fireEvent.click(screen.getByRole('button', { name: /create local profile/i }));

  expect(screen.getByRole('heading', { name: /good (morning|afternoon|evening), sam/i })).toBeInTheDocument();
  const settings = screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet');
  fireEvent.click(within(settings).getByRole('button', { name: /add a money part/i }));
  fireEvent.change(screen.getByPlaceholderText(/e.g. investment/i), { target: { value: 'Expense' } });
  fireEvent.change(screen.getByLabelText(/estimated budget \(₹\)/i), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
  fireEvent.click(within(settings).getByRole('button', { name: 'Close' }));

  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  const moneyPartSelect = screen.getByLabelText('Money part');
  fireEvent.change(moneyPartSelect, { target: { value: moneyPartSelect.options[1].value } });
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Bus pass' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '250' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  const samId = window.localStorage.getItem('pocket-active-user-v1');
  expect(JSON.parse(window.localStorage.getItem(`pocket-finance-v2:${samId}`))).toMatchObject({
    income: null,
    incomeOverrides: {},
    transactions: expect.any(Array),
  });
  expect(JSON.parse(window.localStorage.getItem(`pocket-finance-v2:${samId}`)).transactions).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(within(screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet')).getByRole('button', { name: /local profile/i }));
  fireEvent.click(screen.getByRole('button', { name: /alex morgan/i }));
  expect(screen.getByRole('heading', { name: /good (morning|afternoon|evening), alex/i })).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).transactions).toHaveLength(0);
});

test('records an expense against its category in the active cycle', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Power bill' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '850' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  expandTransactionHierarchy();

  expect(screen.getByText('Power bill')).toBeInTheDocument();
  expect(screen.getByText(/Fixed Expense/)).toBeInTheDocument();
  expect(screen.getAllByText('Spent ₹850')).toHaveLength(2);
  const stored = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(stored.transactions[0]).toMatchObject({
    title: 'Power bill',
    amount: 850,
    allocationName: 'Expense',
    categoryName: 'Fixed Expense',
  });
  expect(stored.transactions[0].cycleKey).toMatch(/^\d{4}-\d{2}$/);
  fireEvent.click(screen.getByRole('tab', { name: /budget plan/i }));
  expect(screen.queryByText('Power bill')).not.toBeInTheDocument();
  expect(screen.getByText('Fixed Expense')).toBeInTheDocument();
});

test('defaults transaction dropdowns to Expense, Fixed Expense, and Smoke while requiring values', () => {
  const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  finance.allocations[0].categories[0].subcategories = [{ id: 'smoke', name: 'Smoke', budget: 300 }];
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Groceries' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '500' } });

  const moneyPart = screen.getByLabelText('Money part');
  expect(moneyPart).toBeRequired();
  expect(moneyPart).toHaveValue('expense');
  expect(screen.queryByLabelText('Transaction type')).not.toBeInTheDocument();
  const category = screen.getByLabelText('Expense category');
  expect(category).toBeRequired();
  expect(category).toHaveValue('fixed');
  const subcategory = screen.getByLabelText('Subcategory');
  expect(subcategory).toBeRequired();
  expect(subcategory).toHaveValue('smoke');

  fireEvent.change(moneyPart, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  expect(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).transactions).toHaveLength(0);

  fireEvent.change(screen.getByLabelText('Money part'), { target: { value: 'expense' } });
  fireEvent.change(screen.getByLabelText('Expense category'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  expect(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).transactions).toHaveLength(0);

  fireEvent.change(screen.getByLabelText('Expense category'), { target: { value: 'fixed' } });
  fireEvent.change(screen.getByLabelText('Subcategory'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  expect(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).transactions).toHaveLength(0);

  fireEvent.change(screen.getByLabelText('Subcategory'), { target: { value: 'smoke' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  expect(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).transactions[0]).toMatchObject({
    categoryName: 'Fixed Expense',
    subcategoryName: 'Smoke',
  });
});

test('removes income from transaction entry and keeps legacy income history out of spending totals', () => {
  jest.useFakeTimers('modern');
  let unmount = () => {};
  try {
    jest.setSystemTime(new Date(2027, 0, 25, 12));
    const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
    finance.transactions = [
      { id: 'jan-salary', title: 'January salary', amount: 58000, type: 'income', allocationId: 'income', allocationName: 'Income', categoryId: 'salary', categoryName: 'Salary', transactionDate: '2027-01-08', createdAt: new Date(2027, 0, 8).toISOString() },
      { id: 'jan-expense', title: 'January groceries', amount: 100, allocationId: 'expense', allocationName: 'Expense', categoryId: 'fixed', categoryName: 'Fixed Expense', transactionDate: '2027-01-24', createdAt: new Date(2027, 0, 24).toISOString() },
    ];
    window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));
    const app = render(<App />);
    unmount = app.unmount;

    expect(screen.getByText('28th – 27th')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
    expect(screen.queryByLabelText('Transaction type')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Money part')).toHaveValue('expense');
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(screen.getByText('Cycle income').parentElement).toHaveTextContent('₹64,000');
    expect(screen.getByText('Spent this cycle').parentElement).toHaveTextContent('₹100');

    fireEvent.click(screen.getByRole('button', { name: /transaction history/i }));
    expandTransactionHierarchy();
    const history = screen.getByRole('heading', { name: /transaction history/i }).closest('.info-sheet');
    expect(within(history).getByText('January salary')).toBeInTheDocument();
    expect(within(history).queryByRole('button', { name: /edit january salary/i })).not.toBeInTheDocument();
  } finally {
    unmount();
    jest.useRealTimers();
  }
});

test('shows planned, spent, and remaining or over amounts across the budget hierarchy', () => {
  const today = new Date();
  const transactionDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  finance.allocations[0].categories[0].budget = 500;
  finance.allocations[0].categories[0].subcategories = [{ id: 'food', name: 'Food', budget: 300 }];
  finance.transactions = [{
    id: 'food-transaction',
    title: 'Groceries',
    amount: 850,
    allocationId: 'expense',
    allocationName: 'Expense',
    categoryId: 'fixed',
    categoryName: 'Fixed Expense',
    subcategoryId: 'food',
    subcategoryName: 'Food',
    transactionDate,
    createdAt: new Date().toISOString(),
  }];
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));
  const { container } = render(<App />);
  expandTransactionHierarchy();

  expect(screen.getByText('Groceries')).toBeInTheDocument();
  expect(screen.getByText('Plan ₹18,000')).toBeInTheDocument();
  expect(screen.getByText('Left ₹17,150')).toBeInTheDocument();
  expect(screen.getByText('Plan ₹500')).toBeInTheDocument();
  expect(screen.getByText('Over-expensed ₹350')).toBeInTheDocument();
  expect(screen.getByText('Plan ₹300')).toBeInTheDocument();
  expect(screen.getByText('Over-expensed ₹550')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('tab', { name: /by date/i }));
  const dateBudget = container.querySelector('.transaction-budget-context');
  expect(dateBudget).toHaveTextContent('Fixed Expense · Plan ₹500 · Spent ₹850 · Over-expensed ₹350');
  expect(dateBudget.querySelector('span')).toHaveClass('budget-status-danger');
  fireEvent.click(screen.getByRole('tab', { name: /budget plan/i }));
  expect(screen.getAllByText('Spent ₹850')).toHaveLength(4);
  expect(screen.getByText('Over-expensed ₹350')).toBeInTheDocument();
  expect(screen.getByText('Over-expensed ₹550')).toBeInTheDocument();
  expect(screen.queryByText('Groceries')).not.toBeInTheDocument();
});

test('collapses actual expenses by hierarchy and opens each level on demand', () => {
  const today = new Date();
  const transactionDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  finance.allocations[0].categories[0].subcategories = [{ id: 'grooming', name: 'Grooming', budget: 1200 }];
  finance.transactions = [{
    id: 'grooming-transaction',
    title: 'Haircut',
    amount: 300,
    allocationId: 'expense',
    allocationName: 'Expense',
    categoryId: 'fixed',
    categoryName: 'Fixed Expense',
    subcategoryId: 'grooming',
    subcategoryName: 'Grooming',
    transactionDate,
    createdAt: new Date().toISOString(),
  }];
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));
  const { container } = render(<App />);
  const expense = container.querySelector('.transaction-tree-part');
  const fixedExpense = expense.querySelector('.transaction-tree-category');
  const grooming = fixedExpense.querySelector('.transaction-tree-subcategory');
  const transaction = grooming.querySelector('.transaction-entry');

  expect(expense.open).toBe(false);
  expect(fixedExpense.open).toBe(false);
  expect(grooming.open).toBe(false);
  expect(transaction).not.toBeVisible();
  expect(grooming.querySelector('summary')).toHaveTextContent('Grooming');
  expect(grooming.querySelector('summary')).toHaveTextContent('Plan ₹1,200');

  fireEvent.click(expense.querySelector('summary'));
  expect(expense.open).toBe(true);
  expect(fixedExpense.open).toBe(false);
  fireEvent.click(fixedExpense.querySelector('summary'));
  expect(fixedExpense.open).toBe(true);
  expect(grooming.open).toBe(false);
  fireEvent.click(grooming.querySelector('summary'));
  expect(grooming.open).toBe(true);
  expect(transaction).toBeVisible();
});

test('rolls subcategory budgets into parent totals and labels unallocated or over amounts in Settings', () => {
  const scenarios = [
    { fixedLimit: 6000, irregularLimit: 4000, categoryNote: 'Unallocated ₹3,500', parentNote: 'Unallocated ₹11,500' },
    { fixedLimit: 2000, irregularLimit: 4000, categoryNote: 'Over allocated · short by ₹500', parentNote: 'Unallocated ₹11,500' },
    { fixedLimit: 0, irregularLimit: 17000, categoryNote: 'Over allocated · short by ₹2,500', parentNote: 'Over allocated · short by ₹1,500' },
    { fixedLimit: 2500, irregularLimit: 15500, categoryNote: null, parentNote: null },
  ];

  scenarios.forEach((scenario) => {
    const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
    finance.allocations[0].categories[0] = {
      ...finance.allocations[0].categories[0],
      budget: scenario.fixedLimit,
      subcategories: [
        { id: 'food', name: 'Food', budget: 1000 },
        { id: 'travel', name: 'Travel', budget: 1500 },
      ],
    };
    finance.allocations[0].categories[1].budget = scenario.irregularLimit;
    window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));

    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /settings/i }));
    const tree = document.querySelector('.settings-sheet .monthly-plan-tree');
    const expense = tree.querySelector('.plan-tree-allocation');
    const fixedExpense = expense.querySelector('.plan-tree-category');
    expect(expense.querySelector('.plan-tree-rollup > strong')).toHaveTextContent('₹18,000');
    expect(fixedExpense.querySelector('.plan-tree-rollup > strong')).toHaveTextContent(`₹${scenario.fixedLimit.toLocaleString('en-IN')}`);
    if (scenario.parentNote) {
      expect(expense.querySelector('.plan-tree-rollup-note')).toHaveTextContent(scenario.parentNote);
    } else {
      expect(expense.querySelector('.plan-tree-rollup-note')).not.toBeInTheDocument();
    }
    if (scenario.categoryNote) {
      expect(fixedExpense.querySelector('.plan-tree-rollup-note')).toHaveTextContent(scenario.categoryNote);
    } else {
      expect(fixedExpense.querySelector('.plan-tree-rollup-note')).not.toBeInTheDocument();
    }
    unmount();
  });
});

test('switches between current and earlier cycles and filters their transactions', () => {
  const pastDate = new Date();
  pastDate.setDate(15);
  pastDate.setMonth(pastDate.getMonth() - 2);
  const pastDateValue = `${pastDate.getFullYear()}-${String(pastDate.getMonth() + 1).padStart(2, '0')}-${String(pastDate.getDate()).padStart(2, '0')}`;
  const pastCycleKey = `${pastDate.getFullYear()}-${String(pastDate.getMonth() + 1).padStart(2, '0')}`;
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  finance.transactions = [
    { id: 'current', title: 'Current groceries', amount: 100, allocationId: 'expense', allocationName: 'Expense', categoryId: 'fixed', categoryName: 'Fixed Expense', transactionDate: todayValue, createdAt: new Date().toISOString() },
    { id: 'past', title: 'Earlier bill', amount: 200, allocationId: 'expense', allocationName: 'Expense', categoryId: 'fixed', categoryName: 'Fixed Expense', transactionDate: pastDateValue, createdAt: new Date().toISOString() },
  ];
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));
  render(<App />);
  expandTransactionHierarchy();

  expect(screen.getByText('Current groceries')).toBeInTheDocument();
  expect(screen.queryByText('Earlier bill')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(pastCycleKey) }));
  expandTransactionHierarchy();

  expect(screen.getByText('Earlier bill')).toBeInTheDocument();
  expect(screen.queryByText('Current groceries')).not.toBeInTheDocument();
  expect(screen.getByText(/stored as/)).toHaveTextContent(pastCycleKey);
});

test('starts a fresh current cycle at the configured date and keeps older expenses in history', () => {
  jest.useFakeTimers('modern');
  let unmount = () => {};
  try {
    jest.setSystemTime(new Date(2026, 11, 27, 23, 59));
    const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
    finance.transactions = [
      { id: 'old-cycle', title: 'Earlier rent', amount: 900, allocationId: 'expense', allocationName: 'Expense', categoryId: 'fixed', categoryName: 'Fixed Expense', transactionDate: '2026-11-27', createdAt: new Date(2026, 10, 27).toISOString() },
      { id: 'current-cycle', title: 'Current rent', amount: 1100, allocationId: 'expense', allocationName: 'Expense', categoryId: 'fixed', categoryName: 'Fixed Expense', transactionDate: '2026-12-27', createdAt: new Date(2026, 11, 27).toISOString() },
    ];
    window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));
    const app = render(<App />);
    unmount = app.unmount;
    expandTransactionHierarchy();

    expect(screen.getByText('Current rent')).toBeInTheDocument();
    expect(screen.queryByText('Earlier rent')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /last cycle/i }));
    expandTransactionHierarchy();
    expect(screen.getByText('Earlier rent')).toBeInTheDocument();

    act(() => {
      jest.setSystemTime(new Date(2026, 11, 28, 0, 1));
      jest.advanceTimersByTime(30_000);
    });

    expandTransactionHierarchy();
    expect(screen.getByRole('heading', { name: /Dec\s*–\s*Jan/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /this cycle/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText('Earlier rent')).not.toBeInTheDocument();
    expect(screen.queryByText('Current rent')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /transaction history/i }));
    expandTransactionHierarchy();
    expect(screen.getByText('Earlier rent')).toBeInTheDocument();
    expect(screen.getByText('Current rent')).toBeInTheDocument();
  } finally {
    unmount();
    jest.useRealTimers();
  }
});

test('colors overspending red and positive unallocated money green', () => {
  const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  finance.income = 58000;
  finance.incomePresetMigrationVersion = 1;
  finance.allocations[0].budget = 17000;
  finance.allocations[1].budget = 38000;
  const today = new Date();
  const transactionDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  finance.transactions = [{
    id: 'overspend',
    title: 'Large bill',
    amount: 59000,
    allocationId: 'expense',
    allocationName: 'Expense',
    categoryId: 'fixed',
    categoryName: 'Fixed Expense',
    transactionDate,
    createdAt: new Date().toISOString(),
  }];
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));
  const { container } = render(<App />);

  expect(container.querySelector('.balance-status')).toHaveClass('balance-status-danger');
  expect(container.querySelector('.balance-status')).toHaveTextContent('−₹1,000 over-expensed');
  expect(container.querySelector('.allocation-total')).toHaveClass('allocation-safe');
  expect(container.querySelector('.allocation-remaining')).toHaveClass('allocation-status-safe');
  expect(container.querySelector('.allocation-remaining')).toHaveTextContent('+₹1,000 unassigned');
});

test('colors positive remaining green and zero or negative remaining red', () => {
  const today = new Date();
  const transactionDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  [
    { spent: 999, status: 'safe' },
    { spent: 1000, status: null },
    { spent: 1100, status: 'danger' },
  ].forEach(({ spent, status }) => {
    const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
    finance.allocations[0].categories[0].budget = 1000;
    finance.transactions = [{
      id: `status-${spent}`,
      title: 'Budget check',
      amount: spent,
      allocationId: 'expense',
      allocationName: 'Expense',
      categoryId: 'fixed',
      categoryName: 'Fixed Expense',
      transactionDate,
      createdAt: new Date().toISOString(),
    }];
    window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));

    const { container, unmount } = render(<App />);
    const remaining = container.querySelector('.transaction-tree-category .budget-balance');
    if (status) {
      expect(remaining).toHaveClass(`budget-status-${status}`);
      if (spent > 1000) expect(remaining).toHaveTextContent('Over-expensed ₹100');
    } else {
      expect(remaining).not.toBeInTheDocument();
    }
    unmount();
  });
});

test('puts Expense before other money groups in hierarchy and same-date transaction lists', () => {
  const today = new Date();
  const transactionDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  finance.transactions = [
    { id: 'saving', title: 'Savings transfer', amount: 300, allocationId: 'saving', allocationName: 'Saving', transactionDate, createdAt: new Date().toISOString() },
    { id: 'expense', title: 'Coffee', amount: 100, allocationId: 'expense', allocationName: 'Expense', categoryId: 'fixed', categoryName: 'Fixed Expense', transactionDate, createdAt: new Date().toISOString() },
  ];
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));
  const { container } = render(<App />);

  const groupNames = [...container.querySelectorAll('.transaction-tree-title')].map((node) => node.textContent);
  expect(groupNames.slice(0, 2)).toEqual(['Expense', 'Saving']);
  fireEvent.click(screen.getByRole('tab', { name: /by date/i }));
  const sameDateEntries = [...container.querySelectorAll('.transaction-date-group .transaction-entry-copy strong')].map((node) => node.textContent);
  expect(sameDateEntries).toEqual(['Coffee', 'Savings transfer']);
});

test('defaults transaction date to today and saves a selected yesterday date', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();

  const amountInput = screen.getByLabelText(/amount \(₹\)/i);
  const dateInput = screen.getByLabelText(/transaction date/i);
  expect(amountInput.value).toBe('');
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  expect(dateInput).toHaveValue(todayValue);
  expect(screen.getByRole('button', { name: /day before/i })).toBeInTheDocument();

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayValue = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  fireEvent.click(screen.getByRole('button', { name: 'Yesterday' }));
  expect(dateInput).toHaveValue(yesterdayValue);
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Yesterday groceries' } });
  fireEvent.change(amountInput, { target: { value: '420' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));

  const stored = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(stored.transactions[0].transactionDate).toBe(yesterdayValue);
});

test('reloads saved finance and task records from local storage', () => {
  const { unmount } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Saved bill' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '640' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  fireEvent.click(screen.getByRole('button', { name: /to-do/i }));
  fireEvent.click(screen.getByRole('button', { name: /add task/i }));
  fireEvent.change(screen.getByPlaceholderText(/call the dentist/i), { target: { value: 'Saved task' } });
  fireEvent.click(screen.getByRole('button', { name: /add to my day/i }));

  unmount();
  render(<App />);
  expandTransactionHierarchy();
  expect(screen.getByText('Saved bill')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /to-do/i }));
  expect(screen.getByRole('button', { name: /saved task/i })).toBeInTheDocument();
});

test('clears legacy preset incomes once while preserving other cycle overrides', () => {
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify({
    income: 27000,
    incomeOverrides: {
      'old-cycle-a': 20000,
      'old-cycle-b': 58000,
      'user-cycle': 31000,
    },
    cycleStartDay: 28,
    allocations: [],
    transactions: [],
  }));
  const { unmount } = render(<App />);

  const saved = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(saved.income).toBeNull();
  expect(saved.incomeOverrides).toEqual({ 'user-cycle': 31000 });
  expect(saved.incomePresetMigrationVersion).toBe(1);
  expect(screen.getByText('Cycle income').parentElement).toHaveTextContent('Set income');
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(screen.getByRole('button', { name: /edit monthly income/i }));
  const incomeInput = screen.getByLabelText(/monthly income \(₹\)/i);
  expect(incomeInput).toHaveValue(null);
  fireEvent.change(incomeInput, { target: { value: '27000' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
  unmount();
  render(<App />);
  expect(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).income).toBe(27000);
});

test('deletes a transaction from local storage and keeps it deleted after reload', () => {
  const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
  const { unmount } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Remove this bill' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '500' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  const savedTransaction = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).transactions[0];
  expandTransactionHierarchy();
  fireEvent.click(screen.getByRole('button', { name: /delete remove this bill/i }));
  confirmSpy.mockRestore();

  const deletedFinance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(deletedFinance.transactions).toHaveLength(0);
  expect(deletedFinance.deletedTransactionIds).toContain(savedTransaction.id);
  unmount();
  render(<App />);
  expect(screen.queryByText('Remove this bill')).not.toBeInTheDocument();
  const reloadedFinance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(reloadedFinance.deletedTransactionIds).toContain(savedTransaction.id);
});

test('removes saved Lend allocations when loading an existing local profile', () => {
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify({
    income: 64000,
    allocations: [
      { id: 'lend', name: 'Lending', budget: 1000 },
      { id: 'old-field', name: 'Lend', budget: 500 },
    ],
    transactions: [],
  }));
  render(<App />);

  expect(screen.queryByText('Lend')).not.toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).allocations).toHaveLength(0);
});

test('shows tree and date sorting, with expandable transaction details', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Water bill' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '750' } });
  fireEvent.change(screen.getByPlaceholderText(/add a note/i), { target: { value: 'Paid from the app' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  expandTransactionHierarchy();

  expect(screen.getByRole('tab', { name: /by hierarchy/i })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText(/Today/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: /by date/i }));
  const transaction = screen.getByRole('button', { name: /water bill.*₹750/i });
  expect(screen.getByText(/Expense › Fixed Expense/)).toBeInTheDocument();
  fireEvent.click(transaction);

  expect(screen.getByText('Date', { exact: true })).toBeInTheDocument();
  expect(screen.getAllByText('Paid from the app').length).toBeGreaterThan(0);
});

test('edits cycle income without changing the default or another cycle', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(screen.getByRole('button', { name: /edit income for/i }));
  fireEvent.change(screen.getByLabelText(/income for this cycle \(₹\)/i), { target: { value: '30000' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  expect(screen.getAllByText('₹30,000').length).toBeGreaterThan(0);
  const activeKey = Object.keys(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).incomeOverrides)[0];
  const storedIncome = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(storedIncome.income).toBe(64000);
  expect(storedIncome.incomeOverrides[activeKey]).toBe(30000);

  const settings = screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet');
  fireEvent.click(within(settings).getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('tab', { name: /last cycle/i }));
  expect(screen.getByText('Cycle income').parentElement).toHaveTextContent('₹64,000');

  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  const updatedSettings = screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet');
  fireEvent.click(within(updatedSettings).getByRole('button', { name: /edit expense/i }));
  fireEvent.change(screen.getByLabelText(/estimated budget \(₹\)/i), { target: { value: '19000' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  const stored = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(stored.income).toBe(64000);
  expect(stored.allocations.find((item) => item.id === 'expense').budget).toBe(19000);
});

test('edits monthly income independently of cycle overrides', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(screen.getByRole('button', { name: /edit monthly income/i }));
  expect(screen.getByLabelText(/monthly income \(₹\)/i)).toHaveValue(64000);
  fireEvent.change(screen.getByLabelText(/monthly income \(₹\)/i), { target: { value: '52000' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  const stored = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(stored.income).toBe(52000);
  expect(stored.incomeOverrides).toEqual({});
});

test('edits the money cycle start day', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(screen.getByRole('button', { name: /edit money cycle/i }));
  const cycleInput = screen.getByLabelText(/cycle starts on day/i);
  expect(cycleInput).toHaveValue(28);
  fireEvent.change(cycleInput, { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  expect(screen.getByText(/1st of each month – the last day of that month/i)).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user')).cycleStartDay).toBe(1);
});

test('shows zero-valued settings budgets as blank inputs', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  const settings = screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet');
  fireEvent.click(within(settings).getByRole('button', { name: 'Edit EMI' }));

  expect(screen.getByLabelText(/estimated budget \(₹\)/i).value).toBe('');
});

test('keeps money parts, expense categories, and subcategories in their fixed order', () => {
  const finance = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  finance.allocations.reverse();
  const expense = finance.allocations.find((allocation) => allocation.id === 'expense');
  expense.categories.reverse();
  expense.categories.find((category) => category.id === 'fixed').subcategories = [
    { id: 'subscription', name: 'Subscription', budget: 0 },
    { id: 'grooming', name: 'Grooming', budget: 0 },
    { id: 'smoke', name: 'Smoke', budget: 0 },
    { id: 'food', name: 'Food', budget: 0 },
    { id: 'pg', name: 'PG', budget: 0 },
  ];
  window.localStorage.setItem('pocket-finance-v2:test-user', JSON.stringify(finance));

  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('tab', { name: /budget plan/i }));

  expect(Array.from(container.querySelectorAll('.plan-tree-allocation-name')).map((item) => item.textContent.trim()))
    .toEqual(['Expense', 'Saving', 'EMI', 'Reserve']);
  expect(Array.from(container.querySelectorAll('.plan-tree-category-name')).map((item) => item.textContent.trim()))
    .toEqual(['Fixed Expense', 'Irregular Expense']);
  expect(Array.from(container.querySelectorAll('.plan-tree-subcategory-name')).map((item) => item.textContent.trim()))
    .toEqual(['PG', 'Food', 'Smoke', 'Grooming', 'Subscription']);

  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  expect(Array.from(screen.getByLabelText('Money part').options).slice(1).map((option) => option.textContent))
    .toEqual(['Expense', 'Saving', 'EMI', 'Reserve']);
  expect(Array.from(screen.getByLabelText('Expense category').options).slice(1).map((option) => option.textContent))
    .toEqual(['Fixed Expense', 'Irregular Expense']);
  expect(Array.from(screen.getByLabelText('Subcategory').options).slice(1).map((option) => option.textContent))
    .toEqual(['PG', 'Food', 'Smoke', 'Grooming', 'Subscription']);
});

test('edits a transaction amount, date, and category', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Bus pass' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '250' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  expandTransactionHierarchy();
  fireEvent.click(screen.getByRole('button', { name: /edit bus pass/i }));

  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '300' } });
  const pastDate = new Date();
  pastDate.setDate(pastDate.getDate() - 2);
  const pastDateValue = `${pastDate.getFullYear()}-${String(pastDate.getMonth() + 1).padStart(2, '0')}-${String(pastDate.getDate()).padStart(2, '0')}`;
  fireEvent.change(screen.getByLabelText(/transaction date/i), { target: { value: pastDateValue } });
  fireEvent.change(screen.getByLabelText(/expense category/i), { target: { value: 'irregular' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction changes/i }));

  const stored = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(stored.transactions[0]).toMatchObject({
    amount: 300,
    transactionDate: pastDateValue,
    categoryId: 'irregular',
    categoryName: 'Irregular Expense',
  });
});

test('dismisses the Settings sheet with a downward swipe', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  const settings = screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet');
  fireEvent.touchStart(settings, { touches: [{ clientY: 100 }] });
  fireEvent.touchEnd(settings, { changedTouches: [{ clientY: 220 }] });

  expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument();
});

test('dismisses the Add transaction sheet with a downward swipe', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  const form = screen.getByRole('heading', { name: /add a transaction/i }).closest('form');
  fireEvent.touchStart(form, { touches: [{ clientX: 120, clientY: 100 }] });
  const moveEvent = createEvent.touchMove(form, { touches: [{ clientX: 124, clientY: 130 }] });
  fireEvent(form, moveEvent);
  expect(moveEvent.defaultPrevented).toBe(true);
  fireEvent.touchEnd(form, { changedTouches: [{ clientX: 124, clientY: 210 }] });

  expect(screen.queryByRole('heading', { name: /add a transaction/i })).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: /money/i })).toBeInTheDocument();
});

test('adds a budgeted expense subcategory from Settings', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(screen.getAllByRole('button', { name: /add subcategory/i })[0]);
  fireEvent.change(screen.getByPlaceholderText(/e.g. electricity/i), { target: { value: 'Internet' } });
  const budgetInput = screen.getByLabelText(/estimated budget \(₹\)/i);
  expect(budgetInput.value).toBe('');
  fireEvent.change(budgetInput, { target: { value: '1200' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  expect(screen.getAllByText('Internet').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Internet bill' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '900' } });
  fireEvent.change(screen.getByLabelText(/subcategory/i), { target: { value: screen.getByRole('option', { name: 'Internet' }).value } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));

  const stored = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(stored.allocations[0].categories[0].subcategories[0]).toMatchObject({
    name: 'Internet',
    budget: 1200,
  });
  expect(stored.transactions[0]).toMatchObject({
    categoryName: 'Fixed Expense',
    subcategoryName: 'Internet',
  });
});

test('adds a custom category to a non-expense money part', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  const saving = screen.getByText('Saving').closest('.plan-tree-allocation');
  fireEvent.click(within(saving).getByRole('button', { name: /add category/i }));
  fireEvent.change(screen.getByPlaceholderText(/fixed expense/i), { target: { value: 'Post office' } });
  fireEvent.change(screen.getByLabelText(/estimated budget \(₹\)/i), { target: { value: '2000' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

  const stored = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(stored.allocations.find((allocation) => allocation.id === 'saving').categories)
    .toContainEqual(expect.objectContaining({ name: 'Post office', budget: 2000 }));
});

test('records a deletion marker when a money part is removed', () => {
  const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove EMI' }));
  confirmSpy.mockRestore();

  const stored = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(stored.allocations.some((allocation) => allocation.id === 'emi')).toBe(false);
  expect(stored.deletedAllocationIds).toContain('emi');
});

test('shows the example flow for profiles with an existing flow without changing their data', () => {
  const before = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));

  expect(screen.getByAltText(/illustrative money flow/i)).toHaveAttribute('src', '/money-flow-example.svg');
  const after = JSON.parse(window.localStorage.getItem('pocket-finance-v2:test-user'));
  expect(after.allocations).toEqual(before.allocations);
  expect(after.income).toBe(before.income);
  expect(after.transactions).toEqual(before.transactions);
});

test('adds a task and allows it to be marked complete', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /to-do/i }));
  fireEvent.click(screen.getByRole('button', { name: /add task/i }));
  fireEvent.change(screen.getByPlaceholderText(/call the dentist/i), { target: { value: 'Book a haircut' } });
  fireEvent.click(screen.getByRole('button', { name: /add to my day/i }));

  fireEvent.click(screen.getByRole('button', { name: /book a haircut/i }));
  fireEvent.click(screen.getByRole('tab', { name: /done/i }));
  expect(screen.getByRole('button', { name: /book a haircut/i })).toHaveClass('task-done');
});

test('deletes a task from local storage and keeps it deleted after reload', () => {
  const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
  const app = render(<App />);
  try {
    fireEvent.click(screen.getByRole('button', { name: /to-do/i }));
    fireEvent.click(screen.getByRole('button', { name: /add task/i }));
    fireEvent.change(screen.getByPlaceholderText(/call the dentist/i), { target: { value: 'Delete this task' } });
    fireEvent.click(screen.getByRole('button', { name: /add to my day/i }));
    fireEvent.click(screen.getByTitle('Delete Delete this task'));

    const activeId = window.localStorage.getItem('pocket-active-user-v1');
    const savedTasks = JSON.parse(window.localStorage.getItem(`pocket-tasks:${activeId}`));
    expect(confirmSpy).toHaveBeenCalledWith('Delete "Delete this task"? This will remove it from this device.');
    expect(savedTasks.some((task) => task.title === 'Delete this task')).toBe(false);

    app.unmount();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /to-do/i }));
    expect(screen.queryByTitle('Delete Delete this task')).not.toBeInTheDocument();
  } finally {
    confirmSpy.mockRestore();
  }
});

test('mobile Back closes a sheet, restores the previous tab, and keeps the app open', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /to-do/i }));
  expect(screen.getByRole('region', { name: /tasks/i })).toBeInTheDocument();
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.getByRole('region', { name: /money/i })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument();

  fireEvent.popState(window, { state: null });
  expect(screen.getByRole('region', { name: /money/i })).toBeInTheDocument();
});

test('mobile Back dismisses every open popup without leaving the app', () => {
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('heading', { name: /add a transaction/i })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(screen.getByRole('button', { name: /edit money cycle/i }));
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('heading', { name: /edit money cycle/i })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Back test bill' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '250' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  expandTransactionHierarchy();
  fireEvent.click(screen.getByRole('button', { name: /edit back test bill/i }));
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('heading', { name: /edit transaction/i })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  fireEvent.click(within(screen.getByRole('heading', { name: 'Settings' }).closest('.settings-sheet')).getByRole('button', { name: /local profile/i }));
  fireEvent.click(screen.getByRole('button', { name: /add another local profile/i }));
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('heading', { name: 'Add a profile' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Switch profile' })).toBeInTheDocument();
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('heading', { name: 'Switch profile' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /transaction history/i }));
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('heading', { name: /transaction history/i })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /open pocket n paper celebration/i }));
  fireEvent.popState(window, { state: { pocketApp: true, pocketTab: 'money' } });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('region', { name: /money/i })).toBeInTheDocument();
});

test('lists the saved transaction in transaction history', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /add transaction/i }));
  chooseTransactionDropdowns();
  fireEvent.change(screen.getByPlaceholderText(/electricity bill/i), { target: { value: 'Power bill' } });
  fireEvent.change(screen.getByLabelText(/amount \(₹\)/i), { target: { value: '850' } });
  fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));
  fireEvent.click(screen.getByRole('button', { name: /transaction history/i }));
  expandTransactionHierarchy();

  const history = screen.getByRole('heading', { name: /transaction history/i }).closest('.info-sheet');
  expect(within(history).getByText('Power bill')).toBeInTheDocument();
});
