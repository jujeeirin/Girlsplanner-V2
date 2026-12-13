import React, { useState } from 'react';
import { X } from 'lucide-react';
import { LIFE_CATEGORIES } from '../constants/themes';
import { usePlanner } from '../context/PlannerContext';
import { makeId } from '../services/firestoreService';
import { LifeCategory, PriorityLevel } from '../types/planner';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  defaultType?: 'task' | 'goal' | 'event' | 'habit' | 'journal';
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  open,
  onClose,
  defaultType = 'task',
}) => {
  const { account, activeYear, user, upsertTask, upsertGoal, upsertEvent, upsertHabit, upsertJournal } =
    usePlanner();

  const [kind, setKind] = useState<'task' | 'goal' | 'event' | 'habit' | 'journal'>(defaultType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LifeCategory>('Personal Development');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('09:00');
  const [targetValue, setTargetValue] = useState(10);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
  const yearId = activeYear?.id || String(new Date().getFullYear());

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (kind === 'task') {
        await upsertTask(
          {
            id: makeId('task'),
            ownerId,
            yearId,
            title: title.trim(),
            description: notes.trim(),
            startDate: date,
            deadline: date,
            priority,
            category,
            recurrence: 'none',
            completed: false,
            subtasks: [],
          },
          true
        );
      } else if (kind === 'goal') {
        await upsertGoal(
          {
            id: makeId('goal'),
            ownerId,
            yearId,
            title: title.trim(),
            description: notes.trim(),
            category,
            startDate: `${yearId}-01-01`,
            deadline: date || `${yearId}-12-31`,
            priority,
            status: 'In Progress',
            targetValue: Number(targetValue) || 100,
            currentValue: 0,
            unit: 'steps',
            completionPercentage: 0,
            milestones: [],
            progressHistory: [],
          },
          true
        );
      } else if (kind === 'event') {
        const startStr = `${date}T${time}`;
        const [hh, mm] = time.split(':').map(Number);
        const endHh = String((hh + 1) % 24).padStart(2, '0');
        const endStr = `${date}T${endHh}:${String(mm || 0).padStart(2, '0')}`;
        await upsertEvent(
          {
            id: makeId('ev'),
            ownerId,
            yearId,
            title: title.trim(),
            description: notes.trim(),
            start: startStr,
            end: endStr,
            allDay: false,
            timezone: account?.settings.timezone || 'Asia/Bangkok',
            category,
            color: account?.preferences.categoryColors[category] || '#E9AFC8',
            recurrence: 'none',
            reminderMinutes: 15,
            syncStatus: 'local',
          },
          true
        );
      } else if (kind === 'habit') {
        await upsertHabit(
          {
            id: makeId('hab'),
            ownerId,
            yearId,
            title: title.trim(),
            category,
            color: account?.preferences.categoryColors[category] || '#E9AFC8',
            icon: 'Sparkles',
            scheduleType: 'daily',
            customDays: [0, 1, 2, 3, 4, 5, 6],
            targetFrequency: 7,
            archived: false,
          },
          true
        );
      } else {
        await upsertJournal(
          {
            id: makeId('jrn'),
            ownerId,
            yearId,
            type: 'daily',
            title: title.trim(),
            date,
            content: notes.trim() || title.trim(),
            prompts: {},
            mood: 'Calm',
            tags: [],
          },
          true
        );
      }
      setTitle('');
      setNotes('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--gp-border)]">
          <h2 className="font-display text-2xl font-semibold">Quick Add</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1 p-1 rounded-xl bg-[var(--gp-secondary)]/50">
          {(['task', 'goal', 'event', 'habit', 'journal'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setKind(item)}
              className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                kind === item
                  ? 'bg-[var(--gp-surface)] text-[var(--gp-text)] shadow-xs'
                  : 'text-[var(--gp-muted)] hover:text-[var(--gp-text)]'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
              Title
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Enter ${kind} title...`}
              className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--gp-accent)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as LifeCategory)}
                className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
              >
                {LIFE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {(kind === 'task' || kind === 'goal') && (
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
                >
                  {(['Low', 'Medium', 'High', 'Urgent'] as PriorityLevel[]).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {kind === 'event' && (
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>
            )}

            {kind === 'goal' && (
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Target Value
                </label>
                <input
                  type="number"
                  min={1}
                  value={targetValue}
                  onChange={(e) => setTargetValue(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm tabular-nums outline-none focus:border-[var(--gp-accent)]"
                />
              </div>
            )}
          </div>

          {kind !== 'habit' && (
            <div>
              <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                {kind === 'goal' ? 'Target Deadline' : 'Date'}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
              />
            </div>
          )}

          {kind !== 'habit' && (
            <div>
              <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional context or reflection..."
                className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
              />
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
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--gp-accent)' }}
            >
              {saving ? 'Saving...' : `Add ${kind}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
