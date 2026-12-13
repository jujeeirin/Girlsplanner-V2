import React, { useState } from 'react';
import { Archive, CalendarPlus, Check, Copy, X } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';

interface YearManagerModalProps {
  open: boolean;
  onClose: () => void;
}

export const YearManagerModal: React.FC<YearManagerModalProps> = ({ open, onClose }) => {
  const { years, activeYear, dataset, switchYear, createNewYear, toggleArchiveYear } = usePlanner();
  const [tab, setTab] = useState<'switch' | 'create'>('switch');
  const nextDefaultYear =
    years.length > 0 ? Math.max(...years.map((y) => y.year)) + 1 : new Date().getFullYear() + 1;

  const [newYearNum, setNewYearNum] = useState(nextDefaultYear);
  const [title, setTitle] = useState(`${nextDefaultYear} — Year of Intention`);
  const [themeWord, setThemeWord] = useState('Flourish');
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>([]);
  const [selectedHabitIds, setSelectedHabitIds] = useState<string[]>([]);
  const [includeStarterMilestones, setIncludeStarterMilestones] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const toggleGoal = (id: string) => {
    setSelectedGoalIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleHabit = (id: string) => {
    setSelectedHabitIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createNewYear({
        year: Number(newYearNum),
        title,
        themeWord,
        copyGoalIds: selectedGoalIds,
        copyHabitIds: selectedHabitIds,
        includeStarterMilestones,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create planning year.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--gp-border)]">
          <div>
            <h2 className="font-display text-2xl font-semibold">Annual Planning & Years</h2>
            <p className="text-xs text-[var(--gp-muted)] mt-0.5">
              Previous years remain safely preserved whenever you begin a new year.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-1 p-1 rounded-xl bg-[var(--gp-secondary)]/50 w-fit">
          <button
            type="button"
            onClick={() => setTab('switch')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tab === 'switch'
                ? 'bg-[var(--gp-surface)] text-[var(--gp-text)] shadow-xs'
                : 'text-[var(--gp-muted)] hover:text-[var(--gp-text)]'
            }`}
          >
            Your Years ({years.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tab === 'create'
                ? 'bg-[var(--gp-surface)] text-[var(--gp-text)] shadow-xs'
                : 'text-[var(--gp-muted)] hover:text-[var(--gp-text)]'
            }`}
          >
            Create New Year
          </button>
        </div>

        {tab === 'switch' ? (
          <div className="mt-5 space-y-3">
            {years.map((y) => {
              const isActive = activeYear?.id === y.id;
              return (
                <div
                  key={y.id}
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition-colors ${
                    isActive
                      ? 'border-[var(--gp-accent)] bg-[var(--gp-secondary)]/30'
                      : 'border-[var(--gp-border)] bg-[var(--gp-bg)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-lg font-semibold tabular-nums">{y.year}</span>
                      <span className="text-xs text-[var(--gp-muted)]">·</span>
                      <span className="text-sm font-medium">{y.title}</span>
                    </div>
                    <p className="text-xs text-[var(--gp-muted)] mt-0.5">
                      Theme: {y.themeWord || 'Purpose'} · Status: {y.status === 'archived' ? 'Archived' : 'Active'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleArchiveYear(y.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--gp-border)] px-3 py-1.5 text-xs font-medium text-[var(--gp-muted)] hover:text-[var(--gp-text)]"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      {y.status === 'archived' ? 'Unarchive' : 'Archive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void switchYear(y.id);
                        onClose();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-opacity ${
                        isActive
                          ? 'bg-[var(--gp-secondary)] text-[var(--gp-text)]'
                          : 'text-white hover:opacity-90'
                      }`}
                      style={!isActive ? { backgroundColor: 'var(--gp-accent)' } : undefined}
                    >
                      {isActive && <Check className="h-3.5 w-3.5" />}
                      {isActive ? 'Selected' : 'Open Year'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <form onSubmit={handleCreate} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">Year</label>
                <input
                  type="number"
                  min={2020}
                  max={2100}
                  required
                  value={newYearNum}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setNewYearNum(val);
                    setTitle(`${val} — Year of Intention`);
                  }}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm tabular-nums outline-none focus:border-[var(--gp-accent)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Planning Year Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                Word of the Year
              </label>
              <input
                type="text"
                value={themeWord}
                onChange={(e) => setThemeWord(e.target.value)}
                placeholder="e.g., Clarity, Radiance, Balance"
                className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={includeStarterMilestones}
                onChange={(e) => setIncludeStarterMilestones(e.target.checked)}
                className="rounded border-[var(--gp-border)]"
              />
              <span>Include quarterly milestone template (Q1–Q4 checkpoints)</span>
            </label>

            {dataset.goals.length > 0 && (
              <div className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--gp-muted)] mb-2">
                  <Copy className="h-3.5 w-3.5" />
                  <span>Carry over selected goals from {activeYear?.year} (reset to 0%)</span>
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1.5">
                  {dataset.goals.map((g) => (
                    <label key={g.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedGoalIds.includes(g.id)}
                        onChange={() => toggleGoal(g.id)}
                      />
                      <span className="truncate">{g.title}</span>
                      <span className="text-[var(--gp-muted)]">({g.category})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {dataset.habits.length > 0 && (
              <div className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--gp-muted)] mb-2">
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy habits from {activeYear?.year}</span>
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1.5">
                  {dataset.habits.map((h) => (
                    <label key={h.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedHabitIds.includes(h.id)}
                        onChange={() => toggleHabit(h.id)}
                      />
                      <span className="truncate">{h.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-white"
                style={{ backgroundColor: 'var(--gp-accent)' }}
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                {busy ? 'Creating Year...' : `Create ${newYearNum}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
