import React, { useState } from 'react';
import {
  Bell,
  Check,
  Download,
  ExternalLink,
  FileSpreadsheet,
  LogOut,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';
import {
  DEFAULT_CATEGORY_COLORS,
  DEFAULT_THEME_PREFERENCES,
  LIFE_CATEGORIES,
  SUPPORTED_TIMEZONES,
  THEME_PRESETS,
} from '../constants/themes';
import { usePlanner } from '../context/PlannerContext';
import { connectGoogleWorkspace } from '../services/authService';
import {
  ExportDataBundle,
  ExportSelection,
  exportToExcelWorkbook,
  exportToGoogleSheets,
} from '../services/exportService';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendPlannerNotification,
} from '../services/notificationService';
import { LifeCategory, ThemePreferences } from '../types/planner';
import { PWAInstallButton } from './PWAInstallButton';

export const SettingsView: React.FC = () => {
  const {
    account,
    activeYear,
    years,
    dataset,
    allYearDatasets,
    isDemoMode,
    workspaceToken,
    updatePreferences,
    updateSettings,
    updateProfileName,
    logout,
  } = usePlanner();

  const prefs = account?.preferences || DEFAULT_THEME_PREFERENCES;
  const settings = account?.settings || {
    browserNotifications: false,
    dailyReminderTime: '08:30',
    eventLeadMinutes: 15,
    timezone: 'Asia/Bangkok',
  };

  const [displayName, setDisplayName] = useState(account?.displayName || '');
  const [nameSaved, setNameSaved] = useState(false);

  const [exportSelection, setExportSelection] = useState<ExportSelection>({
    summary: true,
    goals: true,
    milestones: true,
    tasks: true,
    habits: true,
    events: true,
    journals: true,
  });
  const [exportScope, setExportScope] = useState<'active' | 'all'>('active');
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);

  const [notifPermission, setNotifPermission] = useState(() => getNotificationPermission());

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    await updateProfileName(displayName.trim());
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 2000);
  };

  const applyPreset = (presetId: ThemePreferences['presetId']) => {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    void updatePreferences({
      ...prefs,
      presetId: preset.id,
      primaryColor: preset.primary,
      backgroundColor: preset.background,
      accentColor: preset.accent,
      eventDefaultColor: preset.primary,
    });
  };

  const handleCategoryColorChange = (cat: LifeCategory, color: string) => {
    void updatePreferences({
      ...prefs,
      categoryColors: {
        ...prefs.categoryColors,
        [cat]: color,
      },
    });
  };

  const handleToggleBrowserNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
    const enabled = perm === 'granted';
    await updateSettings({ ...settings, browserNotifications: enabled });
    if (enabled) {
      await sendPlannerNotification(
        'Girlsplanning Notifications Ready',
        'Daily focus reminders and event alerts are enabled.'
      );
    }
  };

  const buildBundles = (): ExportDataBundle[] => {
    if (exportScope === 'active' && activeYear) {
      return [
        {
          year: activeYear,
          goals: dataset.goals,
          milestones: dataset.milestones,
          tasks: dataset.tasks,
          habits: dataset.habits,
          habitLogs: dataset.habitLogs,
          events: dataset.events,
          journals: dataset.journals,
        },
      ];
    }
    return years.map((y) => {
      const ds = allYearDatasets[y.id] || {
        goals: [],
        milestones: [],
        tasks: [],
        habits: [],
        habitLogs: [],
        events: [],
        visionBoards: [],
        journals: [],
      };
      return {
        year: y,
        goals: ds.goals,
        milestones: ds.milestones,
        tasks: ds.tasks,
        habits: ds.habits,
        habitLogs: ds.habitLogs,
        events: ds.events,
        journals: ds.journals,
      };
    });
  };

  const handleExcelExport = () => {
    setExportError(null);
    setExportMessage(null);
    try {
      const file = exportToExcelWorkbook(buildBundles(), exportSelection);
      setExportMessage(`Downloaded ${file} without modifying any planner data.`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Excel export failed.');
    }
  };

  const handleGoogleSheetsExport = async () => {
    setExportError(null);
    setExportMessage(null);
    setSheetUrl(null);
    setSheetBusy(true);
    try {
      if (!workspaceToken) {
        await connectGoogleWorkspace();
      }
      if (!activeYear) throw new Error('No planning year selected.');
      const res = await exportToGoogleSheets(
        {
          year: activeYear,
          goals: dataset.goals,
          milestones: dataset.milestones,
          tasks: dataset.tasks,
          habits: dataset.habits,
          habitLogs: dataset.habitLogs,
          events: dataset.events,
          journals: dataset.journals,
        },
        exportSelection
      );
      setSheetUrl(res.spreadsheetUrl);
      setExportMessage('Google Spreadsheet created and populated successfully.');
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to export to Google Sheets.'
      );
    } finally {
      setSheetBusy(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="font-display text-3xl font-semibold">Settings & Exports</h1>
        <p className="text-sm text-[var(--gp-muted)] mt-0.5">
          Customize your aesthetic theme, notification preferences, account profile, and backups
        </p>
      </div>

      {/* Account & Profile */}
      <section className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">Account & Profile</h2>
            <p className="text-xs text-[var(--gp-muted)] mt-0.5">
              {isDemoMode
                ? 'Demo Mode · Sign in with Google or Email to persist your account in Cloud Firestore'
                : `${account?.email || 'Authenticated Account'} · Plan: ${
                    account?.entitlements?.plan || 'free'
                  }`}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              {isDemoMode ? 'Exit Demo Mode' : 'Sign Out'}
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="flex flex-wrap items-end gap-3 max-w-md">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            {nameSaved ? 'Saved' : 'Update Name'}
          </button>
        </form>
      </section>

      {/* Theme & Color System */}
      <section className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">Theme & Color Palette</h2>
            <p className="text-xs text-[var(--gp-muted)] mt-0.5">
              Choose a curated pastel palette, switch light/dark mode, or tailor every color
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void updatePreferences({
                  ...prefs,
                  mode: prefs.mode === 'light' ? 'dark' : 'light',
                })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs font-medium"
            >
              {prefs.mode === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" /> Switch to Dark Mode
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" /> Switch to Light Mode
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                void updatePreferences({
                  ...DEFAULT_THEME_PREFERENCES,
                  categoryColors: { ...DEFAULT_CATEGORY_COLORS },
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--gp-border)] text-xs text-[var(--gp-muted)] hover:text-[var(--gp-text)]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Six Preset Themes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {THEME_PRESETS.map((preset) => {
            const active = prefs.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`text-left rounded-2xl border p-4 transition-colors ${
                  active
                    ? 'border-[var(--gp-accent)] bg-[var(--gp-secondary)]/45'
                    : 'border-[var(--gp-border)] bg-[var(--gp-bg)] hover:border-[var(--gp-primary)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-editorial text-lg font-semibold">{preset.name}</span>
                  {active && <Check className="h-4 w-4" style={{ color: preset.accent }} />}
                </div>
                <p className="text-xs text-[var(--gp-muted)] mt-0.5">{preset.subtitle}</p>
                <div className="mt-3 flex items-center gap-2">
                  {[preset.primary, preset.secondary, preset.background, preset.accent].map(
                    (hex, idx) => (
                      <span
                        key={idx}
                        className="h-5 w-5 rounded-full border border-black/10"
                        style={{ backgroundColor: hex }}
                      />
                    )
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Color Overrides */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[var(--gp-border)]">
          <div>
            <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
              Primary Color
            </label>
            <input
              type="color"
              value={prefs.primaryColor}
              onChange={(e) =>
                void updatePreferences({ ...prefs, primaryColor: e.target.value })
              }
              className="h-10 w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-1 cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
              Background Color
            </label>
            <input
              type="color"
              value={prefs.backgroundColor}
              onChange={(e) =>
                void updatePreferences({ ...prefs, backgroundColor: e.target.value })
              }
              className="h-10 w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-1 cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
              Accent Color
            </label>
            <input
              type="color"
              value={prefs.accentColor}
              onChange={(e) =>
                void updatePreferences({ ...prefs, accentColor: e.target.value })
              }
              className="h-10 w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-1 cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
              Calendar Event Default
            </label>
            <input
              type="color"
              value={prefs.eventDefaultColor}
              onChange={(e) =>
                void updatePreferences({ ...prefs, eventDefaultColor: e.target.value })
              }
              className="h-10 w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] p-1 cursor-pointer"
            />
          </div>
        </div>

        {/* Category Colors */}
        <div className="pt-4 border-t border-[var(--gp-border)]">
          <p className="text-xs font-medium text-[var(--gp-muted)] mb-3">
            Life Balance Category Colors
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {LIFE_CATEGORIES.map((cat) => (
              <div
                key={cat}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2"
              >
                <span className="text-xs truncate">{cat}</span>
                <input
                  type="color"
                  value={prefs.categoryColors?.[cat] || DEFAULT_CATEGORY_COLORS[cat]}
                  onChange={(e) => handleCategoryColorChange(cat, e.target.value)}
                  className="h-6 w-8 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Notifications & Timezone */}
      <section className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold">Notifications & Timezone</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
              Default Timezone
            </label>
            <select
              value={settings.timezone}
              onChange={(e) => void updateSettings({ ...settings, timezone: e.target.value })}
              className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
            >
              {SUPPORTED_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
              Daily Focus Reminder Time
            </label>
            <input
              type="time"
              value={settings.dailyReminderTime}
              onChange={(e) =>
                void updateSettings({ ...settings, dailyReminderTime: e.target.value })
              }
              className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => void handleToggleBrowserNotifications()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50"
            >
              <Bell className="h-3.5 w-3.5" />
              {notifPermission === 'granted'
                ? 'Browser Reminders Enabled'
                : 'Enable Browser Reminders'}
            </button>
          </div>
        </div>
      </section>

      {/* Excel & Google Sheets Export */}
      <section className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 space-y-5">
        <div>
          <h2 className="font-display text-2xl font-semibold">Export & Data Portability</h2>
          <p className="text-xs text-[var(--gp-muted)] mt-0.5">
            Download a multi-sheet Excel (.xlsx) workbook or generate a live Google Spreadsheet. Exporting never alters your saved records.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {(
            [
              ['summary', 'Annual Summary'],
              ['goals', 'Goals'],
              ['milestones', 'Monthly Milestones'],
              ['tasks', 'Tasks'],
              ['habits', 'Habits'],
              ['events', 'Calendar Events'],
              ['journals', 'Journals & Notes'],
            ] as Array<[keyof ExportSelection, string]>
          ).map(([key, label]) => (
            <label
              key={key}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                checked={exportSelection[key]}
                onChange={(e) =>
                  setExportSelection((prev) => ({ ...prev, [key]: e.target.checked }))
                }
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <select
            value={exportScope}
            onChange={(e) => setExportScope(e.target.value as 'active' | 'all')}
            className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
          >
            <option value="active">Active Year ({activeYear?.year})</option>
            <option value="all">All Loaded Years ({years.length})</option>
          </select>

          <button
            type="button"
            onClick={handleExcelExport}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Excel (.xlsx)
          </button>

          <button
            type="button"
            disabled={sheetBusy}
            onClick={() => void handleGoogleSheetsExport()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white disabled:opacity-60"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {sheetBusy ? 'Creating Google Sheet...' : 'Export to Google Sheets'}
          </button>
        </div>

        {exportMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
            <span>{exportMessage}</span>
            {sheetUrl && (
              <a
                href={sheetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                Open Google Spreadsheet
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {exportError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
            {exportError}
          </div>
        )}
      </section>
    </div>
  );
};
