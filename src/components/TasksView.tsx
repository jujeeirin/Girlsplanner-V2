import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Edit3,
  Paperclip,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { LIFE_CATEGORIES } from '../constants/themes';
import { usePlanner } from '../context/PlannerContext';
import { makeId, uploadPlannerImage } from '../services/firestoreService';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendPlannerNotification,
} from '../services/notificationService';
import { LifeCategory, PriorityLevel, SubtaskItem, TaskItem } from '../types/planner';
import { ConfirmDialog } from './ConfirmDialog';

type TaskTab = 'all' | 'today' | 'upcoming' | 'week' | 'overdue' | 'completed';

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  Urgent: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

function todayYMD(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function addDaysYMD(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const TasksView: React.FC = () => {
  const {
    account,
    activeYear,
    dataset,
    isDemoMode,
    user,
    upsertTask,
    removeTask,
  } = usePlanner();

  const [tab, setTab] = useState<TaskTab>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<LifeCategory | 'All'>('All');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | 'All'>('All');
  const [sortBy, setSortBy] = useState<'deadline' | 'priority' | 'title'>('deadline');
  const [quickTitle, setQuickTitle] = useState('');

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [isNewTask, setIsNewTask] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());

  const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
  const yearId = activeYear?.id || String(new Date().getFullYear());
  const today = todayYMD();
  const weekEnd = addDaysYMD(7);

  const filteredTasks = useMemo(() => {
    return dataset.tasks
      .filter((t) => {
        if (tab === 'today' && t.deadline !== today && t.startDate !== today) return false;
        if (tab === 'upcoming' && (!t.deadline || t.deadline <= today || t.completed)) return false;
        if (
          tab === 'week' &&
          (!t.deadline || t.deadline < today || t.deadline > weekEnd || t.completed)
        ) {
          return false;
        }
        if (tab === 'overdue' && (t.completed || !t.deadline || t.deadline >= today)) return false;
        if (tab === 'completed' && !t.completed) return false;
        if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
        if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
        if (
          search.trim() &&
          !t.title.toLowerCase().includes(search.toLowerCase()) &&
          !(t.description || '').toLowerCase().includes(search.toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        }
        if (sortBy === 'title') {
          return a.title.localeCompare(b.title);
        }
        return (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31');
      });
  }, [dataset.tasks, tab, today, weekEnd, categoryFilter, priorityFilter, search, sortBy]);

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await upsertTask(
      {
        id: makeId('task'),
        ownerId,
        yearId,
        title: quickTitle.trim(),
        startDate: today,
        deadline: today,
        priority: 'Medium',
        category: categoryFilter === 'All' ? 'Personal Development' : categoryFilter,
        recurrence: 'none',
        completed: false,
        subtasks: [],
      },
      true
    );
    setQuickTitle('');
  };

  const openCreateModal = () => {
    setIsNewTask(true);
    setEditingTask({
      id: makeId('task'),
      ownerId,
      yearId,
      title: '',
      description: '',
      startDate: today,
      deadline: today,
      priority: 'Medium',
      category: 'Personal Development',
      subtasks: [],
      notes: '',
      recurrence: 'none',
      reminderAt: '',
      completed: false,
    });
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editingTask.title.trim()) return;
    await upsertTask(
      {
        ...editingTask,
        title: editingTask.title.trim(),
      },
      isNewTask
    );
    setEditingTask(null);
  };

  const toggleTaskComplete = async (task: TaskItem) => {
    const nextDone = !task.completed;
    await upsertTask(
      {
        ...task,
        completed: nextDone,
        completedAt: nextDone ? new Date().toISOString() : undefined,
      },
      false
    );
  };

  const toggleSubtaskInList = async (task: TaskItem, subId: string) => {
    const nextSubs = (task.subtasks || []).map((s) =>
      s.id === subId ? { ...s, completed: !s.completed } : s
    );
    await upsertTask({ ...task, subtasks: nextSubs }, false);
  };

  const handleAddSubtaskInModal = () => {
    if (!editingTask || !newSubtaskTitle.trim()) return;
    const nextSub: SubtaskItem = {
      id: makeId('sub'),
      title: newSubtaskTitle.trim(),
      completed: false,
    };
    setEditingTask({
      ...editingTask,
      subtasks: [...(editingTask.subtasks || []), nextSub].slice(0, 25),
    });
    setNewSubtaskTitle('');
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingTask) return;
    setUploadingFile(true);
    try {
      if (!isDemoMode && user) {
        const url = await uploadPlannerImage(user.uid, 'attachments', file);
        setEditingTask({
          ...editingTask,
          attachmentName: file.name,
          attachmentUrl: url,
        });
      } else {
        setEditingTask({
          ...editingTask,
          attachmentName: file.name,
        });
      }
    } finally {
      setUploadingFile(false);
    }
  };

  const handleEnableNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      await sendPlannerNotification(
        'Girlsplanning Reminders Active',
        'You will now receive browser and PWA task reminders.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">My Tasks & Reminders</h1>
          <p className="text-sm text-[var(--gp-muted)] mt-0.5">
            Organize daily priorities, subtasks, recurring items, and reminders for {activeYear?.year}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-surface)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50"
            >
              <Bell className="h-3.5 w-3.5" />
              Enable Reminders
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        </div>
      </div>

      {/* View Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--gp-secondary)]/50 w-fit">
        {(
          [
            ['all', 'All Tasks'],
            ['today', 'Today'],
            ['upcoming', 'Upcoming'],
            ['week', 'This Week'],
            ['overdue', 'Overdue'],
            ['completed', 'Completed'],
          ] as Array<[TaskTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-[var(--gp-surface)] text-[var(--gp-text)] shadow-xs'
                : 'text-[var(--gp-muted)] hover:text-[var(--gp-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Quick Creation + Search & Filters */}
      <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4 space-y-3">
        <form onSubmit={handleQuickCreate} className="flex gap-2">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Quick add a task for today..."
            className="flex-1 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--gp-accent)]"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl text-xs font-medium text-white shrink-0"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            Add Task
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="h-4 w-4 text-[var(--gp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] pl-9 pr-3 py-2 text-xs outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as LifeCategory | 'All')}
            className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
          >
            <option value="All">All Categories</option>
            {LIFE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as PriorityLevel | 'All')}
            className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
          >
            <option value="All">All Priorities</option>
            {(['Low', 'Medium', 'High', 'Urgent'] as PriorityLevel[]).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'deadline' | 'priority' | 'title')}
            className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
          >
            <option value="deadline">Sort by Deadline</option>
            <option value="priority">Sort by Priority</option>
            <option value="title">Sort by Title</option>
          </select>
        </div>
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-12 text-center">
          <h3 className="font-display text-2xl font-semibold">No tasks in this view</h3>
          <p className="mt-1.5 text-sm text-[var(--gp-muted)]">
            Use the quick-add bar above or click New Task to schedule your next step.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const linkedGoal = dataset.goals.find((g) => g.id === task.goalId);
            const isOverdue = !task.completed && task.deadline && task.deadline < today;
            return (
              <div
                key={task.id}
                className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void toggleTaskComplete(task)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        task.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-[var(--gp-border)] bg-[var(--gp-bg)] hover:border-[var(--gp-accent)]'
                      }`}
                      aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0">
                      <h3
                        className={`text-base font-medium ${
                          task.completed ? 'line-through text-[var(--gp-muted)]' : ''
                        }`}
                      >
                        {task.title}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--gp-muted)]">
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'Urgent'
                              ? 'text-rose-600 dark:text-rose-300 font-medium'
                              : task.priority === 'High'
                                ? 'text-amber-700 dark:text-amber-300 font-medium'
                                : ''
                          }
                        >
                          {task.priority} Priority
                        </span>
                        {task.deadline && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`tabular-nums ${
                                isOverdue ? 'text-rose-600 dark:text-rose-300 font-medium' : ''
                              }`}
                            >
                              Due {task.deadline}
                              {isOverdue ? ' (Overdue)' : ''}
                            </span>
                          </>
                        )}
                        {task.recurrence !== 'none' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{task.recurrence}</span>
                          </>
                        )}
                        {linkedGoal && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Goal: {linkedGoal.title}</span>
                          </>
                        )}
                      </div>

                      {task.description && (
                        <p className="mt-2 text-xs text-[var(--gp-muted)]">{task.description}</p>
                      )}

                      {task.attachmentName && (
                        <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-[var(--gp-muted)]">
                          <Paperclip className="h-3.5 w-3.5" />
                          {task.attachmentUrl ? (
                            <a
                              href={task.attachmentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="underline"
                            >
                              {task.attachmentName}
                            </a>
                          ) : (
                            <span>{task.attachmentName}</span>
                          )}
                        </div>
                      )}

                      {(task.subtasks || []).length > 0 && (
                        <div className="mt-3 space-y-1.5 pl-1">
                          {(task.subtasks || []).map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => void toggleSubtaskInList(task, sub.id)}
                              className="flex items-center gap-2 text-xs text-left"
                            >
                              <span
                                className={`h-3.5 w-3.5 rounded border flex items-center justify-center ${
                                  sub.completed
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-[var(--gp-border)]'
                                }`}
                              >
                                {sub.completed && <Check className="h-2.5 w-2.5" />}
                              </span>
                              <span
                                className={
                                  sub.completed ? 'line-through text-[var(--gp-muted)]' : ''
                                }
                              >
                                {sub.title}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewTask(false);
                        setEditingTask(task);
                      }}
                      className="p-2 rounded-lg text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50 hover:text-[var(--gp-text)]"
                      aria-label="Edit task"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(task)}
                      className="p-2 rounded-lg text-[var(--gp-muted)] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Task Editor Modal */}
      {editingTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--gp-border)]">
              <h2 className="font-display text-2xl font-semibold">
                {isNewTask ? 'Create Task' : 'Edit Task'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="rounded-lg p-1.5 text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editingTask.title}
                  onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingTask.description || ''}
                  onChange={(e) =>
                    setEditingTask({ ...editingTask, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Category
                  </label>
                  <select
                    value={editingTask.category}
                    onChange={(e) =>
                      setEditingTask({ ...editingTask, category: e.target.value as LifeCategory })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    {LIFE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Priority
                  </label>
                  <select
                    value={editingTask.priority}
                    onChange={(e) =>
                      setEditingTask({ ...editingTask, priority: e.target.value as PriorityLevel })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    {(['Low', 'Medium', 'High', 'Urgent'] as PriorityLevel[]).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Recurrence
                  </label>
                  <select
                    value={editingTask.recurrence}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        recurrence: e.target.value as TaskItem['recurrence'],
                      })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    <option value="none">None</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={editingTask.startDate || ''}
                    onChange={(e) => setEditingTask({ ...editingTask, startDate: e.target.value })}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={editingTask.deadline || ''}
                    onChange={(e) => setEditingTask({ ...editingTask, deadline: e.target.value })}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Reminder
                  </label>
                  <input
                    type="datetime-local"
                    value={editingTask.reminderAt || ''}
                    onChange={(e) => setEditingTask({ ...editingTask, reminderAt: e.target.value })}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Link to Goal
                </label>
                <select
                  value={editingTask.goalId || ''}
                  onChange={(e) =>
                    setEditingTask({ ...editingTask, goalId: e.target.value || undefined })
                  }
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                >
                  <option value="">None</option>
                  {dataset.goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Subtasks */}
              <div className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-3.5 space-y-2">
                <p className="text-xs font-medium text-[var(--gp-muted)]">Subtasks & Checklist</p>
                {(editingTask.subtasks || []).map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 text-xs">
                    <span>{s.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingTask({
                          ...editingTask,
                          subtasks: (editingTask.subtasks || []).filter((item) => item.id !== s.id),
                        })
                      }
                      className="text-[var(--gp-muted)] hover:text-rose-600"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    placeholder="Add subtask..."
                    className="flex-1 rounded-lg border border-[var(--gp-border)] bg-[var(--gp-surface)] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubtaskInModal}
                    className="px-3 py-1.5 rounded-lg border border-[var(--gp-border)] text-xs font-medium"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Attachment
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={editingTask.attachmentName || ''}
                    onChange={(e) =>
                      setEditingTask({ ...editingTask, attachmentName: e.target.value })
                    }
                    placeholder="Attachment name or upload file"
                    className="flex-1 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                  <label className="px-3 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs font-medium cursor-pointer">
                    {uploadingFile ? 'Uploading...' : 'Attach'}
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => void handleAttachmentUpload(e)}
                    />
                  </label>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--gp-accent)' }}
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this task?"
        description={`Are you sure you want to remove "${deleteTarget?.title}"?`}
        confirmLabel="Delete Task"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void removeTask(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
