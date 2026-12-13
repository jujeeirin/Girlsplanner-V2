import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarRange,
  CheckSquare,
  Flame,
  Image,
  LayoutDashboard,
  MailCheck,
  Menu,
  PanelRight,
  Plus,
  RefreshCw,
  Settings,
  Target,
  WifiOff,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GoalsView } from './components/GoalsView';
import { HabitsView } from './components/HabitsView';
import { JournalView } from './components/JournalView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickAddModal } from './components/QuickAddModal';
import { SettingsView } from './components/SettingsView';
import { TasksView } from './components/TasksView';
import { VisionBoardView } from './components/VisionBoardView';
import { YearManagerModal } from './components/YearManagerModal';
import { PlannerProvider, usePlanner } from './context/PlannerContext';
import { LifeCategory, NavSection } from './types/planner';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'goals', label: 'My Goals', icon: Target },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'tasks', label: 'My Tasks', icon: CheckSquare },
  { id: 'habits', label: 'Habit Tracker', icon: Flame },
  { id: 'vision', label: 'Vision Board', icon: Image },
  { id: 'journal', label: 'Notes & Journal', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PlannerWorkspace: React.FC = () => {
  const {
    authLoading,
    dataLoading,
    user,
    isDemoMode,
    needsEmailVerification,
    account,
    activeYear,
    dataset,
    isOnline,
    syncState,
    syncError,
    enterDemoMode,
    logout,
    refreshVerification,
    sendVerification,
    toggleHabitLog,
    upsertTask,
  } = usePlanner();

  const [section, setSection] = useState<NavSection>('dashboard');
  const [goalCategoryFilter, setGoalCategoryFilter] = useState<LifeCategory | 'All'>('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddKind, setQuickAddKind] = useState<'task' | 'goal' | 'event' | 'habit' | 'journal'>('task');
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--gp-bg)] text-[var(--gp-text)]">
        <div className="text-center space-y-3">
          <h1 className="font-display text-3xl font-semibold">Girlsplanning</h1>
          <p className="text-xs text-[var(--gp-muted)]">Preparing your planning sanctuary...</p>
        </div>
      </div>
    );
  }

  if (!user && !isDemoMode) {
    return <AuthScreen onEnterDemoMode={enterDemoMode} />;
  }

  if (needsEmailVerification) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--gp-bg)] text-[var(--gp-text)] p-6">
        <div className="max-w-md w-full rounded-3xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-8 text-center space-y-4">
          <MailCheck className="h-10 w-10 mx-auto" style={{ color: 'var(--gp-accent)' }} />
          <h1 className="font-display text-3xl font-semibold">Verify your email address</h1>
          <p className="text-sm text-[var(--gp-muted)] leading-relaxed">
            We sent a verification link to <strong>{user?.email}</strong>. Please verify your email to unlock private cloud synchronization in Firestore.
          </p>
          {verifyNotice && <p className="text-xs text-emerald-700 dark:text-emerald-300">{verifyNotice}</p>}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={async () => {
                const ok = await refreshVerification();
                if (!ok) setVerifyNotice('Email is not verified yet. Please check your inbox.');
              }}
              className="w-full py-2.5 rounded-xl text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--gp-accent)' }}
            >
              I Have Verified — Continue
            </button>
            <button
              type="button"
              onClick={async () => {
                await sendVerification();
                setVerifyNotice('Verification email resent.');
              }}
              className="w-full py-2.5 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
            >
              Resend Verification Email
            </button>
            <div className="flex items-center justify-between pt-2 text-xs text-[var(--gp-muted)]">
              <button type="button" onClick={enterDemoMode} className="underline">
                Try Demo Mode
              </button>
              <button type="button" onClick={() => void logout()} className="underline">
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const todaysTasks = dataset.tasks.filter((t) => !t.completed && (t.deadline === today || t.startDate === today)).slice(0, 5);
  const activeHabits = dataset.habits.filter((h) => !h.archived).slice(0, 5);

  const handleNavigate = (target: NavSection, filterCategory?: LifeCategory) => {
    setSection(target);
    if (target === 'goals') {
      setGoalCategoryFilter(filterCategory || 'All');
    }
    setMobileMenuOpen(false);
  };

  const openQuickAdd = (kind: 'task' | 'goal' | 'event' | 'habit' | 'journal' = 'task') => {
    setQuickAddKind(kind);
    setQuickAddOpen(true);
  };

  return (
    <div className="min-h-screen bg-[var(--gp-bg)] text-[var(--gp-text)] flex flex-col lg:flex-row">
      {/* Desktop & Tablet Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 xl:w-68 shrink-0 flex-col justify-between border-r border-[var(--gp-border)] bg-[var(--gp-surface)] p-5 sticky top-0 h-screen">
        <div className="space-y-6">
          <div>
            <span className="font-display text-2xl font-semibold tracking-tight block">
              Girlsplanning
            </span>
            <p className="text-[11px] text-[var(--gp-muted)] mt-0.5">
              Plan with Positivity. Live with Purpose.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setYearModalOpen(true)}
            className="w-full flex items-center justify-between rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2.5 text-left hover:border-[var(--gp-accent)] transition-colors"
          >
            <div>
              <p className="text-[11px] text-[var(--gp-muted)]">Planning Year</p>
              <p className="text-sm font-semibold tabular-nums">{activeYear?.year || new Date().getFullYear()}</p>
            </div>
            <CalendarRange className="h-4 w-4 text-[var(--gp-muted)]" />
          </button>

          <nav className="space-y-1" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--gp-secondary)]/75 text-[var(--gp-text)]'
                      : 'text-[var(--gp-muted)] hover:text-[var(--gp-text)] hover:bg-[var(--gp-secondary)]/30'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-[var(--gp-border)]">
          <PWAInstallButton />

          <div className="text-[11px] text-[var(--gp-muted)] space-y-1">
            {!isOnline ? (
              <p className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                Offline — Pending Cloud Sync
              </p>
            ) : syncState === 'demo' ? (
              <p>Demo Mode (Local Preview)</p>
            ) : syncState === 'syncing' ? (
              <p className="flex items-center gap-1.5">
                <RefreshCw className="h-3 w-3 animate-spin" /> Syncing to cloud...
              </p>
            ) : syncState === 'error' ? (
              <p className="text-rose-600 dark:text-rose-300 truncate" title={syncError || ''}>
                Sync error — check connection
              </p>
            ) : (
              <p>Cloud Synced · {account?.displayName}</p>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header (under 15% mobile height) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[var(--gp-border)] bg-[var(--gp-surface)]/95 backdrop-blur-xs px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-lg border border-[var(--gp-border)]"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="font-display text-xl font-semibold truncate">Girlsplanning</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setYearModalOpen(true)}
            className="px-2.5 py-1 rounded-lg border border-[var(--gp-border)] text-xs font-medium tabular-nums"
          >
            {activeYear?.year}
          </button>
          <button
            type="button"
            onClick={() => openQuickAdd('task')}
            className="p-1.5 rounded-lg text-white"
            style={{ backgroundColor: 'var(--gp-accent)' }}
            aria-label="Quick add"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[80vw] bg-[var(--gp-surface)] h-full p-5 flex flex-col justify-between z-10 border-r border-[var(--gp-border)]">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="font-display text-2xl font-semibold">Girlsplanning</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-[var(--gp-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                        active
                          ? 'bg-[var(--gp-secondary)]/75 text-[var(--gp-text)]'
                          : 'text-[var(--gp-muted)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-3 pt-4 border-t border-[var(--gp-border)]">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-8">
        {!isOnline && (
          <div className="bg-amber-500 text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2">
            <WifiOff className="h-3.5 w-3.5" />
            <span>
              You are currently offline. Viewing cached data — changes will sync when reconnected.
            </span>
          </div>
        )}

        <div className="flex-1 flex gap-6 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <main className="flex-1 min-w-0">
            {dataLoading ? (
              <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-12 text-center">
                <p className="text-sm text-[var(--gp-muted)]">Loading {activeYear?.year} planner...</p>
              </div>
            ) : (
              <>
                {section === 'dashboard' && (
                  <DashboardView
                    onNavigate={handleNavigate}
                    onOpenQuickAdd={openQuickAdd}
                    onOpenYearModal={() => setYearModalOpen(true)}
                  />
                )}
                {section === 'goals' && (
                  <GoalsView key={goalCategoryFilter} initialCategoryFilter={goalCategoryFilter} />
                )}
                {section === 'calendar' && <CalendarView />}
                {section === 'tasks' && <TasksView />}
                {section === 'habits' && <HabitsView />}
                {section === 'vision' && <VisionBoardView />}
                {section === 'journal' && <JournalView />}
                {section === 'settings' && <SettingsView />}
              </>
            )}
          </main>

          {/* Optional Right-Side Quick Overview Panel (Desktop xl+) */}
          {showRightPanel && section !== 'calendar' && section !== 'vision' && (
            <aside className="hidden xl:block w-72 shrink-0 space-y-5">
              <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-5 space-y-4 sticky top-8">
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-lg font-semibold">Quick Overview</h3>
                  <button
                    type="button"
                    onClick={() => setShowRightPanel(false)}
                    className="p-1 text-[var(--gp-muted)] hover:text-[var(--gp-text)]"
                    title="Hide quick panel"
                  >
                    <PanelRight className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <p className="text-xs font-medium text-[var(--gp-muted)] mb-2">Today’s Tasks</p>
                  {todaysTasks.length === 0 ? (
                    <p className="text-xs text-[var(--gp-muted)]">All clear for today.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {todaysTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            void upsertTask({ ...t, completed: true }, false)
                          }
                          className="w-full text-left text-xs rounded-lg border border-[var(--gp-border)] bg-[var(--gp-bg)] px-2.5 py-2 hover:border-[var(--gp-accent)] truncate"
                        >
                          {t.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[var(--gp-border)]">
                  <p className="text-xs font-medium text-[var(--gp-muted)] mb-2">Daily Habits</p>
                  {activeHabits.length === 0 ? (
                    <p className="text-xs text-[var(--gp-muted)]">No habits added.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {activeHabits.map((h) => {
                        const done = dataset.habitLogs.some(
                          (l) => l.habitId === h.id && l.date === today && l.completed
                        );
                        return (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => void toggleHabitLog(h.id, today)}
                            className={`w-full flex items-center justify-between text-xs rounded-lg border px-2.5 py-2 text-left ${
                              done
                                ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/30'
                                : 'border-[var(--gp-border)] bg-[var(--gp-bg)]'
                            }`}
                          >
                            <span className="truncate pr-2">{h.title}</span>
                            <span className="text-[10px] text-[var(--gp-muted)]">
                              {done ? 'Done' : 'Check'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openQuickAdd('task')}
                  className="w-full py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--gp-accent)' }}
                >
                  + Quick Add
                </button>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--gp-border)] bg-[var(--gp-surface)]/95 backdrop-blur-xs grid grid-cols-5 py-1.5 px-1"
        aria-label="Mobile bottom navigation"
      >
        {(
          [
            ['dashboard', 'Home', LayoutDashboard],
            ['goals', 'Goals', Target],
            ['calendar', 'Calendar', Calendar],
            ['tasks', 'Tasks', CheckSquare],
            ['habits', 'Habits', Flame],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavigate(id)}
              className={`flex flex-col items-center justify-center py-1 text-[10px] font-medium ${
                active ? 'text-[var(--gp-text)]' : 'text-[var(--gp-muted)]'
              }`}
              style={active ? { color: 'var(--gp-accent)' } : undefined}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <YearManagerModal open={yearModalOpen} onClose={() => setYearModalOpen(false)} />
      <QuickAddModal
        open={quickAddOpen}
        defaultType={quickAddKind}
        onClose={() => setQuickAddOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PlannerProvider>
        <PlannerWorkspace />
      </PlannerProvider>
    </ErrorBoundary>
  );
}
