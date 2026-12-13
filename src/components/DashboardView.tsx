import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Flame,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  DAILY_QUOTES,
  LIFE_CATEGORIES,
  MONTH_NAMES,
  SHORT_MONTH_NAMES,
} from '../constants/themes';
import { usePlanner } from '../context/PlannerContext';
import { makeId } from '../services/firestoreService';
import { LifeCategory, MonthlyMilestone, NavSection } from '../types/planner';

interface DashboardViewProps {
  onNavigate: (section: NavSection, filterCategory?: LifeCategory) => void;
  onOpenQuickAdd: (kind?: 'task' | 'goal' | 'event' | 'habit' | 'journal') => void;
  onOpenYearModal: () => void;
}

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function calcStreak(habitId: string, logs: Array<{ habitId: string; date: string; completed: boolean }>): number {
  const doneSet = new Set(
    logs.filter((l) => l.habitId === habitId && l.completed).map((l) => l.date)
  );
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
      cursor.getDate()
    ).padStart(2, '0')}`;
    if (doneSet.has(iso)) {
      streak++;
    } else if (i > 0) {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenQuickAdd,
  onOpenYearModal,
}) => {
  const {
    account,
    activeYear,
    dataset,
    user,
    upsertTask,
    upsertMilestone,
    toggleHabitLog,
  } = usePlanner();

  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');

  const today = getTodayIso();
  const currentMonth = new Date().getMonth() + 1;
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24)
  );
  const yearPacePct =
    activeYear && activeYear.year < now.getFullYear()
      ? 100
      : activeYear && activeYear.year > now.getFullYear()
        ? 0
        : Math.min(100, Math.round((dayOfYear / 365) * 100));

  const quote = DAILY_QUOTES[dayOfYear % DAILY_QUOTES.length];
  const greetingName = account?.displayName?.split(' ')[0] || 'Friend';
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Goal analytics
  const goalStats = useMemo(() => {
    const total = dataset.goals.length;
    const completed = dataset.goals.filter((g) => g.status === 'Completed').length;
    const delayed = dataset.goals.filter((g) => g.status === 'At Risk').length;
    const active = dataset.goals.filter(
      (g) => g.status === 'In Progress' || g.status === 'On Track'
    ).length;
    const avgPct =
      total > 0
        ? Math.round(
            dataset.goals.reduce((sum, g) => sum + (g.completionPercentage || 0), 0) / total
          )
        : 0;
    const behindSchedule = dataset.goals.filter(
      (g) =>
        g.status !== 'Completed' &&
        g.status !== 'Paused' &&
        (g.status === 'At Risk' || g.completionPercentage + 15 < yearPacePct)
    );
    return { total, completed, delayed, active, avgPct, behindSchedule };
  }, [dataset.goals, yearPacePct]);

  // Life Balance categories
  const categoryStats = useMemo(() => {
    return LIFE_CATEGORIES.map((cat) => {
      const catGoals = dataset.goals.filter((g) => g.category === cat);
      const pct =
        catGoals.length > 0
          ? Math.round(
              catGoals.reduce((s, g) => s + g.completionPercentage, 0) / catGoals.length
            )
          : 0;
      const color = account?.preferences.categoryColors?.[cat] || '#E9AFC8';
      return { category: cat, count: catGoals.length, pct, color };
    });
  }, [dataset.goals, account?.preferences.categoryColors]);

  // Today's tasks & overdue
  const taskSummary = useMemo(() => {
    const todays = dataset.tasks.filter(
      (t) => t.deadline === today || t.startDate === today
    );
    const overdue = dataset.tasks.filter(
      (t) => !t.completed && t.deadline && t.deadline < today
    );
    const upcoming = dataset.tasks
      .filter((t) => !t.completed && t.deadline && t.deadline > today)
      .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''))
      .slice(0, 4);
    const completedCount = dataset.tasks.filter((t) => t.completed).length;
    return { todays, overdue, upcoming, completedCount };
  }, [dataset.tasks, today]);

  // Habit Summary
  const habitSummary = useMemo(() => {
    const activeHabits = dataset.habits.filter((h) => !h.archived);
    const completedToday = activeHabits.filter((h) =>
      dataset.habitLogs.some((l) => l.habitId === h.id && l.date === today && l.completed)
    ).length;

    // Weekly progress (last 7 days)
    const last7Dates: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last7Dates.push(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`
      );
    }
    const weeklyDone = dataset.habitLogs.filter(
      (l) => l.completed && last7Dates.includes(l.date)
    ).length;
    const weeklyTarget = activeHabits.reduce((s, h) => s + (h.targetFrequency || 7), 0);
    const weeklyPct =
      weeklyTarget > 0 ? Math.min(100, Math.round((weeklyDone / weeklyTarget) * 100)) : 0;

    const bestStreak = activeHabits.reduce(
      (max, h) => Math.max(max, calcStreak(h.id, dataset.habitLogs)),
      0
    );

    return { activeHabits, completedToday, weeklyPct, bestStreak };
  }, [dataset.habits, dataset.habitLogs, today]);

  // Upcoming Events
  const upcomingEvents = useMemo(() => {
    return dataset.events
      .filter((e) => e.start.slice(0, 10) >= today)
      .sort((a, b) => a.start.localeCompare(b.start))
      .slice(0, 5);
  }, [dataset.events, today]);

  // Selected month details
  const selectedMonthItems = useMemo(() => {
    const monthStr = String(selectedMonth).padStart(2, '0');
    const prefix = `${activeYear?.year || now.getFullYear()}-${monthStr}`;
    const milestones = dataset.milestones.filter((m) => m.month === selectedMonth);
    const goals = dataset.goals.filter(
      (g) => (g.deadline || '').startsWith(prefix) || (g.startDate || '').startsWith(prefix)
    );
    const tasks = dataset.tasks.filter((t) => (t.deadline || '').startsWith(prefix));
    return { milestones, goals, tasks };
  }, [selectedMonth, activeYear?.year, dataset.milestones, dataset.goals, dataset.tasks, now]);

  const handleAddMonthMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestoneTitle.trim()) return;
    const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
    const yearId = activeYear?.id || String(now.getFullYear());
    const ms: MonthlyMilestone = {
      id: makeId('ms'),
      ownerId,
      yearId,
      month: selectedMonth,
      title: newMilestoneTitle.trim(),
      category: 'Personal Development',
      status: selectedMonth < currentMonth ? 'completed' : selectedMonth === currentMonth ? 'active' : 'upcoming',
      dueDate: `${yearId}-${String(selectedMonth).padStart(2, '0')}-28`,
    };
    await upsertMilestone(ms, true);
    setNewMilestoneTitle('');
  };

  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-8">
      {/* A. Welcome Section */}
      <section className="rounded-3xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--gp-muted)]">
              <span>{formattedDate}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenYearModal}
                className="font-medium underline underline-offset-2 hover:text-[var(--gp-text)]"
              >
                {activeYear?.title || `${now.getFullYear()} Planning Year`}
              </button>
              {activeYear?.themeWord && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Word: {activeYear.themeWord}</span>
                </>
              )}
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              {greeting}, {greetingName}
            </h1>
            <p className="mt-3 font-editorial text-lg italic text-[var(--gp-muted)]">
              “{quote.text}” <span className="not-italic text-xs">— {quote.author}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenYearModal}
              className="px-4 py-2.5 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50 transition-colors whitespace-nowrap"
            >
              Switch Year
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('task')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap"
              style={{ backgroundColor: 'var(--gp-accent)' }}
            >
              <Plus className="h-4 w-4" />
              Quick Add
            </button>
          </div>
        </div>
      </section>

      {/* B. Annual Goal Overview + H. Yearly Progress Timeline */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold">Annual Goal Overview</h2>
              <p className="text-xs text-[var(--gp-muted)] mt-0.5">
                Overall trajectory for {activeYear?.year}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
              style={{ color: 'var(--gp-accent)' }}
            >
              Manage Goals
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[var(--gp-bg)] p-4 border border-[var(--gp-border)]">
              <p className="text-xs text-[var(--gp-muted)]">Total Goals</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
                {goalStats.total}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--gp-bg)] p-4 border border-[var(--gp-border)]">
              <p className="text-xs text-[var(--gp-muted)]">Completed</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                {goalStats.completed}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--gp-bg)] p-4 border border-[var(--gp-border)]">
              <p className="text-xs text-[var(--gp-muted)]">Active</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
                {goalStats.active}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--gp-bg)] p-4 border border-[var(--gp-border)]">
              <p className="text-xs text-[var(--gp-muted)]">At Risk / Delayed</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                {goalStats.delayed}
              </p>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium">Overall Annual Completion</span>
              <span className="font-semibold tabular-nums">{goalStats.avgPct}%</span>
            </div>
            <div className="h-3 w-full rounded-full bg-[var(--gp-secondary)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${goalStats.avgPct}%`,
                  backgroundColor: 'var(--gp-accent)',
                }}
              />
            </div>
          </div>
        </div>

        {/* H. Yearly Progress Timeline */}
        <div className="xl:col-span-5 rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold">Yearly Progress Timeline</h2>
              <TrendingUp className="h-4 w-4 text-[var(--gp-muted)]" />
            </div>
            <p className="text-xs text-[var(--gp-muted)] mt-0.5">
              Comparing calendar pace ({yearPacePct}%) against goal attainment ({goalStats.avgPct}%)
            </p>

            <div className="mt-5 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--gp-muted)]">Planned Calendar Pace</span>
                  <span className="tabular-nums font-medium">{yearPacePct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--gp-secondary)]/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--gp-muted)]/60"
                    style={{ width: `${yearPacePct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--gp-muted)]">Actual Goal Progress</span>
                  <span className="tabular-nums font-medium">{goalStats.avgPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--gp-secondary)]/70 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${goalStats.avgPct}%`, backgroundColor: 'var(--gp-accent)' }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--gp-border)]">
            {goalStats.behindSchedule.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {dataset.goals.length === 0
                    ? 'Add annual goals to begin tracking your yearly pace.'
                    : 'All active goals are keeping pace with your annual timeline.'}
                </span>
              </div>
            ) : (
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{goalStats.behindSchedule.length} goal(s) needing gentle attention:</span>
                </p>
                <ul className="mt-2 space-y-1">
                  {goalStats.behindSchedule.slice(0, 3).map((g) => (
                    <li key={g.id} className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2">{g.title}</span>
                      <span className="tabular-nums text-[var(--gp-muted)] shrink-0">
                        {g.completionPercentage}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* C. Life Balance Categories */}
      <section className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-2xl font-semibold">Life Balance Categories</h2>
            <p className="text-xs text-[var(--gp-muted)] mt-0.5">
              Eight pillars of a balanced year — click any category to view its goals
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categoryStats.map((cat) => (
            <button
              key={cat.category}
              type="button"
              onClick={() => onNavigate('goals', cat.category)}
              className="text-left rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-4 hover:border-[var(--gp-accent)] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium truncate">{cat.category}</span>
                <span className="text-xs tabular-nums font-semibold">{cat.pct}%</span>
              </div>
              <p className="mt-1 text-xs text-[var(--gp-muted)] tabular-nums">
                {cat.count} {cat.count === 1 ? 'goal' : 'goals'}
              </p>
              <div className="mt-3 h-2 w-full rounded-full bg-[var(--gp-secondary)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* D. Monthly Milestones (All 12 Months) */}
      <section className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-2xl font-semibold">Monthly Milestones</h2>
            <p className="text-xs text-[var(--gp-muted)] mt-0.5">
              Select a month to inspect its milestones, goals, and tasks
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-2.5">
          {SHORT_MONTH_NAMES.map((mName, idx) => {
            const monthNum = idx + 1;
            const monthMs = dataset.milestones.filter((m) => m.month === monthNum);
            const hasCompleted = monthMs.some((m) => m.status === 'completed');
            const hasActive = monthMs.some((m) => m.status === 'active');
            const hasDelayed = monthMs.some((m) => m.status === 'delayed');
            const isSelected = selectedMonth === monthNum;

            return (
              <button
                key={mName}
                type="button"
                onClick={() => setSelectedMonth(monthNum)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[var(--gp-accent)] bg-[var(--gp-secondary)]/55'
                    : 'border-[var(--gp-border)] bg-[var(--gp-bg)] hover:bg-[var(--gp-secondary)]/25'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">{mName}</span>
                  <span className="text-[11px] tabular-nums text-[var(--gp-muted)]">
                    {monthMs.length}
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-[var(--gp-muted)] truncate">
                  {hasDelayed
                    ? 'Delayed'
                    : hasActive
                      ? 'Active'
                      : hasCompleted
                        ? 'Completed'
                        : monthMs.length > 0
                          ? 'Upcoming'
                          : 'Open'}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-6 pt-5 border-t border-[var(--gp-border)] grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <h3 className="font-editorial text-xl font-semibold">
              {MONTH_NAMES[selectedMonth - 1]} {activeYear?.year} Highlights
            </h3>
            {selectedMonthItems.milestones.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--gp-muted)]">
                No milestones recorded for {MONTH_NAMES[selectedMonth - 1]} yet. Add one beside this panel.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {selectedMonthItems.milestones.map((ms) => (
                  <div
                    key={ms.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-4 py-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void upsertMilestone(
                          {
                            ...ms,
                            status: ms.status === 'completed' ? 'active' : 'completed',
                          },
                          false
                        )
                      }
                      className="flex items-center gap-3 text-left min-w-0"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          ms.status === 'completed'
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-[var(--gp-border)] bg-[var(--gp-surface)]'
                        }`}
                      >
                        {ms.status === 'completed' && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          ms.status === 'completed' ? 'line-through text-[var(--gp-muted)]' : ''
                        }`}
                      >
                        {ms.title}
                      </span>
                    </button>
                    <span className="text-xs text-[var(--gp-muted)] capitalize shrink-0">
                      {ms.status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {(selectedMonthItems.goals.length > 0 || selectedMonthItems.tasks.length > 0) && (
              <div className="mt-4 text-xs text-[var(--gp-muted)] flex flex-wrap gap-3">
                <span>
                  {selectedMonthItems.goals.length} goal(s) targeting {SHORT_MONTH_NAMES[selectedMonth - 1]}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {selectedMonthItems.tasks.length} task(s) scheduled in {SHORT_MONTH_NAMES[selectedMonth - 1]}
                </span>
              </div>
            )}
          </div>

          <form onSubmit={handleAddMonthMilestone} className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-4">
            <div>
              <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1.5">
                Add Milestone for {MONTH_NAMES[selectedMonth - 1]}
              </label>
              <input
                type="text"
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                placeholder="e.g., Complete Q2 reading challenge"
                className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-surface)] px-3.5 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
              />
            </div>
            <button
              type="submit"
              className="mt-3 w-full rounded-xl py-2 text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--gp-accent)' }}
            >
              Save Milestone
            </button>
          </form>
        </div>
      </section>

      {/* E. Today's Focus, F. Habit Summary, G. Upcoming Events */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* E. Today's Focus */}
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold">Today’s Focus</h2>
              <p className="text-xs text-[var(--gp-muted)] tabular-nums">
                {taskSummary.completedCount} completed overall
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium hover:underline"
              style={{ color: 'var(--gp-accent)' }}
            >
              All Tasks
            </button>
          </div>

          {taskSummary.todays.length === 0 && taskSummary.upcoming.length === 0 ? (
            <div className="py-6 text-center">
              <Target className="h-6 w-6 mx-auto text-[var(--gp-muted)]" />
              <p className="mt-2 text-xs text-[var(--gp-muted)]">No tasks due today.</p>
              <button
                type="button"
                onClick={() => onOpenQuickAdd('task')}
                className="mt-3 text-xs font-medium underline"
                style={{ color: 'var(--gp-accent)' }}
              >
                Add a focus task
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {(taskSummary.todays.length > 0 ? taskSummary.todays : taskSummary.upcoming).map((t) => (
                <div
                  key={t.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      void upsertTask(
                        {
                          ...t,
                          completed: !t.completed,
                          completedAt: !t.completed ? new Date().toISOString() : undefined,
                        },
                        false
                      )
                    }
                    className="flex items-start gap-2.5 text-left min-w-0"
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        t.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-[var(--gp-border)] bg-[var(--gp-surface)]'
                      }`}
                    >
                      {t.completed && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-sm truncate ${t.completed ? 'line-through text-[var(--gp-muted)]' : ''}`}>
                        {t.title}
                      </p>
                      <p className="text-[11px] text-[var(--gp-muted)] mt-0.5">
                        {t.priority} · {t.deadline || 'No due date'}
                      </p>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* F. Habit Summary */}
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold">Habit Summary</h2>
              <p className="text-xs text-[var(--gp-muted)] tabular-nums">
                {habitSummary.completedToday}/{habitSummary.activeHabits.length} today · {habitSummary.weeklyPct}% weekly
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300 tabular-nums">
              <Flame className="h-3.5 w-3.5" />
              {habitSummary.bestStreak}d streak
            </span>
          </div>

          {habitSummary.activeHabits.length === 0 ? (
            <div className="py-6 text-center">
              <Sparkles className="h-6 w-6 mx-auto text-[var(--gp-muted)]" />
              <p className="mt-2 text-xs text-[var(--gp-muted)]">No habits tracked yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="mt-3 text-xs font-medium underline"
                style={{ color: 'var(--gp-accent)' }}
              >
                Create your first habit
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {habitSummary.activeHabits.slice(0, 5).map((h) => {
                const doneToday = dataset.habitLogs.some(
                  (l) => l.habitId === h.id && l.date === today && l.completed
                );
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => void toggleHabitLog(h.id, today)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-3 text-left hover:border-[var(--gp-accent)] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          doneToday ? 'text-white border-transparent' : 'border-[var(--gp-border)] bg-[var(--gp-surface)]'
                        }`}
                        style={doneToday ? { backgroundColor: h.color } : undefined}
                      >
                        {doneToday && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span className="text-sm truncate">{h.title}</span>
                    </div>
                    <span className="text-[11px] tabular-nums text-[var(--gp-muted)] shrink-0">
                      {calcStreak(h.id, dataset.habitLogs)}d
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* G. Upcoming Events & Reminders */}
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold">Upcoming Events</h2>
              <p className="text-xs text-[var(--gp-muted)] tabular-nums">
                {taskSummary.overdue.length} overdue task(s)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-medium hover:underline"
              style={{ color: 'var(--gp-accent)' }}
            >
              Open Calendar
            </button>
          </div>

          {taskSummary.overdue.length > 0 && (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              {taskSummary.overdue.length} overdue task(s) need rescheduling in My Tasks.
            </div>
          )}

          {upcomingEvents.length === 0 ? (
            <div className="py-6 text-center">
              <Calendar className="h-6 w-6 mx-auto text-[var(--gp-muted)]" />
              <p className="mt-2 text-xs text-[var(--gp-muted)]">No upcoming events scheduled.</p>
              <button
                type="button"
                onClick={() => onOpenQuickAdd('event')}
                className="mt-3 text-xs font-medium underline"
                style={{ color: 'var(--gp-accent)' }}
              >
                Schedule an event
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{ev.title}</p>
                    <p className="text-[11px] text-[var(--gp-muted)] mt-0.5 tabular-nums">
                      {ev.allDay
                        ? `${ev.start.slice(0, 10)} · All day`
                        : `${ev.start.slice(0, 10)} · ${ev.start.slice(11, 16)}`}
                    </p>
                  </div>
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0 mt-1.5"
                    style={{ backgroundColor: ev.color }}
                    aria-hidden="true"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
