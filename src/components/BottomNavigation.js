import { ListTodo, Wallet } from 'lucide-react';

export default function BottomNavigation({ activeTab, onNavigate, onCelebration }) {
  return (
        <nav className="bottom-nav" aria-label="Main navigation">
          <button className={activeTab === 'money' ? 'nav-item active' : 'nav-item'} onClick={() => onNavigate('money')} aria-current={activeTab === 'money' ? 'page' : undefined}>
            <span className="nav-icon"><Wallet size={21} strokeWidth={2.1} /></span><span>Money</span>
          </button>
          <button className="nav-profile" aria-label="Open Pocket n Paper celebration" onClick={onCelebration}>
            <img src="/my_pro_photo.png" alt="" />
            <span>Self purpose made 😁</span>
          </button>
          <button className={activeTab === 'tasks' ? 'nav-item active' : 'nav-item'} onClick={() => onNavigate('tasks')} aria-current={activeTab === 'tasks' ? 'page' : undefined}>
            <span className="nav-icon"><ListTodo size={21} strokeWidth={2.1} /></span><span>To-do</span>
          </button>
        </nav>
  );
}