import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import './App.css';
import { FINANCE_STORAGE_KEY, TASK_STORAGE_KEY, initialFinance, initialTasks } from './data/constants';
import { createId, describeCycle, findPreferredItem, getBudgetStatus, getCycle, getDateInputValue, getGreeting, getTodayLabel, getTransactionDate, isAfterToday, parseDateInput, readStoredValue, readUserFinance } from './utils/finance';
import { TransactionEditor } from './components/FinanceComponents';
import MoneyPage from './pages/MoneyPage';
import TasksPage from './pages/TasksPage';
import AppHeader from './components/AppHeader';
import BottomNavigation from './components/BottomNavigation';
import EntryForm from './components/EntryForm';
import InfoPanel from './components/InfoPanel';
import SettingsEditor from './components/SettingsEditor';
import ProfileSetup from './components/ProfileSetup';
import CelebrationModal from './components/CelebrationModal';

function App() {
  const [activeTab, setActiveTab] = useState('money');
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [users, setUsers] = useState(() => readStoredValue('pocket-local-users-v1', []));
  const [activeUserId, setActiveUserId] = useState(() => window.localStorage.getItem('pocket-active-user-v1'));
  const [finance, setFinance] = useState(() => {
    const savedUserId = window.localStorage.getItem('pocket-active-user-v1');
    return savedUserId ? readUserFinance(savedUserId) : initialFinance;
  });
  const [tasks, setTasks] = useState(() => {
    const savedUserId = window.localStorage.getItem('pocket-active-user-v1');
    return savedUserId ? readStoredValue(`${TASK_STORAGE_KEY}:${savedUserId}`, initialTasks) : initialTasks;
  });
  const [panel, setPanel] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [taskFilter, setTaskFilter] = useState('Today');
  const [moneyView, setMoneyView] = useState('activity');
  const [transactionView, setTransactionView] = useState('tree');
  const [selectedCycleKey, setSelectedCycleKey] = useState(null);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [editor, setEditor] = useState(null);
  const [profileName, setProfileName] = useState('');
  const [createProfileOpen, setCreateProfileOpen] = useState(false);
  const [selectedAllocation, setSelectedAllocation] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');
  const [selectedTransactionDate, setSelectedTransactionDate] = useState(() => getDateInputValue());
  const currentCycle = useMemo(() => getCycle(currentDate, finance.cycleStartDay), [currentDate, finance.cycleStartDay]);
  const previousCycle = useRef({ id: currentCycle.id, startDay: currentCycle.startDay });
  const todayLabel = getTodayLabel(currentDate);
  const cycleOptions = useMemo(() => {
    const oldestTransactionDate = finance.transactions.reduce((oldest, transaction) => {
      const date = getTransactionDate(transaction);
      return date < oldest ? date : oldest;
    }, currentDate);
    const oldestCycleStart = getCycle(oldestTransactionDate, finance.cycleStartDay).startDate;
    const options = [currentCycle];
    let previous = currentCycle;
    while (options.length < 12 || previous.startDate > oldestCycleStart) {
      const previousStart = new Date(previous.startDate);
      previousStart.setDate(previousStart.getDate() - 1);
      previous = getCycle(previousStart, finance.cycleStartDay);
      if (options[options.length - 1].id === previous.id) break;
      options.push(previous);
    }
    return options;
  }, [currentCycle, currentDate, finance.transactions, finance.cycleStartDay]);
  const cycle = cycleOptions.find((option) => option.id === selectedCycleKey) || currentCycle;
  const cycleIncome = Number(finance.incomeOverrides?.[cycle.key] ?? finance.income);
  const activeUser = users.find((user) => user.id === activeUserId) || null;
  const greetingName = activeUser?.name.trim().split(/\s+/)[0] || '';
  const greeting = getGreeting(currentDate);
  const appNavigationRef = useRef(null);
  appNavigationRef.current = { activeTab, panel, showForm, showCelebration, editingTransaction, editor, createProfileOpen };

  useEffect(() => {
    window.localStorage.setItem('pocket-local-users-v1', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    if (activeUserId) {
      window.localStorage.setItem('pocket-active-user-v1', activeUserId);
      window.localStorage.setItem(`${FINANCE_STORAGE_KEY}:${activeUserId}`, JSON.stringify(finance));
      window.localStorage.setItem(`${TASK_STORAGE_KEY}:${activeUserId}`, JSON.stringify(tasks));
    }
  }, [finance, tasks, activeUserId]);

  useEffect(() => {
    const refreshCurrentDate = () => {
      const nextDate = new Date();
      setCurrentDate((previousDate) => (
        getDateInputValue(previousDate) === getDateInputValue(nextDate) ? previousDate : nextDate
      ));
    };
    const intervalId = window.setInterval(refreshCurrentDate, 30_000);
    window.addEventListener('focus', refreshCurrentDate);
    document.addEventListener('visibilitychange', refreshCurrentDate);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshCurrentDate);
      document.removeEventListener('visibilitychange', refreshCurrentDate);
    };
  }, []);

  useEffect(() => {
    const previous = previousCycle.current;
    if (previous.id !== currentCycle.id || previous.startDay !== currentCycle.startDay) {
      previousCycle.current = { id: currentCycle.id, startDay: currentCycle.startDay };
      setSelectedCycleKey(null);
    }
  }, [currentCycle.id, currentCycle.startDay]);

  useEffect(() => {
    const appUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.history.pushState({ pocketApp: true, pocketTab: 'money' }, '', appUrl);

    function handleAppBack(event) {
      const current = appNavigationRef.current;
      const hasOverlay = current.showCelebration || current.editingTransaction || current.editor || current.showForm || current.createProfileOpen || current.panel;
      if (hasOverlay) {
        if (current.showCelebration) setShowCelebration(false);
        else if (current.editingTransaction) setEditingTransaction(null);
        else if (current.editor) setEditor(null);
        else if (current.showForm) setShowForm(false);
        else if (current.createProfileOpen) setCreateProfileOpen(false);
        else if (current.panel) setPanel(null);
        window.history.pushState({ pocketApp: true, pocketTab: current.activeTab }, '', appUrl);
        return;
      }

      if (event.state?.pocketApp) {
        setActiveTab(event.state.pocketTab || 'money');
        return;
      }

      window.history.pushState({ pocketApp: true, pocketTab: current.activeTab }, '', appUrl);
    }

    window.addEventListener('popstate', handleAppBack);
    return () => window.removeEventListener('popstate', handleAppBack);
  }, []);

  useEffect(() => {
    if (!showCelebration) return undefined;
    window.history.pushState({ pocketCelebration: true }, '');
    function closeOnEscape(event) {
      if (event.key === 'Escape') setShowCelebration(false);
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      if (window.history.state?.pocketCelebration) window.history.back();
    };
  }, [showCelebration]);

  const cycleTransactions = useMemo(
    () => finance.transactions.filter((transaction) => getCycle(getTransactionDate(transaction), finance.cycleStartDay).id === cycle.id),
    [finance.transactions, cycle.id, finance.cycleStartDay]
  );
  const totalSpent = cycleTransactions.reduce((sum, transaction) => (
    transaction.type === 'income' ? sum : sum + Number(transaction.amount)
  ), 0);
  const incomeRemaining = cycleIncome - totalSpent;
  const totalBudget = finance.allocations.reduce((sum, allocation) => sum + Number(allocation.budget || 0), 0);
  const amountToAllocate = cycleIncome - totalBudget;
  const completedTasks = tasks.filter((task) => task.done).length;
  const selectedAllocationData = finance.allocations.find((allocation) => allocation.id === selectedAllocation);
  const selectedCategories = selectedAllocationData?.categories || [];
  const todayDate = getDateInputValue(currentDate);
  const transactionDateShortcuts = [
    { label: 'Today', offset: 0 },
    { label: 'Yesterday', offset: 1 },
    { label: 'Day before yesterday', offset: 2 },
  ].map((shortcut) => {
    const date = new Date(currentDate);
    date.setDate(date.getDate() - shortcut.offset);
    return { ...shortcut, date: getDateInputValue(date) };
  });

  function navigateTab(tab) {
    if (tab === activeTab) return;
    window.history.pushState({ pocketApp: true, pocketTab: tab }, '', window.location.href);
    setActiveTab(tab);
  }

  function createLocalProfile(event) {
    event.preventDefault();
    const name = profileName.trim();
    if (!name) return;
    const user = { id: createId(), name };
    setUsers((current) => [...current, user]);
    setActiveUserId(user.id);
    setFinance(initialFinance);
    setSelectedCycleKey(null);
    setTasks(initialTasks);
    setProfileName('');
    setCreateProfileOpen(false);
    setPanel(null);
  }

  function switchLocalProfile(user) {
    setActiveUserId(user.id);
    const userFinance = readUserFinance(user.id);
    setFinance(userFinance);
    setSelectedCycleKey(null);
    setTasks(readStoredValue(`${TASK_STORAGE_KEY}:${user.id}`, initialTasks));
    setPanel(null);
  }

  function openEntryForm() {
    if (activeTab === 'money') {
      const allocation = findPreferredItem(finance.allocations, 'expense', 'expense');
      const categories = allocation?.categories || [];
      const category = findPreferredItem(categories, 'fixed', 'fixed expense');
      const subcategory = findPreferredItem(category?.subcategories || [], 'smoke', 'smoke');
      setSelectedAllocation(allocation?.id || '');
      setSelectedCategory(category?.id || '');
      setSelectedSubcategory(subcategory?.id || '');
      setSelectedTransactionDate(getDateInputValue(currentDate));
    }
    setShowForm(true);
  }

  function addEntry(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') || '').trim();

    if (activeTab === 'money') {
      const amount = Number(form.get('amount'));
      const transactionDate = parseDateInput(String(form.get('transactionDate') || ''));
      if (!title || !Number.isInteger(amount) || amount <= 0 || !selectedAllocationData
        || !transactionDate || isAfterToday(transactionDate)) return;
      const category = selectedCategories.find((item) => item.id === selectedCategory);
      const subcategory = category?.subcategories?.find((item) => item.id === selectedSubcategory);
      if ((selectedCategories.length > 0 && !category) || (category?.subcategories?.length > 0 && !subcategory)) return;
      const transaction = {
        id: createId(),
        title,
        amount,
        type: 'expense',
        allocationId: selectedAllocationData.id,
        allocationName: selectedAllocationData.name,
        categoryId: category?.id || '',
        categoryName: category?.name || '',
        subcategoryId: subcategory?.id || '',
        subcategoryName: subcategory?.name || '',
        comment: String(form.get('comment') || '').trim(),
        transactionDate: String(form.get('transactionDate')),
        cycleKey: getCycle(transactionDate, finance.cycleStartDay).key,
        createdAt: new Date().toISOString(),
      };
      setFinance((current) => ({ ...current, transactions: [transaction, ...current.transactions] }));
      setSelectedCycleKey(getCycle(transactionDate, finance.cycleStartDay).id);
    } else {
      setTasks((current) => [{
        id: createId(),
        title,
        time: String(form.get('time') || 'Anytime'),
        done: false,
        tag: String(form.get('category')),
      }, ...current]);
    }
    setShowForm(false);
  }

  function saveTransactionEdit(transactionId, updates) {
    const transactionDate = parseDateInput(updates.transactionDate);
    if (!updates.title || !Number.isInteger(updates.amount) || updates.amount <= 0 || !transactionDate
      || isAfterToday(transactionDate) || !finance.allocations.some((allocation) => allocation.id === updates.allocationId)) return;
    const nextTransactions = finance.transactions.map((transaction) => transaction.id === transactionId
      ? { ...transaction, ...updates, type: 'expense' }
      : transaction);
    setSelectedCycleKey(getCycle(transactionDate, finance.cycleStartDay).id);
    setFinance((current) => ({
      ...current,
      transactions: nextTransactions,
    }));
    setEditingTransaction(null);
  }

  function deleteTransaction(transactionId) {
    const transaction = finance.transactions.find((item) => item.id === transactionId);
    if (!transaction || !window.confirm(`Delete "${transaction.title}"? This will remove it from this device.`)) return;
    setFinance((current) => ({
      ...current,
      transactions: current.transactions.filter((item) => item.id !== transactionId),
    }));
  }

  function saveSetting(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') || '').trim();
    const budget = Number(form.get('budget'));
    if ((editor.kind !== 'cycleIncome' && editor.kind !== 'cycle' && !name) || !Number.isInteger(budget) || budget < 0) return;
    if (editor.kind === 'cycleIncome') {
      setFinance((current) => ({
        ...current,
        incomeOverrides: { ...(current.incomeOverrides || {}), [editor.cycleKey]: budget },
      }));
      setEditor(null);
      return;
    }
    if (editor.kind === 'cycle') {
      if (budget < 1 || budget > 28) return;
      setFinance((current) => ({ ...current, cycleStartDay: budget }));
      setEditor(null);
      return;
    }

    setFinance((current) => {
      if (editor.kind === 'allocation') {
        if (editor.mode === 'add') {
          return {
            ...current,
            allocations: [...current.allocations, { id: createId(), name, budget, icon: 'banknote' }],
          };
        }
        return {
          ...current,
          allocations: current.allocations.map((item) => item.id === editor.allocationId ? { ...item, name, budget } : item),
        };
      }

      return {
        ...current,
        allocations: current.allocations.map((allocation) => {
          if (allocation.id !== editor.allocationId) return allocation;
          const categories = allocation.categories || [];
          if (editor.kind === 'category') {
            const updated = editor.mode === 'add'
              ? [...categories, { id: createId(), name, budget, subcategories: [] }]
              : categories.map((item) => item.id === editor.categoryId ? { ...item, name, budget } : item);
            return { ...allocation, categories: updated };
          }
          return {
            ...allocation,
            categories: categories.map((category) => {
              if (category.id !== editor.categoryId) return category;
              const subcategories = category.subcategories || [];
              const updated = editor.mode === 'add'
                ? [...subcategories, { id: createId(), name, budget }]
                : subcategories.map((item) => item.id === editor.subcategoryId ? { ...item, name, budget } : item);
              return { ...category, subcategories: updated };
            }),
          };
        }),
      };
    });
    setEditor(null);
  }

  function deleteSetting(itemEditor) {
    const { kind, allocationId, categoryId, subcategoryId } = itemEditor;
    const itemName = kind === 'allocation'
      ? finance.allocations.find((item) => item.id === allocationId)?.name
      : kind === 'category'
        ? finance.allocations.find((item) => item.id === allocationId)?.categories?.find((item) => item.id === categoryId)?.name
        : finance.allocations.find((item) => item.id === allocationId)?.categories?.find((item) => item.id === categoryId)?.subcategories?.find((item) => item.id === subcategoryId)?.name;
    if (!window.confirm(`Remove "${itemName}" and its budget? Existing transactions will remain in history.`)) return;

    setFinance((current) => ({
      ...current,
      allocations: kind === 'allocation'
        ? current.allocations.filter((item) => item.id !== allocationId)
        : current.allocations.map((allocation) => {
          if (allocation.id !== allocationId) return allocation;
          if (kind === 'category') {
            return { ...allocation, categories: (allocation.categories || []).filter((item) => item.id !== categoryId) };
          }
          return {
            ...allocation,
            categories: (allocation.categories || []).map((category) => category.id === categoryId
              ? { ...category, subcategories: (category.subcategories || []).filter((item) => item.id !== subcategoryId) }
              : category),
          };
        }),
    }));
  }

  function toggleTask(id) {
    setTasks((current) => current.map((task) => task.id === id ? { ...task, done: !task.done } : task));
  }

  function deleteTask(id) {
    const task = tasks.find((item) => item.id === id);
    if (!task || !window.confirm(`Delete "${task.title}"? This will remove it from this device.`)) return;
    setTasks((current) => current.filter((item) => item.id !== id));
  }

  return (
    <main className="app-shell">
      <div className="app-screen">
        <AppHeader
          activeTab={activeTab}
          onOpenHistory={() => setPanel('history')}
          onOpenSettings={() => setPanel('settings')}
        />

        {activeTab === 'money' ? (
          <MoneyPage
            todayLabel={todayLabel}
            greeting={greeting}
            greetingName={greetingName}
            activeUser={activeUser}
            cycle={cycle}
            cycleOptions={cycleOptions}
            setSelectedCycleKey={setSelectedCycleKey}
            finance={finance}
            cycleIncome={cycleIncome}
            totalSpent={totalSpent}
            incomeRemaining={incomeRemaining}
            getBudgetStatus={getBudgetStatus}
            totalBudget={totalBudget}
            amountToAllocate={amountToAllocate}
            moneyView={moneyView}
            setMoneyView={setMoneyView}
            setPanel={setPanel}
            setEditor={setEditor}
            cycleTransactions={cycleTransactions}
            transactionView={transactionView}
            setTransactionView={setTransactionView}
            setEditingTransaction={setEditingTransaction}
            deleteTransaction={deleteTransaction}
          />
        ) : (
          <TasksPage
            todayLabel={todayLabel}
            completedTasks={completedTasks}
            tasks={tasks}
            taskFilter={taskFilter}
            setTaskFilter={setTaskFilter}
            toggleTask={toggleTask}
            deleteTask={deleteTask}
          />
        )}

        <button className="add-button" aria-label={activeTab === 'money' ? 'Add transaction' : 'Add task'} onClick={openEntryForm}><Plus size={23} strokeWidth={2.3} /></button>

        <BottomNavigation activeTab={activeTab} onNavigate={navigateTab} onCelebration={() => setShowCelebration(true)} />
      </div>

      <EntryForm
        open={showForm}
        activeTab={activeTab}
        onClose={() => setShowForm(false)}
        onSubmit={addEntry}
        finance={finance}
        selectedAllocation={selectedAllocation}
        setSelectedAllocation={setSelectedAllocation}
        selectedCategories={selectedCategories}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        selectedSubcategory={selectedSubcategory}
        setSelectedSubcategory={setSelectedSubcategory}
        selectedTransactionDate={selectedTransactionDate}
        setSelectedTransactionDate={setSelectedTransactionDate}
        todayDate={todayDate}
        transactionDateShortcuts={transactionDateShortcuts}
      />
      <InfoPanel
        panel={panel}
        setPanel={setPanel}
        transactionView={transactionView}
        setTransactionView={setTransactionView}
        finance={finance}
        cycle={cycle}
        setEditingTransaction={setEditingTransaction}
        deleteTransaction={deleteTransaction}
        describeCycle={describeCycle}
        setEditor={setEditor}
        greetingName={greetingName}
        activeUser={activeUser}
        users={users}
        activeUserId={activeUserId}
        switchLocalProfile={switchLocalProfile}
        setProfileName={setProfileName}
        setCreateProfileOpen={setCreateProfileOpen}
        deleteSetting={deleteSetting}
      />
      <SettingsEditor editor={editor} finance={finance} onClose={() => setEditor(null)} onSubmit={saveSetting} />
      <ProfileSetup
        activeUser={activeUser}
        createProfileOpen={createProfileOpen}
        profileName={profileName}
        setProfileName={setProfileName}
        onCreate={createLocalProfile}
        onClose={() => setCreateProfileOpen(false)}
      />
      <CelebrationModal visible={showCelebration} onClose={() => setShowCelebration(false)} />

      {editingTransaction && <TransactionEditor
        key={editingTransaction.id}
        transaction={editingTransaction}
        allocations={finance.allocations}
        onClose={() => setEditingTransaction(null)}
        onSave={(updates) => saveTransactionEdit(editingTransaction.id, updates)}
      />}




    </main>
  );
}

export default App;
