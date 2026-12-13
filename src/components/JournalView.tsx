import React, { useMemo, useState } from 'react';
import { BookOpen, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { makeId } from '../services/firestoreService';
import { JournalEntry } from '../types/planner';
import { ConfirmDialog } from './ConfirmDialog';

const REFLECTION_PROMPTS: Array<{ key: keyof NonNullable<JournalEntry['prompts']>; label: string }> = [
  { key: 'accomplished', label: 'What did I accomplish today?' },
  { key: 'learned', label: 'What did I learn?' },
  { key: 'improve', label: 'What could I improve?' },
  { key: 'grateful', label: 'What am I grateful for?' },
  { key: 'tomorrowFocus', label: 'What should I focus on tomorrow?' },
];

export const JournalView: React.FC = () => {
  const { account, activeYear, dataset, user, upsertJournal, removeJournal } = usePlanner();

  const [typeFilter, setTypeFilter] = useState<'all' | JournalEntry['type']>('all');
  const [search, setSearch] = useState('');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [isNewEntry, setIsNewEntry] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<JournalEntry | null>(null);

  const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
  const yearId = activeYear?.id || String(new Date().getFullYear());

  const filteredEntries = useMemo(() => {
    return dataset.journals
      .filter((entry) => {
        if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          const inTitle = entry.title.toLowerCase().includes(q);
          const inContent = entry.content.toLowerCase().includes(q);
          const inTags = (entry.tags || []).some((t) => t.toLowerCase().includes(q));
          if (!inTitle && !inContent && !inTags) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [dataset.journals, typeFilter, search]);

  const activeEntry = useMemo(
    () => dataset.journals.find((j) => j.id === selectedEntryId) || filteredEntries[0] || null,
    [dataset.journals, selectedEntryId, filteredEntries]
  );

  const openCreateModal = (defaultType: JournalEntry['type'] = 'daily') => {
    setIsNewEntry(true);
    setTagInput('');
    setEditingEntry({
      id: makeId('jrn'),
      ownerId,
      yearId,
      type: defaultType,
      title: '',
      date: new Date().toISOString().slice(0, 10),
      content: '',
      prompts: {
        accomplished: '',
        learned: '',
        improve: '',
        grateful: '',
        tomorrowFocus: '',
      },
      mood: 'Serene',
      tags: [],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry || !editingEntry.title.trim()) return;
    const tags = tagInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    const finalEntry: JournalEntry = {
      ...editingEntry,
      title: editingEntry.title.trim(),
      tags: tags.length > 0 ? tags : editingEntry.tags || [],
    };
    await upsertJournal(finalEntry, isNewEntry);
    setSelectedEntryId(finalEntry.id);
    setEditingEntry(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Notes & Journal</h1>
          <p className="text-sm text-[var(--gp-muted)] mt-0.5">
            Daily gratitude, weekly & monthly reflections, yearly reviews, and free-form notes
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal('daily')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white w-fit"
          style={{ backgroundColor: 'var(--gp-accent)' }}
        >
          <Plus className="h-4 w-4" />
          New Journal Entry
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--gp-secondary)]/50">
          {(
            [
              ['all', 'All'],
              ['daily', 'Daily'],
              ['weekly', 'Weekly'],
              ['monthly', 'Monthly'],
              ['yearly', 'Yearly Review'],
              ['note', 'Notes'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                typeFilter === id
                  ? 'bg-[var(--gp-surface)] text-[var(--gp-text)] shadow-xs'
                  : 'text-[var(--gp-muted)] hover:text-[var(--gp-text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="h-4 w-4 text-[var(--gp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reflections & tags..."
            className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-surface)] pl-9 pr-3 py-2 text-xs outline-none"
          />
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-12 text-center">
          <BookOpen className="h-8 w-8 mx-auto text-[var(--gp-muted)]" />
          <h3 className="mt-3 font-display text-2xl font-semibold">Begin your reflection archive</h3>
          <p className="mt-1.5 text-sm text-[var(--gp-muted)]">
            Capture what you accomplished, learned, and feel grateful for today.
          </p>
          <button
            type="button"
            onClick={() => openCreateModal('daily')}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            <Plus className="h-4 w-4" />
            Write First Entry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Entries List */}
          <div className="lg:col-span-5 space-y-3">
            {filteredEntries.map((entry) => {
              const isSelected = activeEntry?.id === entry.id;
              return (
                <div
                  key={entry.id}
                  onClick={() => setSelectedEntryId(entry.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-[var(--gp-accent)] bg-[var(--gp-surface)]'
                      : 'border-[var(--gp-border)] bg-[var(--gp-surface)] hover:border-[var(--gp-primary)]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-[var(--gp-muted)]">
                    <span className="capitalize">{entry.type}</span>
                    <span className="tabular-nums">{entry.date}</span>
                  </div>
                  <h3 className="mt-1 font-display text-xl font-semibold">{entry.title}</h3>
                  <p className="mt-1 text-xs text-[var(--gp-muted)] line-clamp-2">
                    {entry.content}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Reading / Detail Pane */}
          {activeEntry && (
            <div className="lg:col-span-7 rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 sm:p-8 space-y-6">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--gp-border)]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--gp-muted)]">
                    <span className="capitalize">{activeEntry.type} Entry</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{activeEntry.date}</span>
                    {activeEntry.mood && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Mood: {activeEntry.mood}</span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 font-display text-3xl font-semibold">{activeEntry.title}</h2>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewEntry(false);
                      setTagInput((activeEntry.tags || []).join(', '));
                      setEditingEntry(activeEntry);
                    }}
                    className="p-2 rounded-lg text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50"
                    aria-label="Edit entry"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(activeEntry)}
                    className="p-2 rounded-lg text-[var(--gp-muted)] hover:text-rose-600"
                    aria-label="Delete entry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="font-editorial text-lg leading-relaxed whitespace-pre-wrap">
                {activeEntry.content}
              </div>

              {activeEntry.prompts &&
                REFLECTION_PROMPTS.some((p) => activeEntry.prompts?.[p.key]) && (
                  <div className="space-y-4 pt-4 border-t border-[var(--gp-border)]">
                    <h3 className="font-editorial text-lg font-semibold">Guided Reflections</h3>
                    <div className="grid grid-cols-1 gap-3">
                      {REFLECTION_PROMPTS.map((p) => {
                        const ans = activeEntry.prompts?.[p.key];
                        if (!ans) return null;
                        return (
                          <div
                            key={p.key}
                            className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-4"
                          >
                            <p className="text-xs font-medium text-[var(--gp-muted)]">{p.label}</p>
                            <p className="mt-1 text-sm">{ans}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              {(activeEntry.goalId || (activeEntry.tags || []).length > 0) && (
                <div className="pt-4 border-t border-[var(--gp-border)] flex flex-wrap items-center gap-3 text-xs text-[var(--gp-muted)]">
                  {activeEntry.goalId && (
                    <span>
                      Linked Goal:{' '}
                      {dataset.goals.find((g) => g.id === activeEntry.goalId)?.title || 'Goal'}
                    </span>
                  )}
                  {(activeEntry.tags || []).length > 0 && (
                    <span>Tags: {(activeEntry.tags || []).join(' · ')}</span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Journal Editor Modal */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--gp-border)]">
              <h2 className="font-display text-2xl font-semibold">
                {isNewEntry ? 'Write Journal Entry' : 'Edit Journal Entry'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="p-1.5 text-[var(--gp-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Type
                  </label>
                  <select
                    value={editingEntry.type}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        type: e.target.value as JournalEntry['type'],
                      })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    <option value="daily">Daily Journal</option>
                    <option value="weekly">Weekly Reflection</option>
                    <option value="monthly">Monthly Reflection</option>
                    <option value="yearly">Yearly Review</option>
                    <option value="note">Free-Form Note</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={editingEntry.date}
                    onChange={(e) => setEditingEntry({ ...editingEntry, date: e.target.value })}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Mood
                  </label>
                  <input
                    type="text"
                    value={editingEntry.mood || ''}
                    onChange={(e) => setEditingEntry({ ...editingEntry, mood: e.target.value })}
                    placeholder="Serene, Inspired..."
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editingEntry.title}
                  onChange={(e) => setEditingEntry({ ...editingEntry, title: e.target.value })}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Journal Notes
                </label>
                <textarea
                  rows={4}
                  required
                  value={editingEntry.content}
                  onChange={(e) => setEditingEntry({ ...editingEntry, content: e.target.value })}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2 text-sm"
                />
              </div>

              {editingEntry.type !== 'note' && (
                <div className="space-y-3 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-4">
                  <p className="text-xs font-medium text-[var(--gp-muted)]">Reflection Prompts</p>
                  {REFLECTION_PROMPTS.map((p) => (
                    <div key={p.key}>
                      <label className="block text-xs text-[var(--gp-muted)] mb-1">
                        {p.label}
                      </label>
                      <input
                        type="text"
                        value={editingEntry.prompts?.[p.key] || ''}
                        onChange={(e) =>
                          setEditingEntry({
                            ...editingEntry,
                            prompts: {
                              ...(editingEntry.prompts || {}),
                              [p.key]: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-[var(--gp-border)] bg-[var(--gp-surface)] px-3 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Link to Goal (optional)
                  </label>
                  <select
                    value={editingEntry.goalId || ''}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, goalId: e.target.value || undefined })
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
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="gratitude, review"
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--gp-accent)' }}
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete journal entry?"
        description={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Entry"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void removeJournal(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
