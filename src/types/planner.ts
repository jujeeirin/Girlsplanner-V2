export type LifeCategory =
  | 'Career'
  | 'Finance'
  | 'Health & Fitness'
  | 'Personal Development'
  | 'Education'
  | 'Relationships'
  | 'Lifestyle'
  | 'Travel';

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Urgent';

export type GoalStatus =
  | 'Not Started'
  | 'In Progress'
  | 'On Track'
  | 'At Risk'
  | 'Completed'
  | 'Paused';

export type ThemePresetId =
  | 'cotton-candy'
  | 'lavender-dream'
  | 'butter-cream'
  | 'sage-garden'
  | 'baby-blue'
  | 'peach-blossom';

export interface ThemePreferences {
  presetId: ThemePresetId;
  mode: 'light' | 'dark';
  primaryColor: string;
  backgroundColor: string;
  accentColor: string;
  categoryColors: Record<LifeCategory, string>;
  eventDefaultColor: string;
}

export interface NotificationSettings {
  browserNotifications: boolean;
  dailyReminderTime: string;
  eventLeadMinutes: number;
  timezone: string;
}

export interface UserAccount {
  ownerId: string;
  displayName: string;
  email?: string;
  photoUrl?: string;
  activeYearId: string;
  preferences: ThemePreferences;
  settings: NotificationSettings;
  entitlements: {
    plan: 'free' | 'lifetime' | 'pro_templates';
    templatePacks?: string[];
  };
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlanningYear {
  id: string;
  ownerId: string;
  year: number;
  title: string;
  themeWord?: string;
  status: 'active' | 'archived';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GoalMilestoneItem {
  id: string;
  level: 'Quarterly' | 'Monthly' | 'Weekly';
  title: string;
  targetDate: string;
  completed: boolean;
}

export interface GoalProgressPoint {
  date: string;
  value: number;
  percentage: number;
  note?: string;
}

export interface AnnualGoal {
  id: string;
  ownerId: string;
  yearId: string;
  title: string;
  description?: string;
  category: LifeCategory;
  startDate?: string;
  deadline?: string;
  priority: PriorityLevel;
  status: GoalStatus;
  targetValue: number;
  currentValue: number;
  unit?: string;
  completionPercentage: number;
  imageUrl?: string;
  notes?: string;
  milestones?: GoalMilestoneItem[];
  progressHistory?: GoalProgressPoint[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MonthlyMilestone {
  id: string;
  ownerId: string;
  yearId: string;
  month: number; // 1-12
  title: string;
  description?: string;
  category?: LifeCategory;
  goalId?: string;
  status: 'upcoming' | 'active' | 'completed' | 'delayed';
  dueDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  yearId: string;
  title: string;
  description?: string;
  startDate?: string;
  deadline?: string;
  priority: PriorityLevel;
  category: LifeCategory;
  goalId?: string;
  milestoneId?: string;
  subtasks?: SubtaskItem[];
  notes?: string;
  attachmentName?: string;
  attachmentUrl?: string;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  reminderAt?: string;
  completed: boolean;
  completedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitItem {
  id: string;
  ownerId: string;
  yearId: string;
  title: string;
  category: LifeCategory;
  color: string;
  icon: string;
  scheduleType: 'daily' | 'weekly' | 'custom';
  customDays?: number[]; // 0=Sun..6=Sat
  targetFrequency: number; // days per week
  goalId?: string;
  archived: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitLog {
  id: string;
  ownerId: string;
  yearId: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CalendarEvent {
  id: string;
  ownerId: string;
  yearId: string;
  title: string;
  description?: string;
  start: string; // YYYY-MM-DD or YYYY-MM-DDTHH:mm
  end: string;
  allDay: boolean;
  timezone: string;
  category: LifeCategory;
  color: string;
  goalId?: string;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  reminderMinutes?: number;
  googleEventId?: string;
  syncStatus: 'local' | 'synced' | 'error';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VisionBoardItem {
  id: string;
  type: 'image' | 'quote' | 'affirmation' | 'text';
  title?: string;
  content: string;
  imageUrl?: string;
  category: LifeCategory;
  goalId?: string;
  targetDate?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
}

export interface VisionBoard {
  id: string;
  ownerId: string;
  yearId: string;
  title: string;
  description?: string;
  items: VisionBoardItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JournalPrompts {
  accomplished?: string;
  learned?: string;
  improve?: string;
  grateful?: string;
  tomorrowFocus?: string;
}

export interface JournalEntry {
  id: string;
  ownerId: string;
  yearId: string;
  type: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'note';
  title: string;
  date: string; // YYYY-MM-DD
  content: string;
  prompts?: JournalPrompts;
  mood?: string;
  goalId?: string;
  tags?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IntegrationMeta {
  id: string;
  ownerId: string;
  provider: 'google_calendar' | 'google_sheets';
  connected: boolean;
  syncMode: 'import' | 'export' | 'bidirectional';
  selectedCalendarId?: string;
  selectedCalendarName?: string;
  lastSyncAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NavSection =
  | 'dashboard'
  | 'goals'
  | 'calendar'
  | 'tasks'
  | 'habits'
  | 'vision'
  | 'journal'
  | 'settings';

export type CalendarViewMode = 'year' | 'month' | 'week' | 'day';
