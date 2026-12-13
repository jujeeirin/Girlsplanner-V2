import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { LIFE_CATEGORIES } from '../constants/themes';
import { usePlanner } from '../context/PlannerContext';
import { makeId, uploadPlannerImage } from '../services/firestoreService';
import {
  AnnualGoal,
  GoalMilestoneItem,
  GoalStatus,
  LifeCategory,
  PriorityLevel,
} from '../types/planner';
import { ConfirmDialog } from './ConfirmDialog';

interface GoalsViewProps {
  initialCategoryFilter?: LifeCategory | 'All';
}

const GOAL_STATUSES: GoalStatus[] = [
  'Not Started',
  'In Progress',
  'On Track',
  'At Risk',
  'Completed',
  'Paused',
];

const PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Urgent'];

export const GoalsView: React.FC<GoalsViewProps> = ({ initialCategoryFilter = 'All' }) => {
  const {
    account,
    activeYear,
    dataset,
    isDemoMode,
    user,
    upsertGoal,
    removeGoal,
  } = usePlanner();

  const [categoryFilter, setCategoryFilter] = useState<LifeCategory | 'All'>(initialCategoryFilter);
  const [statusFilter, setStatusFilter] = useState<GoalStatus | 'All'>('All');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingGoal, setEditingGoal] = useState<AnnualGoal | null>(null);
  const [isNewGoal, setIsNewGoal] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnnualGoal | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newMilestoneLevel, setNewMilestoneLevel] = useState<'Quarterly' | 'Monthly' | 'Weekly'>('Quarterly');
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');

  const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
  const yearId = activeYear?.id || String(new Date().getFullYear());

  const filteredGoals = useMemo(() => {
    return dataset.goals.filter((g) => {
      if (categoryFilter !== 'All' && g.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && g.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && g.priority !== priorityFilter) return false;
      if (
        searchQuery.trim() &&
        !g.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !(g.description || '').toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [dataset.goals, categoryFilter, statusFilter, priorityFilter, searchQuery]);

  const activeDetailGoal = useMemo(
    () => dataset.goals.find((g) => g.id === selectedGoalId) || filteredGoals[0] || null,
    [dataset.goals, selectedGoalId, filteredGoals]
  );

  const openCreateModal = () => {
    setIsNewGoal(true);
    setEditingGoal({
      id: makeId('goal'),
      ownerId,
      yearId,
      title: '',
      description: '',
      category: categoryFilter === 'All' ? 'Personal Development' : categoryFilter,
      startDate: `${yearId}-01-01`,
      deadline: `${yearId}-12-31`,
      priority: 'Medium',
      status: 'In Progress',
      targetValue: 100,
      currentValue: 0,
      unit: '%',
      completionPercentage: 0,
      imageUrl: '',
      notes: '',
      milestones: [],
      progressHistory: [],
    });
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGoal || !editingGoal.title.trim()) return;
    const pct =
      editingGoal.targetValue > 0
        ? Math.min(100, Math.max(0, Math.round((editingGoal.currentValue / editingGoal.targetValue) * 100)))
        : editingGoal.completionPercentage;

    const historyEntry = {
      date: new Date().toISOString().slice(0, 10),
      value: editingGoal.currentValue,
      percentage: pct,
      note: isNewGoal ? 'Goal created' : 'Progress updated',
    };

    const nextHistory = [...(editingGoal.progressHistory || []), historyEntry].slice(-30);

    await upsertGoal(
      {
        ...editingGoal,
        title: editingGoal.title.trim(),
        completionPercentage: editingGoal.status === 'Completed' ? 100 : pct,
        progressHistory: nextHistory,
      },
      isNewGoal
    );
    setSelectedGoalId(editingGoal.id);
    setEditingGoal(null);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingGoal) return;
    setUploadingImage(true);
    try {
      if (!isDemoMode && user) {
        const url = await uploadPlannerImage(user.uid, 'goals', file);
        setEditingGoal({ ...editingGoal, imageUrl: url });
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string' && reader.result.length < 950) {
            setEditingGoal((prev) => (prev ? { ...prev, imageUrl: reader.result as string } : prev));
          }
        };
        reader.readAsDataURL(file);
      }
    } catch {
      // Fallback: prompt user to paste URL if Storage isn't enabled yet
    } finally {
      setUploadingImage(false);
    }
  };

  const handleProgressIncrement = async (goal: AnnualGoal, delta: number) => {
    const nextVal = Math.max(0, Math.min(goal.targetValue, goal.currentValue + delta));
    const nextPct =
      goal.targetValue > 0 ? Math.min(100, Math.round((nextVal / goal.targetValue) * 100)) : goal.completionPercentage;
    const nextStatus: GoalStatus = nextPct >= 100 ? 'Completed' : goal.status === 'Not Started' && nextVal > 0 ? 'In Progress' : goal.status;
    const nextHistory = [
      ...(goal.progressHistory || []),
      {
        date: new Date().toISOString().slice(0, 10),
        value: nextVal,
        percentage: nextPct,
      },
    ].slice(-30);
    await upsertGoal(
      {
        ...goal,
        currentValue: nextVal,
        completionPercentage: nextPct,
        status: nextStatus,
        progressHistory: nextHistory,
      },
      false
    );
  };

  const handleToggleMilestone = async (goal: AnnualGoal, msId: string) => {
    const nextMs = (goal.milestones || []).map((m) =>
      m.id === msId ? { ...m, completed: !m.completed } : m
    );
    await upsertGoal({ ...goal, milestones: nextMs }, false);
  };

  const handleAddMilestoneToGoal = async (e: React.FormEvent, goal: AnnualGoal) => {
    e.preventDefault();
    if (!newMilestoneTitle.trim()) return;
    const item: GoalMilestoneItem = {
      id: makeId('gm'),
      level: newMilestoneLevel,
      title: newMilestoneTitle.trim(),
      targetDate: goal.deadline || `${yearId}-12-31`,
      completed: false,
    };
    const nextMs = [...(goal.milestones || []), item].slice(0, 24);
    await upsertGoal({ ...goal, milestones: nextMs }, false);
    setNewMilestoneTitle('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">My Goals — {activeYear?.year}</h1>
          <p className="text-sm text-[var(--gp-muted)] mt-0.5">
            Annual Goal → Quarterly Milestone → Monthly Target → Weekly Action → Daily Task
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white shrink-0 w-fit"
          style={{ backgroundColor: 'var(--gp-accent)' }}
        >
          <Plus className="h-4 w-4" />
          New Annual Goal
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-[var(--gp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search goals..."
            className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] pl-9 pr-3 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as LifeCategory | 'All')}
          className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs font-medium outline-none"
        >
          <option value="All">All Categories</option>
          {LIFE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as GoalStatus | 'All')}
          className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs font-medium outline-none"
        >
          <option value="All">All Statuses</option>
          {GOAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as PriorityLevel | 'All')}
          className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs font-medium outline-none"
        >
          <option value="All">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Main Split Grid */}
      {filteredGoals.length === 0 ? (
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-12 text-center">
          <h3 className="font-display text-2xl font-semibold">No goals match your filters</h3>
          <p className="mt-1.5 text-sm text-[var(--gp-muted)]">
            Create an annual goal to start tracking milestones, linked tasks, and habits.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            <Plus className="h-4 w-4" />
            Create Your First Goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Goals List */}
          <div className="lg:col-span-7 space-y-4">
            {filteredGoals.map((goal) => {
              const catColor = account?.preferences.categoryColors?.[goal.category] || '#E9AFC8';
              const isSelected = activeDetailGoal?.id === goal.id;
              return (
                <div
                  key={goal.id}
                  onClick={() => setSelectedGoalId(goal.id)}
                  className={`cursor-pointer rounded-2xl border p-5 transition-colors ${
                    isSelected
                      ? 'border-[var(--gp-accent)] bg-[var(--gp-surface)]'
                      : 'border-[var(--gp-border)] bg-[var(--gp-surface)] hover:border-[var(--gp-primary)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--gp-muted)]">
                        <span className="font-medium" style={{ color: catColor }}>
                          {goal.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{goal.priority} Priority</span>
                        <span aria-hidden="true">·</span>
                        <span>{goal.status}</span>
                      </div>
                      <h3 className="mt-1 font-display text-xl font-semibold">{goal.title}</h3>
                      {goal.description && (
                        <p className="mt-1 text-sm text-[var(--gp-muted)] line-clamp-2">
                          {goal.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsNewGoal(false);
                          setEditingGoal(goal);
                        }}
                        className="p-2 rounded-lg text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50 hover:text-[var(--gp-text)]"
                        aria-label="Edit goal"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(goal);
                        }}
                        className="p-2 rounded-lg text-[var(--gp-muted)] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        aria-label="Delete goal"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[var(--gp-muted)] tabular-nums">
                        {goal.currentValue} / {goal.targetValue} {goal.unit || ''}
                      </span>
                      <span className="font-semibold tabular-nums">{goal.completionPercentage}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--gp-secondary)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${goal.completionPercentage}%`,
                          backgroundColor: catColor,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Goal Detail & Hierarchy */}
          {activeDetailGoal && (
            <div className="lg:col-span-5 rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 space-y-6">
              {activeDetailGoal.imageUrl && (
                <div className="h-44 w-full rounded-xl overflow-hidden bg-[var(--gp-secondary)]">
                  <img
                    src={activeDetailGoal.imageUrl}
                    alt={activeDetailGoal.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs text-[var(--gp-muted)]">
                  <span>{activeDetailGoal.category}</span>
                  <span>
                    {activeDetailGoal.startDate || '—'} → {activeDetailGoal.deadline || '—'}
                  </span>
                </div>
                <h2 className="mt-1 font-display text-2xl font-semibold">
                  {activeDetailGoal.title}
                </h2>
                {activeDetailGoal.notes && (
                  <p className="mt-2 text-sm text-[var(--gp-muted)] leading-relaxed">
                    {activeDetailGoal.notes}
                  </p>
                )}
              </div>

              {/* Quick Progress Controls */}
              <div className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium">Update Progress</span>
                  <span className="tabular-nums font-semibold">
                    {activeDetailGoal.currentValue} / {activeDetailGoal.targetValue} {activeDetailGoal.unit}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleProgressIncrement(activeDetailGoal, -1)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--gp-border)] bg-[var(--gp-surface)] text-xs font-medium"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleProgressIncrement(activeDetailGoal, 1)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--gp-border)] bg-[var(--gp-surface)] text-xs font-medium"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleProgressIncrement(
                        activeDetailGoal,
                        Math.max(1, Math.round(activeDetailGoal.targetValue * 0.1))
                      )
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white ml-auto"
                    style={{ backgroundColor: 'var(--gp-accent)' }}
                  >
                    +10% Milestone
                  </button>
                </div>
              </div>

              {/* Hierarchy Milestones */}
              <div>
                <h3 className="font-editorial text-lg font-semibold">
                  Goal Hierarchy (Quarterly / Monthly / Weekly)
                </h3>
                <div className="mt-3 space-y-2">
                  {(activeDetailGoal.milestones || []).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void handleToggleMilestone(activeDetailGoal, m.id)}
                      className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2.5 text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            m.completed ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-[var(--gp-border)]'
                          }`}
                        >
                          {m.completed && <Check className="h-3 w-3" />}
                        </span>
                        <span className={`text-xs truncate ${m.completed ? 'line-through text-[var(--gp-muted)]' : ''}`}>
                          {m.title}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--gp-muted)] shrink-0">{m.level}</span>
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => void handleAddMilestoneToGoal(e, activeDetailGoal)}
                  className="mt-3 flex gap-2"
                >
                  <select
                    value={newMilestoneLevel}
                    onChange={(e) =>
                      setNewMilestoneLevel(e.target.value as 'Quarterly' | 'Monthly' | 'Weekly')
                    }
                    className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-2.5 py-2 text-xs"
                  >
                    <option value="Quarterly">Quarterly</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Weekly">Weekly</option>
                  </select>
                  <input
                    type="text"
                    value={newMilestoneTitle}
                    onChange={(e) => setNewMilestoneTitle(e.target.value)}
                    placeholder="Add action milestone..."
                    className="flex-1 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl text-xs font-medium text-white shrink-0"
                    style={{ backgroundColor: 'var(--gp-accent)' }}
                  >
                    Add
                  </button>
                </form>
              </div>

              {/* Linked Tasks & Habits */}
              <div className="pt-4 border-t border-[var(--gp-border)] grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-medium text-[var(--gp-muted)] mb-1.5">Linked Tasks</p>
                  <p className="tabular-nums font-semibold">
                    {dataset.tasks.filter((t) => t.goalId === activeDetailGoal.id && t.completed).length} /{' '}
                    {dataset.tasks.filter((t) => t.goalId === activeDetailGoal.id).length} completed
                  </p>
                </div>
                <div>
                  <p className="font-medium text-[var(--gp-muted)] mb-1.5">Linked Habits</p>
                  <p className="tabular-nums font-semibold">
                    {dataset.habits.filter((h) => h.goalId === activeDetailGoal.id).length} active
                  </p>
                </div>
              </div>

              {/* Progress History */}
              {(activeDetailGoal.progressHistory || []).length > 0 && (
                <div className="pt-4 border-t border-[var(--gp-border)]">
                  <p className="text-xs font-medium text-[var(--gp-muted)] mb-2">Progress History</p>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {[...(activeDetailGoal.progressHistory || [])].reverse().map((pt, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="text-[var(--gp-muted)] tabular-nums">{pt.date}</span>
                        <span>{pt.note || 'Check-in'}</span>
                        <span className="font-medium tabular-nums">{pt.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Goal Editor Modal */}
      {editingGoal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--gp-border)]">
              <h2 className="font-display text-2xl font-semibold">
                {isNewGoal ? 'Create Annual Goal' : 'Edit Annual Goal'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingGoal(null)}
                className="rounded-lg p-1.5 text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Goal Title
                </label>
                <input
                  type="text"
                  required
                  value={editingGoal.title}
                  onChange={(e) => setEditingGoal({ ...editingGoal, title: e.target.value })}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingGoal.description || ''}
                  onChange={(e) => setEditingGoal({ ...editingGoal, description: e.target.value })}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Category
                  </label>
                  <select
                    value={editingGoal.category}
                    onChange={(e) =>
                      setEditingGoal({ ...editingGoal, category: e.target.value as LifeCategory })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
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
                    Status
                  </label>
                  <select
                    value={editingGoal.status}
                    onChange={(e) =>
                      setEditingGoal({ ...editingGoal, status: e.target.value as GoalStatus })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                  >
                    {GOAL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Priority
                  </label>
                  <select
                    value={editingGoal.priority}
                    onChange={(e) =>
                      setEditingGoal({ ...editingGoal, priority: e.target.value as PriorityLevel })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Current Value
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingGoal.currentValue}
                    onChange={(e) =>
                      setEditingGoal({ ...editingGoal, currentValue: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Target Value
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editingGoal.targetValue}
                    onChange={(e) =>
                      setEditingGoal({ ...editingGoal, targetValue: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={editingGoal.unit || ''}
                    onChange={(e) => setEditingGoal({ ...editingGoal, unit: e.target.value })}
                    placeholder="books, km, THB..."
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={editingGoal.startDate || ''}
                    onChange={(e) => setEditingGoal({ ...editingGoal, startDate: e.target.value })}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Target Deadline
                  </label>
                  <input
                    type="date"
                    value={editingGoal.deadline || ''}
                    onChange={(e) => setEditingGoal({ ...editingGoal, deadline: e.target.value })}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Reference Image (Upload or URL)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="url"
                    value={editingGoal.imageUrl || ''}
                    onChange={(e) => setEditingGoal({ ...editingGoal, imageUrl: e.target.value })}
                    placeholder="https://... or upload an image"
                    className="flex-1 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                  />
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs font-medium cursor-pointer hover:bg-[var(--gp-secondary)]/50">
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleImageFileChange(e)}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Notes & Action Plan
                </label>
                <textarea
                  rows={2}
                  value={editingGoal.notes || ''}
                  onChange={(e) => setEditingGoal({ ...editingGoal, notes: e.target.value })}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingGoal(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--gp-accent)' }}
                >
                  Save Goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this goal?"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title}"? Linked tasks and habits will remain intact.`}
        confirmLabel="Delete Goal"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void removeGoal(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
