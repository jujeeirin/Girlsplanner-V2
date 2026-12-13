import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_THEME_PREFERENCES,
  THEME_PRESETS,
} from '../constants/themes';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  clearWorkspaceAccessToken,
  connectGoogleWorkspace,
  logoutUser,
  reloadCurrentUser,
  resendVerificationEmail,
  subscribeAuthState,
  subscribeWorkspaceToken,
} from '../services/authService';
import { createDemoWorkspace } from '../services/demoData';
import {
  createPlanningYearWithTemplate,
  deleteEntity,
  ensureUserAccountAndDefaultYear,
  loadIntegrationMeta,
  loadYearDataset,
  makeId,
  saveEntity,
  saveIntegrationMeta,
  updatePlanningYearStatus,
  updateUserAccount,
  YearDataset,
} from '../services/firestoreService';
import {
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  fetchGoogleCalendarEvents,
  GoogleCalendarInfo,
  listGoogleCalendars,
  updateGoogleCalendarEvent,
} from '../services/googleCalendarService';
import {
  AnnualGoal,
  CalendarEvent,
  HabitItem,
  HabitLog,
  IntegrationMeta,
  JournalEntry,
  MonthlyMilestone,
  NotificationSettings,
  PlanningYear,
  TaskItem,
  ThemePreferences,
  UserAccount,
  VisionBoard,
} from '../types/planner';

export type SyncState = 'synced' | 'syncing' | 'offline-pending' | 'demo' | 'error';

interface PlannerContextValue {
  authLoading: boolean;
  dataLoading: boolean;
  user: User | null;
  isDemoMode: boolean;
  needsEmailVerification: boolean;
  account: UserAccount | null;
  years: PlanningYear[];
  activeYear: PlanningYear | null;
  dataset: YearDataset;
  allYearDatasets: Record<string, YearDataset>;
  isOnline: boolean;
  syncState: SyncState;
  syncError: string | null;
  workspaceToken: string | null;
  gcalMeta: IntegrationMeta | null;
  gcalCalendars: GoogleCalendarInfo[];

  // Auth & Mode
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  logout: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  sendVerification: () => Promise<void>;

  // Preferences & Account
  updatePreferences: (prefs: ThemePreferences) => Promise<void>;
  updateSettings: (settings: NotificationSettings) => Promise<void>;
  updateProfileName: (name: string) => Promise<void>;

  // Years
  switchYear: (yearId: string) => Promise<void>;
  createNewYear: (opts: {
    year: number;
    title: string;
    themeWord: string;
    copyGoalIds: string[];
    copyHabitIds: string[];
    includeStarterMilestones: boolean;
  }) => Promise<void>;
  toggleArchiveYear: (yearId: string) => Promise<void>;

  // Entities CRUD
  upsertGoal: (goal: AnnualGoal, isNew: boolean) => Promise<void>;
  removeGoal: (goalId: string) => Promise<void>;
  upsertMilestone: (ms: MonthlyMilestone, isNew: boolean) => Promise<void>;
  removeMilestone: (milestoneId: string) => Promise<void>;
  upsertTask: (task: TaskItem, isNew: boolean) => Promise<void>;
  removeTask: (taskId: string) => Promise<void>;
  upsertHabit: (habit: HabitItem, isNew: boolean) => Promise<void>;
  removeHabit: (habitId: string) => Promise<void>;
  toggleHabitLog: (habitId: string, date: string, note?: string) => Promise<void>;
  upsertEvent: (ev: CalendarEvent, isNew: boolean, syncToGoogle?: boolean) => Promise<void>;
  removeEvent: (eventId: string, deleteFromGoogle?: boolean) => Promise<void>;
  upsertVisionBoard: (board: VisionBoard, isNew: boolean) => Promise<void>;
  removeVisionBoard: (boardId: string) => Promise<void>;
  upsertJournal: (entry: JournalEntry, isNew: boolean) => Promise<void>;
  removeJournal: (entryId: string) => Promise<void>;

  // Google Calendar
  connectGoogleCalendar: () => Promise<void>;
  disconnectGoogleCalendar: () => Promise<void>;
  updateGcalConfig: (updates: Partial<IntegrationMeta>) => Promise<void>;
  runGoogleCalendarSync: (overrideMode?: 'import' | 'export' | 'bidirectional') => Promise<{
    imported: number;
    exported: number;
    updated: number;
  }>;
}

const EMPTY_DATASET: YearDataset = {
  goals: [],
  milestones: [],
  tasks: [],
  habits: [],
  habitLogs: [],
  events: [],
  visionBoards: [],
  journals: [],
};

const PlannerContext = createContext<PlannerContextValue | null>(null);

function applyThemeToDocument(prefs: ThemePreferences) {
  const root = document.documentElement;
  const preset = THEME_PRESETS.find((p) => p.id === prefs.presetId) || THEME_PRESETS[0];

  if (prefs.mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--gp-primary', prefs.primaryColor || preset.primary);
  root.style.setProperty('--gp-accent', prefs.accentColor || preset.accent);

  if (prefs.mode === 'light') {
    root.style.setProperty('--gp-bg', prefs.backgroundColor || preset.background);
    root.style.setProperty('--gp-surface', preset.surface);
    root.style.setProperty('--gp-secondary', preset.secondary);
    root.style.setProperty('--gp-text', preset.text);
    root.style.setProperty('--gp-muted', preset.muted);
    root.style.setProperty('--gp-border', preset.border);
  } else {
    root.style.setProperty('--gp-bg', '#171216');
    root.style.setProperty('--gp-surface', '#221B20');
    root.style.setProperty('--gp-secondary', '#332730');
    root.style.setProperty('--gp-text', '#F7EFF3');
    root.style.setProperty('--gp-muted', '#B6A3AE');
    root.style.setProperty('--gp-border', '#3C2F38');
  }

  localStorage.setItem('gp_cached_theme', JSON.stringify(prefs));
}

export const PlannerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [years, setYears] = useState<PlanningYear[]>([]);
  const [activeYearId, setActiveYearId] = useState<string>(String(new Date().getFullYear()));
  const [allYearDatasets, setAllYearDatasets] = useState<Record<string, YearDataset>>({});
  const [syncState, setSyncState] = useState<SyncState>('synced');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [gcalMeta, setGcalMeta] = useState<IntegrationMeta | null>(null);
  const [gcalCalendars, setGcalCalendars] = useState<GoogleCalendarInfo[]>([]);

  // Apply cached theme on initial load
  useEffect(() => {
    try {
      const saved = localStorage.getItem('gp_cached_theme');
      if (saved) {
        applyThemeToDocument(JSON.parse(saved) as ThemePreferences);
      } else {
        applyThemeToDocument(DEFAULT_THEME_PREFERENCES);
      }
    } catch {
      applyThemeToDocument(DEFAULT_THEME_PREFERENCES);
    }
  }, []);

  useEffect(() => {
    return subscribeWorkspaceToken((tok) => setWorkspaceToken(tok));
  }, []);

  // Re-apply theme whenever account preferences change
  useEffect(() => {
    if (account?.preferences) {
      applyThemeToDocument(account.preferences);
    }
  }, [account?.preferences]);

  useEffect(() => {
    if (isDemoMode) {
      setSyncState('demo');
    } else if (!isOnline) {
      setSyncState('offline-pending');
    } else if (syncState === 'offline-pending') {
      setSyncState('synced');
    }
  }, [isOnline, isDemoMode, syncState]);

  const needsEmailVerification = Boolean(user && !user.emailVerified && !isDemoMode);

  const hydrateAuthenticatedUser = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    setSyncError(null);
    try {
      const { account: acc, years: userYears } = await ensureUserAccountAndDefaultYear(
        firebaseUser.uid,
        firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Planner',
        firebaseUser.email || undefined,
        firebaseUser.photoURL || undefined
      );

      setAccount(acc);
      setYears(userYears);

      const targetYearId =
        userYears.some((y) => y.id === acc.activeYearId)
          ? acc.activeYearId
          : userYears[0]?.id || String(new Date().getFullYear());
      setActiveYearId(targetYearId);

      const ds = await loadYearDataset(firebaseUser.uid, targetYearId);
      setAllYearDatasets((prev) => ({ ...prev, [targetYearId]: ds }));

      const meta = await loadIntegrationMeta(firebaseUser.uid, 'google_calendar');
      setGcalMeta(meta);
      setSyncState(navigator.onLine ? 'synced' : 'offline-pending');
    } catch (err) {
      setSyncState('error');
      setSyncError(err instanceof Error ? err.message : 'Failed to load planner data');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeAuthState((fbUser) => {
      setUser(fbUser);
      setAuthLoading(false);
      if (fbUser) {
        setIsDemoMode(false);
        void hydrateAuthenticatedUser(fbUser);
      } else {
        setAccount(null);
        setYears([]);
        setAllYearDatasets({});
        setGcalMeta(null);
        setGcalCalendars([]);
      }
    });
    return unsub;
  }, [hydrateAuthenticatedUser]);

  const enterDemoMode = useCallback(() => {
    const demo = createDemoWorkspace();
    setIsDemoMode(true);
    setAccount(demo.account);
    setYears(demo.years);
    setActiveYearId(demo.account.activeYearId);
    setAllYearDatasets(demo.datasets);
    setSyncState('demo');
    setSyncError(null);
  }, []);

  const exitDemoMode = useCallback(() => {
    setIsDemoMode(false);
    setAccount(null);
    setYears([]);
    setAllYearDatasets({});
    applyThemeToDocument(DEFAULT_THEME_PREFERENCES);
  }, []);

  const logout = useCallback(async () => {
    if (isDemoMode) {
      exitDemoMode();
      return;
    }
    await logoutUser();
    applyThemeToDocument(DEFAULT_THEME_PREFERENCES);
  }, [isDemoMode, exitDemoMode]);

  const refreshVerification = useCallback(async () => {
    const reloaded = await reloadCurrentUser();
    if (reloaded && reloaded.emailVerified) {
      setUser({ ...reloaded } as User);
      await hydrateAuthenticatedUser(reloaded);
      return true;
    }
    return false;
  }, [hydrateAuthenticatedUser]);

  const sendVerification = useCallback(async () => {
    if (user && !user.emailVerified) {
      await resendVerificationEmail(user);
    }
  }, [user]);

  const activeYear = useMemo(
    () => years.find((y) => y.id === activeYearId) || years[0] || null,
    [years, activeYearId]
  );

  const dataset = useMemo(
    () => allYearDatasets[activeYearId] || EMPTY_DATASET,
    [allYearDatasets, activeYearId]
  );

  const runCloudMutation = useCallback(
    async (fn: () => Promise<void>) => {
      if (isDemoMode || !user) return;
      setSyncState(isOnline ? 'syncing' : 'offline-pending');
      setSyncError(null);
      try {
        await fn();
        setSyncState(isOnline ? 'synced' : 'offline-pending');
      } catch (err) {
        setSyncState('error');
        setSyncError(err instanceof Error ? err.message : 'Sync failed');
        throw err;
      }
    },
    [isDemoMode, user, isOnline]
  );

  const updatePreferences = useCallback(
    async (prefs: ThemePreferences) => {
      setAccount((prev) => (prev ? { ...prev, preferences: prefs } : prev));
      applyThemeToDocument(prefs);
      if (!isDemoMode && user) {
        await runCloudMutation(() => updateUserAccount(user.uid, { preferences: prefs }));
      }
    },
    [isDemoMode, user, runCloudMutation]
  );

  const updateSettings = useCallback(
    async (settings: NotificationSettings) => {
      setAccount((prev) => (prev ? { ...prev, settings } : prev));
      if (!isDemoMode && user) {
        await runCloudMutation(() => updateUserAccount(user.uid, { settings }));
      }
    },
    [isDemoMode, user, runCloudMutation]
  );

  const updateProfileName = useCallback(
    async (displayName: string) => {
      setAccount((prev) => (prev ? { ...prev, displayName } : prev));
      if (!isDemoMode && user) {
        await runCloudMutation(() => updateUserAccount(user.uid, { displayName }));
      }
    },
    [isDemoMode, user, runCloudMutation]
  );

  const switchYear = useCallback(
    async (yearId: string) => {
      setActiveYearId(yearId);
      setAccount((prev) => (prev ? { ...prev, activeYearId: yearId } : prev));

      if (!isDemoMode && user) {
        if (!allYearDatasets[yearId]) {
          setDataLoading(true);
          try {
            const ds = await loadYearDataset(user.uid, yearId);
            setAllYearDatasets((prev) => ({ ...prev, [yearId]: ds }));
          } finally {
            setDataLoading(false);
          }
        }
        await runCloudMutation(() => updateUserAccount(user.uid, { activeYearId: yearId }));
      }
    },
    [isDemoMode, user, allYearDatasets, runCloudMutation]
  );

  const createNewYear = useCallback(
    async ({
      year,
      title,
      themeWord,
      copyGoalIds,
      copyHabitIds,
      includeStarterMilestones,
    }: {
      year: number;
      title: string;
      themeWord: string;
      copyGoalIds: string[];
      copyHabitIds: string[];
      includeStarterMilestones: boolean;
    }) => {
      const yearId = String(year);
      if (years.some((y) => y.id === yearId)) {
        throw new Error(`Planning year ${year} already exists.`);
      }
      const sourceGoals = dataset.goals.filter((g) => copyGoalIds.includes(g.id));
      const sourceHabits = dataset.habits.filter((h) => copyHabitIds.includes(h.id));

      if (isDemoMode) {
        const ownerId = account?.ownerId || 'demo_planner_user';
        const newY: PlanningYear = {
          id: yearId,
          ownerId,
          year,
          title: title.trim() || `${year} — New Year`,
          themeWord: themeWord.trim() || 'Intention',
          status: 'active',
        };
        const copiedGoals: AnnualGoal[] = sourceGoals.map((g) => ({
          ...g,
          id: makeId('goal'),
          yearId,
          currentValue: 0,
          completionPercentage: 0,
          status: 'Not Started',
          startDate: `${year}-01-01`,
          deadline: `${year}-12-31`,
        }));
        const copiedHabits: HabitItem[] = sourceHabits.map((h) => ({
          ...h,
          id: makeId('hab'),
          yearId,
          archived: false,
        }));
        setYears((prev) => [newY, ...prev].sort((a, b) => b.year - a.year));
        setAllYearDatasets((prev) => ({
          ...prev,
          [yearId]: {
            ...EMPTY_DATASET,
            goals: copiedGoals,
            habits: copiedHabits,
          },
        }));
        setActiveYearId(yearId);
        return;
      }

      if (!user) return;
      setDataLoading(true);
      try {
        const created = await createPlanningYearWithTemplate(
          user.uid,
          year,
          title,
          themeWord,
          sourceGoals,
          sourceHabits,
          includeStarterMilestones
        );
        setYears((prev) => [created, ...prev].sort((a, b) => b.year - a.year));
        const ds = await loadYearDataset(user.uid, yearId);
        setAllYearDatasets((prev) => ({ ...prev, [yearId]: ds }));
        setActiveYearId(yearId);
        await updateUserAccount(user.uid, { activeYearId: yearId });
      } finally {
        setDataLoading(false);
      }
    },
    [years, dataset.goals, dataset.habits, isDemoMode, account?.ownerId, user]
  );

  const toggleArchiveYear = useCallback(
    async (yearId: string) => {
      const target = years.find((y) => y.id === yearId);
      if (!target) return;
      const nextStatus: 'active' | 'archived' = target.status === 'archived' ? 'active' : 'archived';
      setYears((prev) => prev.map((y) => (y.id === yearId ? { ...y, status: nextStatus } : y)));
      if (!isDemoMode && user) {
        await runCloudMutation(() => updatePlanningYearStatus(user.uid, yearId, { status: nextStatus }));
      }
    },
    [years, isDemoMode, user, runCloudMutation]
  );

  // Generic local dataset mutator
  const patchDataset = useCallback(
    (updater: (prev: YearDataset) => YearDataset) => {
      setAllYearDatasets((prev) => ({
        ...prev,
        [activeYearId]: updater(prev[activeYearId] || EMPTY_DATASET),
      }));
    },
    [activeYearId]
  );

  const upsertGoal = useCallback(
    async (goal: AnnualGoal, isNew: boolean) => {
      patchDataset((ds) => ({
        ...ds,
        goals: isNew ? [goal, ...ds.goals] : ds.goals.map((g) => (g.id === goal.id ? goal : g)),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() => saveEntity(user.uid, activeYearId, 'goals', goal, isNew));
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const removeGoal = useCallback(
    async (goalId: string) => {
      patchDataset((ds) => ({ ...ds, goals: ds.goals.filter((g) => g.id !== goalId) }));
      if (!isDemoMode && user) {
        await runCloudMutation(() => deleteEntity(user.uid, activeYearId, 'goals', goalId));
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const upsertMilestone = useCallback(
    async (ms: MonthlyMilestone, isNew: boolean) => {
      patchDataset((ds) => ({
        ...ds,
        milestones: isNew
          ? [...ds.milestones, ms]
          : ds.milestones.map((m) => (m.id === ms.id ? ms : m)),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          saveEntity(user.uid, activeYearId, 'monthlyMilestones', ms, isNew)
        );
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const removeMilestone = useCallback(
    async (milestoneId: string) => {
      patchDataset((ds) => ({
        ...ds,
        milestones: ds.milestones.filter((m) => m.id !== milestoneId),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          deleteEntity(user.uid, activeYearId, 'monthlyMilestones', milestoneId)
        );
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const upsertTask = useCallback(
    async (task: TaskItem, isNew: boolean) => {
      patchDataset((ds) => ({
        ...ds,
        tasks: isNew ? [task, ...ds.tasks] : ds.tasks.map((t) => (t.id === task.id ? task : t)),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() => saveEntity(user.uid, activeYearId, 'tasks', task, isNew));
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const removeTask = useCallback(
    async (taskId: string) => {
      patchDataset((ds) => ({ ...ds, tasks: ds.tasks.filter((t) => t.id !== taskId) }));
      if (!isDemoMode && user) {
        await runCloudMutation(() => deleteEntity(user.uid, activeYearId, 'tasks', taskId));
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const upsertHabit = useCallback(
    async (habit: HabitItem, isNew: boolean) => {
      patchDataset((ds) => ({
        ...ds,
        habits: isNew ? [...ds.habits, habit] : ds.habits.map((h) => (h.id === habit.id ? habit : h)),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() => saveEntity(user.uid, activeYearId, 'habits', habit, isNew));
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const removeHabit = useCallback(
    async (habitId: string) => {
      patchDataset((ds) => ({
        ...ds,
        habits: ds.habits.filter((h) => h.id !== habitId),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() => deleteEntity(user.uid, activeYearId, 'habits', habitId));
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const toggleHabitLog = useCallback(
    async (habitId: string, date: string, note?: string) => {
      const logId = `${habitId}_${date}`;
      const existingLog = dataset.habitLogs.find((l) => l.id === logId);
      const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
      const nextCompleted = existingLog ? !existingLog.completed : true;
      const updatedLog: HabitLog = {
        id: logId,
        ownerId,
        yearId: activeYearId,
        habitId,
        date,
        completed: nextCompleted,
        note: note ?? existingLog?.note,
      };
      const isNew = !existingLog;
      patchDataset((ds) => ({
        ...ds,
        habitLogs: isNew
          ? [...ds.habitLogs, updatedLog]
          : ds.habitLogs.map((l) => (l.id === logId ? updatedLog : l)),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          saveEntity(user.uid, activeYearId, 'habitLogs', updatedLog, isNew)
        );
      }
    },
    [dataset.habitLogs, account?.ownerId, user, activeYearId, patchDataset, isDemoMode, runCloudMutation]
  );

  const upsertEvent = useCallback(
    async (ev: CalendarEvent, isNew: boolean, syncToGoogle = false) => {
      let finalEv = { ...ev };
      if (syncToGoogle && workspaceToken && gcalMeta?.connected) {
        const calId = gcalMeta.selectedCalendarId || 'primary';
        if (finalEv.googleEventId) {
          await updateGoogleCalendarEvent(calId, finalEv.googleEventId, finalEv);
          finalEv.syncStatus = 'synced';
        } else {
          const gId = await createGoogleCalendarEvent(calId, finalEv);
          finalEv = { ...finalEv, googleEventId: gId, syncStatus: 'synced' };
        }
      }

      patchDataset((ds) => ({
        ...ds,
        events: isNew
          ? [...ds.events, finalEv]
          : ds.events.map((e) => (e.id === finalEv.id ? finalEv : e)),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          saveEntity(user.uid, activeYearId, 'calendarEvents', finalEv, isNew)
        );
      }
    },
    [workspaceToken, gcalMeta, patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const removeEvent = useCallback(
    async (eventId: string, deleteFromGoogle = false) => {
      const target = dataset.events.find((e) => e.id === eventId);
      if (deleteFromGoogle && target?.googleEventId && workspaceToken && gcalMeta?.connected) {
        const calId = gcalMeta.selectedCalendarId || 'primary';
        await deleteGoogleCalendarEvent(calId, target.googleEventId);
      }
      patchDataset((ds) => ({
        ...ds,
        events: ds.events.filter((e) => e.id !== eventId),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          deleteEntity(user.uid, activeYearId, 'calendarEvents', eventId)
        );
      }
    },
    [dataset.events, workspaceToken, gcalMeta, patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const upsertVisionBoard = useCallback(
    async (board: VisionBoard, isNew: boolean) => {
      patchDataset((ds) => ({
        ...ds,
        visionBoards: isNew
          ? [...ds.visionBoards, board]
          : ds.visionBoards.map((b) => (b.id === board.id ? board : b)),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          saveEntity(user.uid, activeYearId, 'visionBoards', board, isNew)
        );
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const removeVisionBoard = useCallback(
    async (boardId: string) => {
      patchDataset((ds) => ({
        ...ds,
        visionBoards: ds.visionBoards.filter((b) => b.id !== boardId),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          deleteEntity(user.uid, activeYearId, 'visionBoards', boardId)
        );
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const upsertJournal = useCallback(
    async (entry: JournalEntry, isNew: boolean) => {
      patchDataset((ds) => ({
        ...ds,
        journals: isNew
          ? [entry, ...ds.journals]
          : ds.journals.map((j) => (j.id === entry.id ? entry : j)),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          saveEntity(user.uid, activeYearId, 'journals', entry, isNew)
        );
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  const removeJournal = useCallback(
    async (entryId: string) => {
      patchDataset((ds) => ({
        ...ds,
        journals: ds.journals.filter((j) => j.id !== entryId),
      }));
      if (!isDemoMode && user) {
        await runCloudMutation(() =>
          deleteEntity(user.uid, activeYearId, 'journals', entryId)
        );
      }
    },
    [patchDataset, isDemoMode, user, activeYearId, runCloudMutation]
  );

  // Google Calendar Integration
  const connectGoogleCalendar = useCallback(async () => {
    await connectGoogleWorkspace();
    const cals = await listGoogleCalendars();
    setGcalCalendars(cals);
    const primaryCal = cals.find((c) => c.primary) || cals[0];
    const ownerId = account?.ownerId || user?.uid || '';
    const nextMeta: IntegrationMeta = {
      id: 'google_calendar',
      ownerId,
      provider: 'google_calendar',
      connected: true,
      syncMode: gcalMeta?.syncMode || 'bidirectional',
      selectedCalendarId: primaryCal?.id || 'primary',
      selectedCalendarName: primaryCal?.summary || 'Primary Calendar',
      lastSyncAt: gcalMeta?.lastSyncAt || '',
    };
    setGcalMeta(nextMeta);
    if (!isDemoMode && user) {
      await saveIntegrationMeta(user.uid, nextMeta);
    }
  }, [account?.ownerId, user, gcalMeta, isDemoMode]);

  const disconnectGoogleCalendar = useCallback(async () => {
    clearWorkspaceAccessToken();
    setGcalCalendars([]);
    if (gcalMeta) {
      const nextMeta: IntegrationMeta = {
        ...gcalMeta,
        connected: false,
      };
      setGcalMeta(nextMeta);
      if (!isDemoMode && user) {
        await saveIntegrationMeta(user.uid, nextMeta);
      }
    }
  }, [gcalMeta, isDemoMode, user]);

  const updateGcalConfig = useCallback(
    async (updates: Partial<IntegrationMeta>) => {
      if (!gcalMeta) return;
      const nextMeta: IntegrationMeta = { ...gcalMeta, ...updates };
      setGcalMeta(nextMeta);
      if (!isDemoMode && user) {
        await saveIntegrationMeta(user.uid, nextMeta);
      }
    },
    [gcalMeta, isDemoMode, user]
  );

  const runGoogleCalendarSync = useCallback(
    async (overrideMode?: 'import' | 'export' | 'bidirectional') => {
      if (!workspaceToken || !gcalMeta?.connected) {
        throw new Error('Google Calendar is not connected in this session.');
      }
      const mode = overrideMode || gcalMeta.syncMode || 'bidirectional';
      const calId = gcalMeta.selectedCalendarId || 'primary';
      const ownerId = account?.ownerId || user?.uid || '';
      const yearNum = activeYear?.year || new Date().getFullYear();
      const defaultColor = account?.preferences.eventDefaultColor || '#E9AFC8';

      let imported = 0;
      let exported = 0;
      let updated = 0;

      const currentEvents = [...dataset.events];
      const existingByGoogleId = new Map<string, CalendarEvent>();
      currentEvents.forEach((ev) => {
        if (ev.googleEventId) existingByGoogleId.set(ev.googleEventId, ev);
      });

      if (mode === 'import' || mode === 'bidirectional') {
        const remoteEvents = await fetchGoogleCalendarEvents(
          calId,
          yearNum,
          ownerId,
          activeYearId,
          defaultColor
        );
        for (const remote of remoteEvents) {
          if (!remote.googleEventId) continue;
          const match = existingByGoogleId.get(remote.googleEventId);
          if (!match) {
            await upsertEvent(remote, true, false);
            imported++;
          } else if (
            match.title !== remote.title ||
            match.start !== remote.start ||
            match.end !== remote.end
          ) {
            await upsertEvent(
              {
                ...match,
                title: remote.title,
                description: remote.description,
                start: remote.start,
                end: remote.end,
                allDay: remote.allDay,
                syncStatus: 'synced',
              },
              false,
              false
            );
            updated++;
          }
        }
      }

      if (mode === 'export' || mode === 'bidirectional') {
        for (const localEv of currentEvents) {
          if (!localEv.googleEventId) {
            const gId = await createGoogleCalendarEvent(calId, localEv);
            await upsertEvent(
              { ...localEv, googleEventId: gId, syncStatus: 'synced' },
              false,
              false
            );
            exported++;
          }
        }
      }

      await updateGcalConfig({
        syncMode: mode,
        lastSyncAt: new Date().toISOString(),
      });

      return { imported, exported, updated };
    },
    [
      workspaceToken,
      gcalMeta,
      account?.ownerId,
      account?.preferences.eventDefaultColor,
      user?.uid,
      activeYear?.year,
      activeYearId,
      dataset.events,
      upsertEvent,
      updateGcalConfig,
    ]
  );

  const value: PlannerContextValue = {
    authLoading,
    dataLoading,
    user,
    isDemoMode,
    needsEmailVerification,
    account,
    years,
    activeYear,
    dataset,
    allYearDatasets,
    isOnline,
    syncState,
    syncError,
    workspaceToken,
    gcalMeta,
    gcalCalendars,
    enterDemoMode,
    exitDemoMode,
    logout,
    refreshVerification,
    sendVerification,
    updatePreferences,
    updateSettings,
    updateProfileName,
    switchYear,
    createNewYear,
    toggleArchiveYear,
    upsertGoal,
    removeGoal,
    upsertMilestone,
    removeMilestone,
    upsertTask,
    removeTask,
    upsertHabit,
    removeHabit,
    toggleHabitLog,
    upsertEvent,
    removeEvent,
    upsertVisionBoard,
    removeVisionBoard,
    upsertJournal,
    removeJournal,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    updateGcalConfig,
    runGoogleCalendarSync,
  };

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
};

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext);
  if (!ctx) {
    throw new Error('usePlanner must be used inside PlannerProvider');
  }
  return ctx;
}
