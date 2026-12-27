import { Check, CheckCircle2, Circle, Clock3, Trash2 } from 'lucide-react';

export default function TasksPage({
  todayLabel, completedTasks, tasks, taskFilter, setTaskFilter, toggleTask, deleteTask,
}) {
  return (
<section className="page-content tasks-page" aria-label="Tasks">
            <div className="tasks-greeting">
              <p className="eyebrow">{todayLabel}</p>
              <h1>A little progress<br />goes a long way<span className="brand-dot">.</span></h1>
              <p className="tasks-subtitle">You’ve got this. One thing at a time.</p>
            </div>
            <section className="task-summary">
              <div className="task-summary-copy"><span className="summary-kicker">YOUR DAY AT A GLANCE</span><strong>{completedTasks} <small>of {tasks.length} tasks done</small></strong></div>
              <div className="task-ring" style={{ '--progress': `${tasks.length ? completedTasks / tasks.length * 100 : 0}%` }}><span>{tasks.length ? Math.round(completedTasks / tasks.length * 100) : 0}%</span></div>
            </section>
            <div className="task-tabs" role="tablist" aria-label="Task timeframe">
              {['Today', 'Upcoming', 'Done'].map((filter) => (
                <button key={filter} role="tab" aria-selected={taskFilter === filter} className={taskFilter === filter ? 'selected' : ''} onClick={() => setTaskFilter(filter)}>{filter}{filter === 'Today' && <span>{tasks.filter((task) => !task.done).length}</span>}</button>
              ))}
            </div>
            <div className="task-list">
              {(taskFilter === 'Done' ? tasks.filter((task) => task.done) : taskFilter === 'Today' ? tasks.filter((task) => !task.done) : []).map((task) => (
                <div key={task.id} className="task-row-actions">
                  <button className={`task-row ${task.done ? 'task-done' : ''}`} onClick={() => toggleTask(task.id)}>
                    <span className="task-check">{task.done ? <CheckCircle2 size={22} /> : <Circle size={22} />}</span>
                    <span className="task-text"><strong id={`task-title-${task.id}`}>{task.title}</strong><small><Clock3 size={12} /> {task.time}</small></span>
                    <span className="task-tag">{task.tag}</span>
                  </button>
                  <button className="task-delete-button" aria-label="Delete task" aria-describedby={`task-title-${task.id}`} title={`Delete ${task.title}`} onClick={() => deleteTask(task.id)}><Trash2 size={16} /></button>
                </div>
              ))}
              {taskFilter === 'Upcoming' && <div className="empty-state"><span className="empty-icon"><Check size={18} /></span><strong>Nothing coming up</strong><p>Add a task whenever you’re ready.</p></div>}
              {taskFilter === 'Done' && tasks.filter((task) => task.done).length === 0 && <div className="empty-state"><span className="empty-icon"><Check size={18} /></span><strong>No completed tasks yet</strong><p>Finished tasks will show up here.</p></div>}
              {taskFilter === 'Today' && tasks.filter((task) => !task.done).length === 0 && <div className="empty-state"><span className="empty-icon"><Check size={18} /></span><strong>All caught up!</strong><p>You’ve taken care of everything today.</p></div>}
            </div>
            <div className="gentle-note"><span>✦</span><p>Small steps count. Remember to take a breather, too.</p></div>
          </section>
  );
}