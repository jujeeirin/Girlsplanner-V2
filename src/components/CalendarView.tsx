import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  LIFE_CATEGORIES,
  MONTH_NAMES,
  SHORT_MONTH_NAMES,
  SUPPORTED_TIMEZONES,
} from '../constants/themes';
import { usePlanner } from '../context/PlannerContext';
import { makeId } from '../services/firestoreService';
import { CalendarEvent, CalendarViewMode, LifeCategory } from '../types/planner';
import { ConfirmDialog } from './ConfirmDialog';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const CalendarView: React.FC = () => {
  const {
    account,
    activeYear,
    dataset,
    user,
    workspaceToken,
    gcalMeta,
    gcalCalendars,
    upsertEvent,
    removeEvent,
    upsertTask,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    updateGcalConfig,
    runGoogleCalendarSync,
  } = usePlanner();

  const initialYear = activeYear?.year || new Date().getFullYear();
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(initialYear, now.getMonth(), now.getDate());
  });
  const [timezone, setTimezone] = useState<string>(
    account?.settings.timezone || 'Asia/Bangkok'
  );
  const [dragEventId, setDragEventId] = useState<string | null>(null);

  // Event modal state
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [isNewEvent, setIsNewEvent] = useState(false);
  const [syncEventToGoogle, setSyncEventToGoogle] = useState(true);

  // Google sync status & confirmation
  const [gcalBusy, setGcalBusy] = useState(false);
  const [gcalFeedback, setGcalFeedback] = useState<string | null>(null);
  const [gcalError, setGcalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);
  const [deleteAlsoFromGoogle, setDeleteAlsoFromGoogle] = useState(true);

  const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
  const yearId = activeYear?.id || String(initialYear);

  const navigatePeriod = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === 'year') {
      next.setFullYear(next.getFullYear() + dir);
    } else if (viewMode === 'month') {
      next.setMonth(next.getMonth() + dir);
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setDate(next.getDate() + dir);
    }
    setCursorDate(next);
  };

  const openNewEventOnDate = (dateStr: string, hour = 9) => {
    const hh = String(hour).padStart(2, '0');
    const endHh = String((hour + 1) % 24).padStart(2, '0');
    setIsNewEvent(true);
    setEditingEvent({
      id: makeId('ev'),
      ownerId,
      yearId,
      title: '',
      description: '',
      start: `${dateStr}T${hh}:00`,
      end: `${dateStr}T${endHh}:00`,
      allDay: false,
      timezone,
      category: 'Lifestyle',
      color: account?.preferences.eventDefaultColor || '#E9AFC8',
      recurrence: 'none',
      reminderMinutes: 15,
      syncStatus: 'local',
    });
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editingEvent.title.trim()) return;
    setGcalError(null);
    try {
      const shouldPushToGoogle = Boolean(
        syncEventToGoogle && workspaceToken && gcalMeta?.connected
      );
      await upsertEvent(
        {
          ...editingEvent,
          title: editingEvent.title.trim(),
          timezone,
        },
        isNewEvent,
        shouldPushToGoogle
      );
      setEditingEvent(null);
    } catch (err) {
      setGcalError(err instanceof Error ? err.message : 'Unable to save event.');
    }
  };

  const handleDropOnDate = async (targetDate: string) => {
    if (!dragEventId) return;
    const ev = dataset.events.find((item) => item.id === dragEventId);
    setDragEventId(null);
    if (!ev) return;

    const nextStart = ev.allDay ? targetDate : `${targetDate}${ev.start.slice(10) || 'T09:00'}`;
    const nextEnd = ev.allDay ? targetDate : `${targetDate}${ev.end.slice(10) || 'T10:00'}`;
    await upsertEvent(
      { ...ev, start: nextStart, end: nextEnd },
      false,
      Boolean(ev.googleEventId && workspaceToken && gcalMeta?.connected)
    );
  };

  const handleGoogleConnect = async () => {
    setGcalBusy(true);
    setGcalError(null);
    setGcalFeedback(null);
    try {
      await connectGoogleCalendar();
      setGcalFeedback('Google Calendar connected. Choose your sync mode below.');
    } catch (err) {
      setGcalError(
        err instanceof Error ? err.message : 'Failed to authorize Google Calendar.'
      );
    } finally {
      setGcalBusy(false);
    }
  };

  const handleRunSync = async (mode: 'import' | 'export' | 'bidirectional') => {
    setGcalBusy(true);
    setGcalError(null);
    setGcalFeedback(null);
    try {
      const res = await runGoogleCalendarSync(mode);
      setGcalFeedback(
        `Sync complete: ${res.imported} imported, ${res.exported} exported, ${res.updated} updated.`
      );
    } catch (err) {
      setGcalError(err instanceof Error ? err.message : 'Google Calendar synchronization failed.');
    } finally {
      setGcalBusy(false);
    }
  };

  // Month grid cells
  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; dayNum: number; inMonth: boolean }> = [];

    for (let i = 0; i < firstDay; i++) {
      const d = new Date(year, month, -firstDay + i + 1);
      cells.push({ dateStr: formatYMD(d), dayNum: d.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({ dateStr: formatYMD(dt), dayNum: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const extra = cells.length - (firstDay + daysInMonth) + 1;
      const dt = new Date(year, month + 1, extra);
      cells.push({ dateStr: formatYMD(dt), dayNum: dt.getDate(), inMonth: false });
    }
    return cells;
  }, [cursorDate]);

  // Week view days
  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const cursorYMD = formatYMD(cursorDate);
  const todayYMD = formatYMD(new Date());

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Calendar</h1>
          <p className="text-sm text-[var(--gp-muted)] mt-0.5">
            Switch between Year, Month, Week, and Day schedules · Timezone: {timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--gp-secondary)]/50">
            {(['year', 'month', 'week', 'day'] as CalendarViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  viewMode === mode
                    ? 'bg-[var(--gp-surface)] text-[var(--gp-text)] shadow-xs'
                    : 'text-[var(--gp-muted)] hover:text-[var(--gp-text)]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-surface)] px-3 py-1.5 text-xs">
            <Globe className="h-3.5 w-3.5 text-[var(--gp-muted)]" />
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="bg-transparent outline-none text-xs"
            >
              {SUPPORTED_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => openNewEventOnDate(cursorYMD)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-white whitespace-nowrap"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            <Plus className="h-4 w-4" />
            New Event
          </button>
        </div>
      </div>

      {/* Google Calendar Integration Bar */}
      <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-lg font-semibold">Google Calendar Synchronization</h2>
            <p className="text-xs text-[var(--gp-muted)] mt-0.5">
              {workspaceToken && gcalMeta?.connected
                ? `Connected to ${gcalMeta.selectedCalendarName || 'Primary Calendar'}${
                    gcalMeta.lastSyncAt
                      ? ` · Last synced ${new Date(gcalMeta.lastSyncAt).toLocaleString()}`
                      : ''
                  }`
                : 'Connect your Google Calendar to import, export, or two-way sync events with your permission.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!workspaceToken || !gcalMeta?.connected ? (
              <button
                type="button"
                disabled={gcalBusy}
                onClick={() => void handleGoogleConnect()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50 transition-colors"
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                {gcalBusy ? 'Connecting...' : 'Connect Google Calendar'}
              </button>
            ) : (
              <>
                {gcalCalendars.length > 0 && (
                  <select
                    value={gcalMeta.selectedCalendarId || 'primary'}
                    onChange={(e) => {
                      const cal = gcalCalendars.find((c) => c.id === e.target.value);
                      void updateGcalConfig({
                        selectedCalendarId: e.target.value,
                        selectedCalendarName: cal?.summary || e.target.value,
                      });
                    }}
                    className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    {gcalCalendars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.summary}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  disabled={gcalBusy}
                  onClick={() => void handleRunSync('import')}
                  className="px-3 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50"
                >
                  Import
                </button>
                <button
                  type="button"
                  disabled={gcalBusy}
                  onClick={() => void handleRunSync('export')}
                  className="px-3 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50"
                >
                  Export
                </button>
                <button
                  type="button"
                  disabled={gcalBusy}
                  onClick={() => void handleRunSync('bidirectional')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--gp-accent)' }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${gcalBusy ? 'animate-spin' : ''}`} />
                  Two-Way Sync
                </button>
                <button
                  type="button"
                  onClick={() => void disconnectGoogleCalendar()}
                  className="px-3 py-2 rounded-xl text-xs text-[var(--gp-muted)] hover:text-rose-600"
                >
                  Disconnect
                </button>
              </>
            )}
          </div>
        </div>

        {gcalFeedback && (
          <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">{gcalFeedback}</p>
        )}
        {gcalError && (
          <p className="mt-3 text-xs text-rose-600 dark:text-rose-300">{gcalError}</p>
        )}
      </div>

      {/* Period Navigator */}
      <div className="flex items-center justify-between rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] px-5 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigatePeriod(-1)}
            className="p-2 rounded-xl border border-[var(--gp-border)] hover:bg-[var(--gp-secondary)]/50"
            aria-label="Previous"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursorDate(new Date())}
            className="px-3 py-1.5 rounded-xl border border-[var(--gp-border)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => navigatePeriod(1)}
            className="p-2 rounded-xl border border-[var(--gp-border)] hover:bg-[var(--gp-secondary)]/50"
            aria-label="Next"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-semibold">
          {viewMode === 'year' && cursorDate.getFullYear()}
          {viewMode === 'month' && `${MONTH_NAMES[cursorDate.getMonth()]} ${cursorDate.getFullYear()}`}
          {viewMode === 'week' &&
            `Week of ${SHORT_MONTH_NAMES[weekDays[0].getMonth()]} ${weekDays[0].getDate()}, ${weekDays[0].getFullYear()}`}
          {viewMode === 'day' &&
            cursorDate.toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
        </h2>

        <span className="text-xs text-[var(--gp-muted)] tabular-nums hidden sm:inline">
          {dataset.events.length} event(s)
        </span>
      </div>

      {/* A. YEAR VIEW */}
      {viewMode === 'year' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {MONTH_NAMES.map((mName, mIdx) => {
            const year = cursorDate.getFullYear();
            const firstDay = new Date(year, mIdx, 1).getDay();
            const daysCount = new Date(year, mIdx + 1, 0).getDate();
            const monthMilestones = dataset.milestones.filter((m) => m.month === mIdx + 1);
            const completedMs = monthMilestones.filter((m) => m.status === 'completed').length;

            return (
              <div
                key={mName}
                className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCursorDate(new Date(year, mIdx, 1));
                      setViewMode('month');
                    }}
                    className="font-editorial text-lg font-semibold hover:underline"
                  >
                    {mName}
                  </button>
                  <span className="text-[11px] text-[var(--gp-muted)] tabular-nums">
                    {monthMilestones.length > 0
                      ? `${completedMs}/${monthMilestones.length} ms`
                      : `${dataset.events.filter((e) =>
                          e.start.startsWith(`${year}-${String(mIdx + 1).padStart(2, '0')}`)
                        ).length} ev`}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-[var(--gp-muted)] mb-1">
                  {WEEKDAYS.map((w) => (
                    <span key={w}>{w[0]}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
                  {Array.from({ length: firstDay }).map((_, idx) => (
                    <span key={`empty-${idx}`} />
                  ))}
                  {Array.from({ length: daysCount }, (_, idx) => idx + 1).map((dayNum) => {
                    const dStr = `${year}-${String(mIdx + 1).padStart(2, '0')}-${String(
                      dayNum
                    ).padStart(2, '0')}`;
                    const dayEvents = dataset.events.filter((e) => e.start.slice(0, 10) === dStr);
                    const hasGoalDue = dataset.goals.some((g) => g.deadline === dStr);
                    const isToday = dStr === todayYMD;
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => {
                          setCursorDate(new Date(year, mIdx, dayNum));
                          setViewMode('day');
                        }}
                        className={`h-7 rounded-lg flex items-center justify-center relative transition-colors ${
                          isToday
                            ? 'text-white font-semibold'
                            : dayEvents.length > 0
                              ? 'bg-[var(--gp-secondary)]/70 font-medium'
                              : 'hover:bg-[var(--gp-secondary)]/30'
                        }`}
                        style={isToday ? { backgroundColor: 'var(--gp-accent)' } : undefined}
                        title={dayEvents.map((e) => e.title).join(', ')}
                      >
                        {dayNum}
                        {hasGoalDue && !isToday && (
                          <span
                            className="absolute bottom-0.5 h-1 w-1 rounded-full"
                            style={{ backgroundColor: 'var(--gp-accent)' }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* B. MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[var(--gp-border)] bg-[var(--gp-bg)]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2.5 text-center text-xs font-medium text-[var(--gp-muted)]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {monthCells.map((cell) => {
              const dayEvents = dataset.events.filter((e) => e.start.slice(0, 10) === cell.dateStr);
              const dayTasks = dataset.tasks.filter((t) => t.deadline === cell.dateStr);
              const isToday = cell.dateStr === todayYMD;

              return (
                <div
                  key={cell.dateStr}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => void handleDropOnDate(cell.dateStr)}
                  onClick={() => openNewEventOnDate(cell.dateStr)}
                  className={`min-h-[104px] border-b border-r border-[var(--gp-border)] p-1.5 sm:p-2 cursor-pointer transition-colors hover:bg-[var(--gp-secondary)]/20 ${
                    !cell.inMonth ? 'opacity-45 bg-[var(--gp-bg)]/50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full ${
                        isToday ? 'text-white font-semibold' : ''
                      }`}
                      style={isToday ? { backgroundColor: 'var(--gp-accent)' } : undefined}
                    >
                      {cell.dayNum}
                    </span>
                    {dayTasks.length > 0 && (
                      <span className="text-[10px] text-[var(--gp-muted)] tabular-nums">
                        {dayTasks.length}t
                      </span>
                    )}
                  </div>

                  <div className="mt-1 space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragEventId(ev.id);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsNewEvent(false);
                          setEditingEvent(ev);
                        }}
                        className="w-full text-left rounded-md px-1.5 py-0.5 text-[11px] font-medium truncate text-white"
                        style={{ backgroundColor: ev.color || 'var(--gp-accent)' }}
                      >
                        {!ev.allDay && `${ev.start.slice(11, 16)} `}
                        {ev.title}
                      </button>
                    ))}
                    {dayEvents.length > 3 && (
                      <p className="text-[10px] text-[var(--gp-muted)] px-1">
                        +{dayEvents.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* C. WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] overflow-x-auto">
          <div className="min-w-[760px] grid grid-cols-7 divide-x divide-[var(--gp-border)]">
            {weekDays.map((dayObj) => {
              const dStr = formatYMD(dayObj);
              const isToday = dStr === todayYMD;
              const dayEvents = dataset.events
                .filter((e) => e.start.slice(0, 10) === dStr)
                .sort((a, b) => a.start.localeCompare(b.start));
              const dayTasks = dataset.tasks.filter((t) => t.deadline === dStr);

              return (
                <div
                  key={dStr}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => void handleDropOnDate(dStr)}
                  className="min-h-[420px] flex flex-col"
                >
                  <div className="p-3 border-b border-[var(--gp-border)] bg-[var(--gp-bg)] text-center">
                    <p className="text-xs text-[var(--gp-muted)]">{WEEKDAYS[dayObj.getDay()]}</p>
                    <p
                      className={`mt-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
                        isToday ? 'text-white' : ''
                      }`}
                      style={isToday ? { backgroundColor: 'var(--gp-accent)' } : undefined}
                    >
                      {dayObj.getDate()}
                    </p>
                  </div>
                  <div className="flex-1 p-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => openNewEventOnDate(dStr)}
                      className="w-full py-1.5 rounded-lg border border-dashed border-[var(--gp-border)] text-[11px] text-[var(--gp-muted)] hover:border-[var(--gp-accent)]"
                    >
                      + Add event
                    </button>

                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        draggable
                        onDragStart={() => setDragEventId(ev.id)}
                        onClick={() => {
                          setIsNewEvent(false);
                          setEditingEvent(ev);
                        }}
                        className="cursor-pointer rounded-xl p-2.5 text-white text-xs space-y-0.5"
                        style={{ backgroundColor: ev.color || 'var(--gp-accent)' }}
                      >
                        <p className="font-medium leading-snug">{ev.title}</p>
                        <p className="text-[10px] opacity-90 tabular-nums">
                          {ev.allDay ? 'All day' : `${ev.start.slice(11, 16)} – ${ev.end.slice(11, 16)}`}
                        </p>
                      </div>
                    ))}

                    {dayTasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          void upsertTask({ ...t, completed: !t.completed }, false)
                        }
                        className="w-full flex items-center gap-2 rounded-lg border border-[var(--gp-border)] bg-[var(--gp-bg)] px-2 py-1.5 text-left text-[11px]"
                      >
                        <span
                          className={`h-3.5 w-3.5 shrink-0 rounded border flex items-center justify-center ${
                            t.completed ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-[var(--gp-border)]'
                          }`}
                        >
                          {t.completed && <Check className="h-2.5 w-2.5" />}
                        </span>
                        <span className={`truncate ${t.completed ? 'line-through text-[var(--gp-muted)]' : ''}`}>
                          {t.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* D. DAY VIEW */}
      {viewMode === 'day' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-5">
            <h3 className="font-editorial text-xl font-semibold mb-4">Hourly Timeline</h3>
            <div className="divide-y divide-[var(--gp-border)]">
              {Array.from({ length: 16 }, (_, idx) => idx + 6).map((hour) => {
                const hh = String(hour).padStart(2, '0');
                const slotEvents = dataset.events.filter(
                  (e) =>
                    e.start.slice(0, 10) === cursorYMD &&
                    !e.allDay &&
                    Number(e.start.slice(11, 13)) === hour
                );
                return (
                  <div key={hour} className="flex items-start gap-4 py-2.5 min-h-[52px]">
                    <span className="w-14 text-xs text-[var(--gp-muted)] tabular-nums pt-1">
                      {hh}:00
                    </span>
                    <div
                      onClick={() => openNewEventOnDate(cursorYMD, hour)}
                      className="flex-1 min-h-[36px] rounded-xl border border-transparent hover:border-[var(--gp-border)] px-2 py-1 cursor-pointer space-y-1.5"
                    >
                      {slotEvents.map((ev) => (
                        <div
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsNewEvent(false);
                            setEditingEvent(ev);
                          }}
                          className="rounded-xl px-3.5 py-2 text-white text-xs flex items-center justify-between"
                          style={{ backgroundColor: ev.color || 'var(--gp-accent)' }}
                        >
                          <span className="font-medium">{ev.title}</span>
                          <span className="tabular-nums opacity-90">
                            {ev.start.slice(11, 16)} – {ev.end.slice(11, 16)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-5">
              <h3 className="font-editorial text-xl font-semibold">All-Day & Tasks</h3>
              <div className="mt-3 space-y-2">
                {dataset.events
                  .filter((e) => e.start.slice(0, 10) === cursorYMD && e.allDay)
                  .map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => {
                        setIsNewEvent(false);
                        setEditingEvent(ev);
                      }}
                      className="cursor-pointer rounded-xl px-3 py-2 text-xs text-white font-medium"
                      style={{ backgroundColor: ev.color }}
                    >
                      {ev.title}
                    </div>
                  ))}
                {dataset.tasks
                  .filter((t) => t.deadline === cursorYMD)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        void upsertTask({ ...t, completed: !t.completed }, false)
                      }
                      className="w-full flex items-center gap-2.5 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2.5 text-left text-xs"
                    >
                      <span
                        className={`h-4 w-4 shrink-0 rounded border flex items-center justify-center ${
                          t.completed ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-[var(--gp-border)]'
                        }`}
                      >
                        {t.completed && <Check className="h-3 w-3" />}
                      </span>
                      <span className={t.completed ? 'line-through text-[var(--gp-muted)]' : ''}>
                        {t.title}
                      </span>
                    </button>
                  ))}
                {dataset.tasks.filter((t) => t.deadline === cursorYMD).length === 0 && (
                  <p className="text-xs text-[var(--gp-muted)]">No tasks due on {cursorYMD}.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Event Editor Modal */}
      {editingEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--gp-border)]">
              <h2 className="font-display text-2xl font-semibold">
                {isNewEvent ? 'Schedule Event' : 'Edit Event'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="rounded-lg p-1.5 text-[var(--gp-muted)] hover:bg-[var(--gp-secondary)]/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={editingEvent.title}
                  onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingEvent.allDay}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEditingEvent({
                      ...editingEvent,
                      allDay: checked,
                      start: checked
                        ? editingEvent.start.slice(0, 10)
                        : `${editingEvent.start.slice(0, 10)}T09:00`,
                      end: checked
                        ? editingEvent.end.slice(0, 10)
                        : `${editingEvent.end.slice(0, 10)}T10:00`,
                    });
                  }}
                />
                <span>All-day event</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Start
                  </label>
                  <input
                    type={editingEvent.allDay ? 'date' : 'datetime-local'}
                    required
                    value={editingEvent.start}
                    onChange={(e) => setEditingEvent({ ...editingEvent, start: e.target.value })}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    End
                  </label>
                  <input
                    type={editingEvent.allDay ? 'date' : 'datetime-local'}
                    required
                    value={editingEvent.end}
                    onChange={(e) => setEditingEvent({ ...editingEvent, end: e.target.value })}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Category
                  </label>
                  <select
                    value={editingEvent.category}
                    onChange={(e) => {
                      const cat = e.target.value as LifeCategory;
                      setEditingEvent({
                        ...editingEvent,
                        category: cat,
                        color: account?.preferences.categoryColors?.[cat] || editingEvent.color,
                      });
                    }}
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
                    Recurrence
                  </label>
                  <select
                    value={editingEvent.recurrence}
                    onChange={(e) =>
                      setEditingEvent({
                        ...editingEvent,
                        recurrence: e.target.value as CalendarEvent['recurrence'],
                      })
                    }
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Color
                  </label>
                  <input
                    type="color"
                    value={editingEvent.color}
                    onChange={(e) => setEditingEvent({ ...editingEvent, color: e.target.value })}
                    className="h-9 w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-1 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Link to Goal (optional)
                  </label>
                  <select
                    value={editingEvent.goalId || ''}
                    onChange={(e) =>
                      setEditingEvent({ ...editingEvent, goalId: e.target.value || undefined })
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
                    Reminder
                  </label>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-[var(--gp-muted)]" />
                    <select
                      value={editingEvent.reminderMinutes ?? 15}
                      onChange={(e) =>
                        setEditingEvent({ ...editingEvent, reminderMinutes: Number(e.target.value) })
                      }
                      className="flex-1 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                    >
                      <option value={0}>At time of event</option>
                      <option value={15}>15 minutes before</option>
                      <option value={30}>30 minutes before</option>
                      <option value={60}>1 hour before</option>
                      <option value={1440}>1 day before</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingEvent.description || ''}
                  onChange={(e) =>
                    setEditingEvent({ ...editingEvent, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                />
              </div>

              {workspaceToken && gcalMeta?.connected && (
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncEventToGoogle}
                    onChange={(e) => setSyncEventToGoogle(e.target.checked)}
                  />
                  <span>Also create/update this event on Google Calendar</span>
                </label>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                {!isNewEvent ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = editingEvent;
                      setEditingEvent(null);
                      setDeleteAlsoFromGoogle(Boolean(target.googleEventId));
                      setDeleteTarget(target);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Event
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingEvent(null)}
                    className="px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl text-xs font-medium text-white"
                    style={{ backgroundColor: 'var(--gp-accent)' }}
                  >
                    Save Event
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this calendar event?"
        description={
          deleteTarget?.googleEventId && deleteAlsoFromGoogle
            ? `This will permanently delete "${deleteTarget.title}" from Girlsplanning and also remove the synchronized event from your Google Calendar.`
            : `Are you sure you want to delete "${deleteTarget?.title}"?`
        }
        confirmLabel="Delete Event"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void removeEvent(deleteTarget.id, deleteAlsoFromGoogle);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
