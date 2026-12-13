import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  Leaf,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { LIFE_CATEGORIES, SHORT_MONTH_NAMES } from '../constants/themes';
import { usePlanner } from '../context/PlannerContext';
import { makeId } from '../services/firestoreService';
import { HabitItem, LifeCategory } from '../types/planner';
import { ConfirmDialog } from './ConfirmDialog';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Sparkles,
  Heart,
  BookOpen,
  Droplets,
  Sun,
  Moon,
  Dumbbell,
  Leaf,
};

const ICON_NAMES = Object.keys(ICON_MAP);

function formatYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getStreaks(
  habitId: string,
  logs: Array<{ habitId: string; date: string; completed: boolean }>
): { current: number; longest: number } {
  const dates = logs
    .filter((l) => l.habitId === habitId && l.completed)
    .map((l) => l.date)
    .sort();
  const doneSet = new Set(dates);

  let current = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const iso = formatYMD(cursor);
    if (doneSet.has(iso)) {
      current++;
    } else if (i > 0) {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }

  let longest = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const d of dates) {
    const t = new Date(`${d}T00:00:00Z`).getTime();
    if (prevTime !== null && t - prevTime === 86400000) {
      run++;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prevTime = t;
  }

  return { current, longest };
}

export const HabitsView: React.FC = () => {
  const {
    account,
    activeYear,
    dataset,
    user,
    upsertHabit,
    removeHabit,
    toggleHabitLog,
  } = usePlanner();

  const [viewTab, setViewTab] = useState<'weekly' | 'monthly' | 'annual'>('weekly');
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [isNewHabit, setIsNewHabit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HabitItem | null>(null);

  const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
  const yearId = activeYear?.id || String(new Date().getFullYear());
  const today = formatYMD(new Date());

  const activeHabits = useMemo(
    () => dataset.habits.filter((h) => !h.archived),
    [dataset.habits]
  );

  // Last 7 days for weekly grid
  const weekDates = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return {
        ymd: formatYMD(d),
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
      };
    });
  }, []);

  // Current month dates
  const monthDates = useMemo(() => {
    const now = new Date();
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), i + 1);
      return { ymd: formatYMD(d), dayNum: i + 1 };
    });
  }, []);

  // Annual stats & heatmap (last 24 weeks = 168 days for clean responsive display + full year count)
  const heatmapDays = useMemo(() => {
    const days: Array<{ ymd: string; count: number }> = [];
    const cursor = new Date();
    cursor.setDate(cursor.getDate() - 167);
    for (let i = 0; i < 168; i++) {
      const ymd = formatYMD(cursor);
      const count = dataset.habitLogs.filter((l) => l.date === ymd && l.completed).length;
      days.push({ ymd, count });
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  }, [dataset.habitLogs]);

  const annualStats = useMemo(() => {
    const totalDone = dataset.habitLogs.filter((l) => l.completed).length;
    const todayDone = activeHabits.filter((h) =>
      dataset.habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
    ).length;
    const bestStreak = activeHabits.reduce(
      (max, h) => Math.max(max, getStreaks(h.id, dataset.habitLogs).longest),
      0
    );
    const currentBest = activeHabits.reduce(
      (max, h) => Math.max(max, getStreaks(h.id, dataset.habitLogs).current),
      0
    );
    const possible7 = activeHabits.reduce((s, h) => s + (h.targetFrequency || 7), 0);
    const done7 = dataset.habitLogs.filter(
      (l) => l.completed && weekDates.some((w) => w.ymd === l.date)
    ).length;
    const rate = possible7 > 0 ? Math.min(100, Math.round((done7 / possible7) * 100)) : 0;
    return { totalDone, todayDone, bestStreak, currentBest, rate };
  }, [dataset.habitLogs, activeHabits, today, weekDates]);

  const openCreateModal = () => {
    setIsNewHabit(true);
    setEditingHabit({
      id: makeId('hab'),
      ownerId,
      yearId,
      title: '',
      category: 'Health & Fitness',
      color: account?.preferences.primaryColor || '#E9AFC8',
      icon: 'Sparkles',
      scheduleType: 'daily',
      customDays: [0, 1, 2, 3, 4, 5, 6],
      targetFrequency: 7,
      archived: false,
    });
  };

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHabit || !editingHabit.title.trim()) return;
    await upsertHabit({ ...editingHabit, title: editingHabit.title.trim() }, isNewHabit);
    setEditingHabit(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Habit Tracker</h1>
          <p className="text-sm text-[var(--gp-muted)] mt-0.5">
            Build calm daily rituals, track streaks, and link habits to your annual goals
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white w-fit"
          style={{ backgroundColor: 'var(--gp-accent)' }}
        >
          <Plus className="h-4 w-4" />
          New Habit
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4">
          <p className="text-xs text-[var(--gp-muted)]">Completed Today</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {annualStats.todayDone} / {activeHabits.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4">
          <p className="text-xs text-[var(--gp-muted)]">Weekly Completion</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {annualStats.rate}%
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4">
          <p className="text-xs text-[var(--gp-muted)]">Current Streak</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {annualStats.currentBest}d
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4">
          <p className="text-xs text-[var(--gp-muted)]">Longest Streak</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {annualStats.bestStreak}d
          </p>
        </div>
      </div>

      {/* View Switcher */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--gp-secondary)]/50 w-fit">
        {(
          [
            ['weekly', 'Daily & Weekly Grid'],
            ['monthly', 'Monthly Calendar'],
            ['annual', 'Annual Consistency Heatmap'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setViewTab(id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              viewTab === id
                ? 'bg-[var(--gp-surface)] text-[var(--gp-text)] shadow-xs'
                : 'text-[var(--gp-muted)] hover:text-[var(--gp-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeHabits.length === 0 ? (
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-12 text-center">
          <h3 className="font-display text-2xl font-semibold">Start your first mindful habit</h3>
          <p className="mt-1.5 text-sm text-[var(--gp-muted)]">
            Track hydration, morning pages, workouts, or study sessions with visual streaks.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            <Plus className="h-4 w-4" />
            Create Habit
          </button>
        </div>
      ) : (
        <>
          {viewTab === 'weekly' && (
            <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs text-[var(--gp-muted)]">
                    <th className="py-3.5 px-5 font-medium">Habit</th>
                    {weekDates.map((d) => (
                      <th key={d.ymd} className="py-3.5 px-2 text-center font-medium">
                        <div>{d.label}</div>
                        <div className="text-[11px] tabular-nums">{d.dayNum}</div>
                      </th>
                    ))}
                    <th className="py-3.5 px-4 text-right font-medium">Streak</th>
                    <th className="py-3.5 px-4 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--gp-border)]">
                  {activeHabits.map((habit) => {
                    const IconComp = ICON_MAP[habit.icon] || Sparkles;
                    const streaks = getStreaks(habit.id, dataset.habitLogs);
                    const linkedGoal = dataset.goals.find((g) => g.id === habit.goalId);
                    return (
                      <tr key={habit.id} className="hover:bg-[var(--gp-secondary)]/15">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                              style={{ backgroundColor: habit.color }}
                            >
                              <IconComp className="h-4 w-4" />
                            </span>
                            <div>
                              <p className="text-sm font-medium">{habit.title}</p>
                              <p className="text-[11px] text-[var(--gp-muted)]">
                                {habit.category} · {habit.targetFrequency}d/wk
                                {linkedGoal ? ` · ${linkedGoal.title}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        {weekDates.map((d) => {
                          const done = dataset.habitLogs.some(
                            (l) => l.habitId === habit.id && l.date === d.ymd && l.completed
                          );
                          return (
                            <td key={d.ymd} className="py-3.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => void toggleHabitLog(habit.id, d.ymd)}
                                className={`mx-auto flex h-8 w-8 items-center justify-center rounded-xl border transition-transform active:scale-95 ${
                                  done
                                    ? 'border-transparent text-white'
                                    : 'border-[var(--gp-border)] bg-[var(--gp-bg)] hover:border-[var(--gp-accent)]'
                                }`}
                                style={done ? { backgroundColor: habit.color } : undefined}
                                aria-label={`Toggle ${habit.title} on ${d.ymd}`}
                              >
                                {done && <Check className="h-4 w-4" />}
                              </button>
                            </td>
                          );
                        })}
                        <td className="py-3.5 px-4 text-right text-xs tabular-nums">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Flame className="h-3.5 w-3.5 text-amber-600" />
                            {streaks.current}d
                          </span>
                          <p className="text-[11px] text-[var(--gp-muted)]">Best {streaks.longest}d</p>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewHabit(false);
                                setEditingHabit(habit);
                              }}
                              className="px-2 py-1 rounded-lg text-xs text-[var(--gp-muted)] hover:text-[var(--gp-text)]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(habit)}
                              className="p-1.5 rounded-lg text-[var(--gp-muted)] hover:text-rose-600"
                              aria-label="Delete habit"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {viewTab === 'monthly' && (
            <div className="space-y-4">
              {activeHabits.map((habit) => {
                const doneCount = monthDates.filter((d) =>
                  dataset.habitLogs.some(
                    (l) => l.habitId === habit.id && l.date === d.ymd && l.completed
                  )
                ).length;
                const pct = Math.round((doneCount / monthDates.length) * 100);
                return (
                  <div
                    key={habit.id}
                    className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-5"
                  >
                    <div className="flex items-center justify-between gap-4 mb-3">
                      <div>
                        <h3 className="font-editorial text-lg font-semibold">{habit.title}</h3>
                        <p className="text-xs text-[var(--gp-muted)] tabular-nums">
                          {SHORT_MONTH_NAMES[new Date().getMonth()]} · {doneCount} / {monthDates.length} days ({pct}%)
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-7 sm:grid-cols-11 md:grid-cols-16 gap-1.5">
                      {monthDates.map((d) => {
                        const done = dataset.habitLogs.some(
                          (l) => l.habitId === habit.id && l.date === d.ymd && l.completed
                        );
                        return (
                          <button
                            key={d.ymd}
                            type="button"
                            onClick={() => void toggleHabitLog(habit.id, d.ymd)}
                            className={`h-8 rounded-lg border text-xs tabular-nums transition-colors ${
                              done
                                ? 'border-transparent text-white font-semibold'
                                : 'border-[var(--gp-border)] bg-[var(--gp-bg)] text-[var(--gp-muted)]'
                            }`}
                            style={done ? { backgroundColor: habit.color } : undefined}
                          >
                            {d.dayNum}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewTab === 'annual' && (
            <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold">
                    Annual Consistency Heatmap
                  </h2>
                  <p className="text-xs text-[var(--gp-muted)] mt-0.5 tabular-nums">
                    {annualStats.totalDone} total habit check-ins recorded in {activeYear?.year}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="grid grid-flow-col grid-rows-7 gap-1.5 w-fit">
                  {heatmapDays.map((cell) => {
                    const intensity =
                      cell.count === 0
                        ? 0.1
                        : cell.count === 1
                          ? 0.35
                          : cell.count === 2
                            ? 0.65
                            : 1;
                    return (
                      <div
                        key={cell.ymd}
                        title={`${cell.ymd}: ${cell.count} completed`}
                        className="h-3.5 w-3.5 rounded-[3px] border border-[var(--gp-border)]/50"
                        style={{
                          backgroundColor:
                            cell.count === 0 ? 'var(--gp-bg)' : 'var(--gp-accent)',
                          opacity: cell.count === 0 ? 1 : intensity,
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--gp-border)] grid grid-cols-1 sm:grid-cols-3 gap-4">
                {activeHabits.map((h) => {
                  const total = dataset.habitLogs.filter(
                    (l) => l.habitId === h.id && l.completed
                  ).length;
                  const s = getStreaks(h.id, dataset.habitLogs);
                  return (
                    <div
                      key={h.id}
                      className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-4"
                    >
                      <p className="text-sm font-medium">{h.title}</p>
                      <p className="mt-1 text-xs text-[var(--gp-muted)] tabular-nums">
                        {total} check-ins · Current {s.current}d · Longest {s.longest}d
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Habit Editor Modal */}
      {editingHabit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--gp-border)]">
              <h2 className="font-display text-2xl font-semibold">
                {isNewHabit ? 'Create Habit' : 'Edit Habit'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingHabit(null)}
                className="rounded-lg p-1.5 text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveHabit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Habit Name
                </label>
                <input
                  type="text"
                  required
                  value={editingHabit.title}
                  onChange={(e) => setEditingHabit({ ...editingHabit, title: e.target.value })}
                  placeholder="e.g., 20-minute morning walk"
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Category
                  </label>
                  <select
                    value={editingHabit.category}
                    onChange={(e) =>
                      setEditingHabit({
                        ...editingHabit,
                        category: e.target.value as LifeCategory,
                      })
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
                    Schedule
                  </label>
                  <select
                    value={editingHabit.scheduleType}
                    onChange={(e) =>
                      setEditingHabit({
                        ...editingHabit,
                        scheduleType: e.target.value as HabitItem['scheduleType'],
                      })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="custom">Custom Days</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Target Days / Week
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={editingHabit.targetFrequency}
                    onChange={(e) =>
                      setEditingHabit({
                        ...editingHabit,
                        targetFrequency: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Accent Color
                  </label>
                  <input
                    type="color"
                    value={editingHabit.color}
                    onChange={(e) => setEditingHabit({ ...editingHabit, color: e.target.value })}
                    className="h-9 w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-1 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1.5">
                  Icon
                </label>
                <div className="flex flex-wrap gap-2">
                  {ICON_NAMES.map((name) => {
                    const IconComp = ICON_MAP[name];
                    const selected = editingHabit.icon === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setEditingHabit({ ...editingHabit, icon: name })}
                        className={`p-2 rounded-xl border ${
                          selected
                            ? 'border-[var(--gp-accent)] bg-[var(--gp-secondary)]/60'
                            : 'border-[var(--gp-border)] bg-[var(--gp-bg)]'
                        }`}
                        aria-label={name}
                      >
                        <IconComp className="h-4 w-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Link to Goal (optional)
                </label>
                <select
                  value={editingHabit.goalId || ''}
                  onChange={(e) =>
                    setEditingHabit({ ...editingHabit, goalId: e.target.value || undefined })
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

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingHabit(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--gp-accent)' }}
                >
                  Save Habit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this habit?"
        description={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Habit"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void removeHabit(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
