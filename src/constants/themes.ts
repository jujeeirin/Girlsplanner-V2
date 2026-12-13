import { LifeCategory, NotificationSettings, ThemePreferences, ThemePresetId } from '../types/planner';

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  subtitle: string;
  primary: string;
  background: string;
  surface: string;
  secondary: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
}

export const LIFE_CATEGORIES: LifeCategory[] = [
  'Career',
  'Finance',
  'Health & Fitness',
  'Personal Development',
  'Education',
  'Relationships',
  'Lifestyle',
  'Travel',
];

export const DEFAULT_CATEGORY_COLORS: Record<LifeCategory, string> = {
  Career: '#D47FA6',
  Finance: '#7BAE8F',
  'Health & Fitness': '#E08C79',
  'Personal Development': '#9B87CC',
  Education: '#76A7D6',
  Relationships: '#E59BB5',
  Lifestyle: '#D6B06A',
  Travel: '#6EB5B8',
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'cotton-candy',
    name: 'Cotton Candy',
    subtitle: 'Soft rose & porcelain blush',
    primary: '#E9AFC8',
    background: '#FFF9FC',
    surface: '#FFFFFF',
    secondary: '#F8DCE8',
    text: '#51434B',
    muted: '#8E7D86',
    border: '#F0E3EA',
    accent: '#C76D97',
  },
  {
    id: 'lavender-dream',
    name: 'Lavender Dream',
    subtitle: 'Quiet lilac & soft mist',
    primary: '#B9A5E2',
    background: '#FAF8FE',
    surface: '#FFFFFF',
    secondary: '#EAE3FA',
    text: '#463F57',
    muted: '#867E9A',
    border: '#EAE4F4',
    accent: '#866BC7',
  },
  {
    id: 'butter-cream',
    name: 'Butter Cream',
    subtitle: 'Warm vanilla & honey gold',
    primary: '#E6C27A',
    background: '#FFFDF6',
    surface: '#FFFFFF',
    secondary: '#FAF0D4',
    text: '#524938',
    muted: '#8F8370',
    border: '#F2E9D2',
    accent: '#B98C35',
  },
  {
    id: 'sage-garden',
    name: 'Sage Garden',
    subtitle: 'Botanical eucalyptus & linen',
    primary: '#9BBFA9',
    background: '#F7FBF8',
    surface: '#FFFFFF',
    secondary: '#E1EFE6',
    text: '#3D4D43',
    muted: '#74877C',
    border: '#DFECE3',
    accent: '#5A8C6D',
  },
  {
    id: 'baby-blue',
    name: 'Baby Blue',
    subtitle: 'Clear morning sky & powder',
    primary: '#9EC5E8',
    background: '#F7FBFF',
    surface: '#FFFFFF',
    secondary: '#E0EFFB',
    text: '#3B4957',
    muted: '#788899',
    border: '#DFECF7',
    accent: '#578EC4',
  },
  {
    id: 'peach-blossom',
    name: 'Peach Blossom',
    subtitle: 'Sunlit apricot & warm cream',
    primary: '#F0B29A',
    background: '#FFF9F6',
    surface: '#FFFFFF',
    secondary: '#FCE5DC',
    text: '#54413B',
    muted: '#947D76',
    border: '#F5E4DD',
    accent: '#CC7354',
  },
];

export const DEFAULT_THEME_PREFERENCES: ThemePreferences = {
  presetId: 'cotton-candy',
  mode: 'light',
  primaryColor: '#E9AFC8',
  backgroundColor: '#FFF9FC',
  accentColor: '#C76D97',
  categoryColors: { ...DEFAULT_CATEGORY_COLORS },
  eventDefaultColor: '#E9AFC8',
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  browserNotifications: false,
  dailyReminderTime: '08:30',
  eventLeadMinutes: 15,
  timezone: 'Asia/Bangkok',
};

export const SUPPORTED_TIMEZONES = [
  'Asia/Bangkok',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Asia/Seoul',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
];

export const DAILY_QUOTES = [
  {
    text: 'Small, intentional choices made every morning quietly build an extraordinary year.',
    author: 'Girlsplanning Journal',
  },
  {
    text: 'See the bigger picture. Make meaningful progress. Never lose sight of your goals.',
    author: 'Girlsplanning Philosophy',
  },
  {
    text: 'Clarity comes from gentle consistency, not perfection.',
    author: 'Morning Reflection',
  },
  {
    text: 'Design your days with the same care you give to your biggest dreams.',
    author: 'Intentional Living',
  },
  {
    text: 'Every milestone begins as a quiet promise you keep to yourself.',
    author: 'Annual Review',
  },
  {
    text: 'Graceful discipline turns distant ambitions into calm daily rituals.',
    author: 'Habit Notes',
  },
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const SHORT_MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
