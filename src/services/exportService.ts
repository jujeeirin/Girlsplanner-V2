import * as XLSX from 'xlsx';
import { MONTH_NAMES } from '../constants/themes';
import {
  AnnualGoal,
  CalendarEvent,
  HabitItem,
  HabitLog,
  JournalEntry,
  MonthlyMilestone,
  PlanningYear,
  TaskItem,
} from '../types/planner';
import { getWorkspaceAccessToken } from './authService';

export interface ExportSelection {
  summary: boolean;
  goals: boolean;
  milestones: boolean;
  tasks: boolean;
  habits: boolean;
  events: boolean;
  journals: boolean;
}

export interface ExportDataBundle {
  year: PlanningYear;
  goals: AnnualGoal[];
  milestones: MonthlyMilestone[];
  tasks: TaskItem[];
  habits: HabitItem[];
  habitLogs: HabitLog[];
  events: CalendarEvent[];
  journals: JournalEntry[];
}

function buildWorksheetMatrices(bundle: ExportDataBundle, selection: ExportSelection) {
  const sheets: Array<{ name: string; rows: Array<Array<string | number | boolean>> }> = [];

  if (selection.summary) {
    const completedGoals = bundle.goals.filter((g) => g.status === 'Completed').length;
    const avgGoalPct =
      bundle.goals.length > 0
        ? Math.round(
            bundle.goals.reduce((acc, g) => acc + g.completionPercentage, 0) / bundle.goals.length
          )
        : 0;
    const completedTasks = bundle.tasks.filter((t) => t.completed).length;

    sheets.push({
      name: 'Annual Summary',
      rows: [
        ['Girlsplanning Annual Export', bundle.year.title],
        ['Planning Year', bundle.year.year],
        ['Theme Word', bundle.year.themeWord || ''],
        ['Status', bundle.year.status],
        ['Exported At', new Date().toISOString()],
        ['', ''],
        ['Metric', 'Value'],
        ['Total Goals', bundle.goals.length],
        ['Completed Goals', completedGoals],
        ['Average Goal Completion (%)', avgGoalPct],
        ['Total Tasks', bundle.tasks.length],
        ['Completed Tasks', completedTasks],
        ['Active Habits', bundle.habits.filter((h) => !h.archived).length],
        ['Habit Completions Logged', bundle.habitLogs.filter((l) => l.completed).length],
        ['Calendar Events', bundle.events.length],
        ['Journal Entries', bundle.journals.length],
      ],
    });
  }

  if (selection.goals) {
    sheets.push({
      name: 'Goals',
      rows: [
        [
          'Title',
          'Category',
          'Priority',
          'Status',
          'Current Value',
          'Target Value',
          'Unit',
          'Completion (%)',
          'Start Date',
          'Deadline',
          'Description',
        ],
        ...bundle.goals.map((g) => [
          g.title,
          g.category,
          g.priority,
          g.status,
          g.currentValue,
          g.targetValue,
          g.unit || '',
          g.completionPercentage,
          g.startDate || '',
          g.deadline || '',
          g.description || '',
        ]),
      ],
    });
  }

  if (selection.milestones) {
    sheets.push({
      name: 'Monthly Milestones',
      rows: [
        ['Month', 'Title', 'Category', 'Status', 'Due Date', 'Description'],
        ...bundle.milestones.map((m) => [
          MONTH_NAMES[m.month - 1] || String(m.month),
          m.title,
          m.category || '',
          m.status,
          m.dueDate || '',
          m.description || '',
        ]),
      ],
    });
  }

  if (selection.tasks) {
    sheets.push({
      name: 'Tasks',
      rows: [
        ['Title', 'Category', 'Priority', 'Completed', 'Start Date', 'Deadline', 'Recurrence', 'Description'],
        ...bundle.tasks.map((t) => [
          t.title,
          t.category,
          t.priority,
          t.completed ? 'Yes' : 'No',
          t.startDate || '',
          t.deadline || '',
          t.recurrence,
          t.description || '',
        ]),
      ],
    });
  }

  if (selection.habits) {
    sheets.push({
      name: 'Habits',
      rows: [
        ['Habit', 'Category', 'Schedule', 'Target Days/Week', 'Archived', 'Total Completions'],
        ...bundle.habits.map((h) => [
          h.title,
          h.category,
          h.scheduleType,
          h.targetFrequency,
          h.archived ? 'Yes' : 'No',
          bundle.habitLogs.filter((l) => l.habitId === h.id && l.completed).length,
        ]),
      ],
    });
  }

  if (selection.events) {
    sheets.push({
      name: 'Calendar Events',
      rows: [
        ['Title', 'Category', 'Start', 'End', 'All Day', 'Timezone', 'Recurrence', 'Sync Status', 'Description'],
        ...bundle.events.map((e) => [
          e.title,
          e.category,
          e.start,
          e.end,
          e.allDay ? 'Yes' : 'No',
          e.timezone,
          e.recurrence,
          e.syncStatus,
          e.description || '',
        ]),
      ],
    });
  }

  if (selection.journals) {
    sheets.push({
      name: 'Journals & Notes',
      rows: [
        ['Date', 'Type', 'Title', 'Mood', 'Content', 'Accomplished', 'Learned', 'Grateful'],
        ...bundle.journals.map((j) => [
          j.date,
          j.type,
          j.title,
          j.mood || '',
          j.content,
          j.prompts?.accomplished || '',
          j.prompts?.learned || '',
          j.prompts?.grateful || '',
        ]),
      ],
    });
  }

  return sheets;
}

export function exportToExcelWorkbook(
  bundles: ExportDataBundle[],
  selection: ExportSelection
): string {
  const wb = XLSX.utils.book_new();

  bundles.forEach((bundle, idx) => {
    const sheets = buildWorksheetMatrices(bundle, selection);
    const prefix = bundles.length > 1 ? `${bundle.year.year} ` : '';
    sheets.forEach((sheet) => {
      const sheetName = `${prefix}${sheet.name}`.slice(0, 31);
      const ws = XLSX.utils.aoa_to_sheet(sheet.rows);
      XLSX.utils.book_append_sheet(wb, ws, sheetName || `Sheet${idx + 1}`);
    });
  });

  const fileLabel =
    bundles.length === 1
      ? `Girlsplanning_${bundles[0].year.year}.xlsx`
      : `Girlsplanning_All_Years.xlsx`;

  XLSX.writeFile(wb, fileLabel);
  return fileLabel;
}

export async function exportToGoogleSheets(
  bundle: ExportDataBundle,
  selection: ExportSelection
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Google Sheets export requires Google authorization. Please connect your Google account first.');
  }

  const sheets = buildWorksheetMatrices(bundle, selection);
  if (sheets.length === 0) {
    throw new Error('Please select at least one category to export.');
  }

  // 1. Create the new Google Spreadsheet with named worksheet tabs
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: `Girlsplanning — ${bundle.year.title}`,
      },
      sheets: sheets.map((s) => ({
        properties: { title: s.name },
      })),
    }),
  });

  if (!createRes.ok) {
    const err = await createRes.text();
    throw new Error(`Failed to create Google Spreadsheet (${createRes.status}): ${err}`);
  }

  const created = await createRes.json();
  const spreadsheetId = created.spreadsheetId as string;
  const spreadsheetUrl = created.spreadsheetUrl as string;

  // 2. Populate every worksheet using batchUpdate
  const data = sheets.map((s) => ({
    range: `'${s.name}'!A1`,
    majorDimension: 'ROWS',
    values: s.rows,
  }));

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data,
      }),
    }
  );

  if (!updateRes.ok) {
    const err = await updateRes.text();
    throw new Error(`Spreadsheet created, but populating values failed (${updateRes.status}): ${err}`);
  }

  return { spreadsheetId, spreadsheetUrl };
}
