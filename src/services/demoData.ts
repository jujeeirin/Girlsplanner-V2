import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_THEME_PREFERENCES,
} from '../constants/themes';
import {
  AnnualGoal,
  CalendarEvent,
  HabitItem,
  HabitLog,
  JournalEntry,
  MonthlyMilestone,
  PlanningYear,
  TaskItem,
  UserAccount,
  VisionBoard,
} from '../types/planner';
import { YearDataset } from './firestoreService';

function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function createDemoWorkspace(): {
  account: UserAccount;
  years: PlanningYear[];
  datasets: Record<string, YearDataset>;
} {
  const currentYear = new Date().getFullYear();
  const yearId = String(currentYear);
  const demoUid = 'demo_planner_user';

  const account: UserAccount = {
    ownerId: demoUid,
    displayName: 'Clara (Demo)',
    email: 'demo@girlsplanning.app',
    activeYearId: yearId,
    preferences: { ...DEFAULT_THEME_PREFERENCES },
    settings: { ...DEFAULT_NOTIFICATION_SETTINGS },
    entitlements: { plan: 'free', templatePacks: [] },
  };

  const years: PlanningYear[] = [
    {
      id: yearId,
      ownerId: demoUid,
      year: currentYear,
      title: `${currentYear} — Year of Graceful Focus`,
      themeWord: 'Radiance',
      status: 'active',
    },
    {
      id: String(currentYear - 1),
      ownerId: demoUid,
      year: currentYear - 1,
      title: `${currentYear - 1} — Foundation Year`,
      themeWord: 'Grounded',
      status: 'archived',
    },
  ];

  const goals: AnnualGoal[] = [
    {
      id: 'demo_goal_1',
      ownerId: demoUid,
      yearId,
      title: 'Launch Creative Design Studio Portfolio',
      description: 'Curate 6 flagship brand identity case studies and publish the studio booking site.',
      category: 'Career',
      startDate: `${currentYear}-01-10`,
      deadline: `${currentYear}-09-30`,
      priority: 'High',
      status: 'On Track',
      targetValue: 6,
      currentValue: 4,
      unit: 'case studies',
      completionPercentage: 67,
      imageUrl: '/src/assets/images/vision_creative_career_1797153144933.jpg',
      notes: 'Focus on typography systems and tactile print presentation.',
      milestones: [
        { id: 'gm1', level: 'Quarterly', title: 'Q1: Complete visual direction & copywriting', targetDate: `${currentYear}-03-31`, completed: true },
        { id: 'gm2', level: 'Monthly', title: 'Publish 4th brand case study', targetDate: `${currentYear}-06-30`, completed: true },
        { id: 'gm3', level: 'Weekly', title: 'Refine client inquiry workflow', targetDate: `${currentYear}-08-15`, completed: false },
      ],
      progressHistory: [
        { date: `${currentYear}-02-01`, value: 1, percentage: 17, note: 'First case study drafted' },
        { date: `${currentYear}-05-15`, value: 3, percentage: 50, note: 'Halfway milestone reached' },
        { date: `${currentYear}-08-01`, value: 4, percentage: 67, note: 'Fourth study published' },
      ],
    },
    {
      id: 'demo_goal_2',
      ownerId: demoUid,
      yearId,
      title: 'Build 6-Month Serenity Emergency Fund',
      description: 'Automate monthly transfers into high-yield savings while tracking mindful spending.',
      category: 'Finance',
      startDate: `${currentYear}-01-01`,
      deadline: `${currentYear}-12-15`,
      priority: 'Urgent',
      status: 'On Track',
      targetValue: 180000,
      currentValue: 135000,
      unit: 'THB',
      completionPercentage: 75,
      notes: 'Automated 15,000 THB transfer on the 1st of each month.',
      milestones: [
        { id: 'gm4', level: 'Quarterly', title: 'Reach 100k milestone by June', targetDate: `${currentYear}-06-30`, completed: true },
      ],
      progressHistory: [
        { date: `${currentYear}-03-01`, value: 45000, percentage: 25 },
        { date: `${currentYear}-07-01`, value: 105000, percentage: 58 },
        { date: `${currentYear}-10-01`, value: 135000, percentage: 75 },
      ],
    },
    {
      id: 'demo_goal_3',
      ownerId: demoUid,
      yearId,
      title: 'Complete Half-Marathon & Reformer Pilates Routine',
      description: 'Train 4 times per week with progressive tempo runs and restorative mobility.',
      category: 'Health & Fitness',
      startDate: `${currentYear}-02-01`,
      deadline: `${currentYear}-11-20`,
      priority: 'High',
      status: 'At Risk',
      targetValue: 21,
      currentValue: 12,
      unit: 'km endurance',
      completionPercentage: 57,
      imageUrl: '/src/assets/images/vision_wellness_sanctuary_1797153145452.jpg',
      milestones: [
        { id: 'gm5', level: 'Monthly', title: 'Run 15km comfortably on Sunday mornings', targetDate: `${currentYear}-10-01`, completed: false },
      ],
      progressHistory: [],
    },
    {
      id: 'demo_goal_4',
      ownerId: demoUid,
      yearId,
      title: 'Read 24 Books on Philosophy & Design',
      description: 'Evening reading ritual of 25 pages before sleep with monthly reading notes.',
      category: 'Personal Development',
      startDate: `${currentYear}-01-01`,
      deadline: `${currentYear}-12-31`,
      priority: 'Medium',
      status: 'In Progress',
      targetValue: 24,
      currentValue: 16,
      unit: 'books',
      completionPercentage: 67,
      milestones: [],
      progressHistory: [],
    },
    {
      id: 'demo_goal_5',
      ownerId: demoUid,
      yearId,
      title: 'Autumn Coastal Sabbatical in Southern Europe',
      description: 'Plan a 10-day slow travel itinerary with watercolor sketching and coastal walks.',
      category: 'Travel',
      startDate: `${currentYear}-03-01`,
      deadline: `${currentYear}-10-25`,
      priority: 'Low',
      status: 'Completed',
      targetValue: 10,
      currentValue: 10,
      unit: 'days planned',
      completionPercentage: 100,
      imageUrl: '/src/assets/images/vision_travel_coastal_1797153146187.jpg',
      milestones: [],
      progressHistory: [],
    },
  ];

  const milestones: MonthlyMilestone[] = [
    { id: 'dm1', ownerId: demoUid, yearId, month: 1, title: 'Set Annual Word & Budget', category: 'Finance', status: 'completed', dueDate: `${currentYear}-01-31` },
    { id: 'dm2', ownerId: demoUid, yearId, month: 2, title: 'Establish Morning Pilates Habit', category: 'Health & Fitness', status: 'completed', dueDate: `${currentYear}-02-28` },
    { id: 'dm3', ownerId: demoUid, yearId, month: 3, title: 'Publish Studio Case Study #1', category: 'Career', goalId: 'demo_goal_1', status: 'completed', dueDate: `${currentYear}-03-25` },
    { id: 'dm4', ownerId: demoUid, yearId, month: 4, title: 'Spring Home Declutter & Linen Refresh', category: 'Lifestyle', status: 'completed', dueDate: `${currentYear}-04-20` },
    { id: 'dm5', ownerId: demoUid, yearId, month: 5, title: 'Complete Japanese N4 Grammar Module', category: 'Education', status: 'completed', dueDate: `${currentYear}-05-30` },
    { id: 'dm6', ownerId: demoUid, yearId, month: 6, title: 'Mid-Year Financial Audit', category: 'Finance', goalId: 'demo_goal_2', status: 'completed', dueDate: `${currentYear}-06-28` },
    { id: 'dm7', ownerId: demoUid, yearId, month: 7, title: 'Host Summer Dinner for Close Friends', category: 'Relationships', status: 'completed', dueDate: `${currentYear}-07-22` },
    { id: 'dm8', ownerId: demoUid, yearId, month: 8, title: 'Publish Studio Case Study #4', category: 'Career', goalId: 'demo_goal_1', status: 'completed', dueDate: `${currentYear}-08-28` },
    { id: 'dm9', ownerId: demoUid, yearId, month: 9, title: '15km Endurance Milestone Run', category: 'Health & Fitness', goalId: 'demo_goal_3', status: 'delayed', dueDate: `${currentYear}-09-29` },
    { id: 'dm10', ownerId: demoUid, yearId, month: 10, title: 'Coastal Sabbatical Trip', category: 'Travel', goalId: 'demo_goal_5', status: 'completed', dueDate: `${currentYear}-10-20` },
    { id: 'dm11', ownerId: demoUid, yearId, month: 11, title: 'Final Portfolio Review & Launch', category: 'Career', goalId: 'demo_goal_1', status: 'active', dueDate: `${currentYear}-11-28` },
    { id: 'dm12', ownerId: demoUid, yearId, month: 12, title: 'Annual Reflection & Next Year Blueprint', category: 'Personal Development', status: 'upcoming', dueDate: `${currentYear}-12-28` },
  ];

  const tasks: TaskItem[] = [
    {
      id: 'dt1',
      ownerId: demoUid,
      yearId,
      title: 'Finalize portfolio typography & responsive grid',
      description: 'Polish EB Garamond display spacing and export high-DPI mockups.',
      startDate: todayIso(-1),
      deadline: todayIso(0),
      priority: 'High',
      category: 'Career',
      goalId: 'demo_goal_1',
      subtasks: [
        { id: 'st1', title: 'Review mobile spacing on 390px', completed: true },
        { id: 'st2', title: 'Upload final hero photography', completed: false },
      ],
      recurrence: 'none',
      reminderAt: `${todayIso(0)}T14:00`,
      completed: false,
    },
    {
      id: 'dt2',
      ownerId: demoUid,
      yearId,
      title: 'Transfer December savings allocation',
      description: 'Move 15,000 THB to Serenity Reserve account.',
      startDate: todayIso(0),
      deadline: todayIso(0),
      priority: 'Urgent',
      category: 'Finance',
      goalId: 'demo_goal_2',
      subtasks: [],
      recurrence: 'monthly',
      completed: true,
      completedAt: new Date().toISOString(),
    },
    {
      id: 'dt3',
      ownerId: demoUid,
      yearId,
      title: '30-minute tempo run at Lumpini Park',
      startDate: todayIso(1),
      deadline: todayIso(1),
      priority: 'Medium',
      category: 'Health & Fitness',
      goalId: 'demo_goal_3',
      subtasks: [],
      recurrence: 'weekly',
      completed: false,
    },
    {
      id: 'dt4',
      ownerId: demoUid,
      yearId,
      title: 'Order fresh peonies & handwritten thank-you cards',
      startDate: todayIso(-3),
      deadline: todayIso(-1),
      priority: 'Low',
      category: 'Relationships',
      subtasks: [],
      recurrence: 'none',
      completed: false,
    },
  ];

  const habits: HabitItem[] = [
    {
      id: 'dh1',
      ownerId: demoUid,
      yearId,
      title: 'Morning Matcha & 10-Min Gratitude',
      category: 'Personal Development',
      color: '#E9AFC8',
      icon: 'Sparkles',
      scheduleType: 'daily',
      customDays: [0, 1, 2, 3, 4, 5, 6],
      targetFrequency: 7,
      goalId: 'demo_goal_4',
      archived: false,
    },
    {
      id: 'dh2',
      ownerId: demoUid,
      yearId,
      title: 'Pilates or 5km Morning Run',
      category: 'Health & Fitness',
      color: '#E08C79',
      icon: 'Heart',
      scheduleType: 'custom',
      customDays: [1, 3, 5, 6],
      targetFrequency: 4,
      goalId: 'demo_goal_3',
      archived: false,
    },
    {
      id: 'dh3',
      ownerId: demoUid,
      yearId,
      title: '25 Pages Evening Reading',
      category: 'Education',
      color: '#9B87CC',
      icon: 'BookOpen',
      scheduleType: 'daily',
      customDays: [0, 1, 2, 3, 4, 5, 6],
      targetFrequency: 7,
      goalId: 'demo_goal_4',
      archived: false,
    },
  ];

  const habitLogs: HabitLog[] = [];
  for (let offset = 0; offset < 18; offset++) {
    const dStr = todayIso(-offset);
    habitLogs.push({
      id: `dh1_${dStr}`,
      ownerId: demoUid,
      yearId,
      habitId: 'dh1',
      date: dStr,
      completed: offset !== 5 && offset !== 12,
    });
    if (offset % 2 === 0) {
      habitLogs.push({
        id: `dh2_${dStr}`,
        ownerId: demoUid,
        yearId,
        habitId: 'dh2',
        date: dStr,
        completed: true,
      });
    }
    if (offset < 10) {
      habitLogs.push({
        id: `dh3_${dStr}`,
        ownerId: demoUid,
        yearId,
        habitId: 'dh3',
        date: dStr,
        completed: offset !== 3,
      });
    }
  }

  const events: CalendarEvent[] = [
    {
      id: 'de1',
      ownerId: demoUid,
      yearId,
      title: 'Creative Direction Client Call',
      description: 'Review spring packaging palette & deliverables.',
      start: `${todayIso(0)}T10:00`,
      end: `${todayIso(0)}T11:00`,
      allDay: false,
      timezone: 'Asia/Bangkok',
      category: 'Career',
      color: '#D47FA6',
      goalId: 'demo_goal_1',
      recurrence: 'none',
      reminderMinutes: 15,
      syncStatus: 'local',
    },
    {
      id: 'de2',
      ownerId: demoUid,
      yearId,
      title: 'Reformer Pilates Session',
      start: `${todayIso(0)}T17:30`,
      end: `${todayIso(0)}T18:30`,
      allDay: false,
      timezone: 'Asia/Bangkok',
      category: 'Health & Fitness',
      color: '#E08C79',
      goalId: 'demo_goal_3',
      recurrence: 'weekly',
      reminderMinutes: 30,
      syncStatus: 'local',
    },
    {
      id: 'de3',
      ownerId: demoUid,
      yearId,
      title: 'Monthly Financial Check-In',
      start: `${todayIso(2)}T09:00`,
      end: `${todayIso(2)}T10:00`,
      allDay: false,
      timezone: 'Asia/Bangkok',
      category: 'Finance',
      color: '#7BAE8F',
      goalId: 'demo_goal_2',
      recurrence: 'monthly',
      reminderMinutes: 15,
      syncStatus: 'local',
    },
  ];

  const visionBoards: VisionBoard[] = [
    {
      id: 'dvb1',
      ownerId: demoUid,
      yearId,
      title: `${currentYear} Aesthetic & Life Vision`,
      description: 'Visual anchors for calm ambition, wellness, and joyful travel.',
      items: [
        {
          id: 'vi1',
          type: 'image',
          title: 'Morning Sanctuary',
          content: 'Slow mornings surrounded by soft linen and fresh blooms.',
          imageUrl: '/src/assets/images/vision_wellness_sanctuary_1797153145452.jpg',
          category: 'Lifestyle',
          goalId: 'demo_goal_3',
          targetDate: `${currentYear}-11-20`,
          x: 24,
          y: 24,
          width: 280,
          height: 290,
          color: '#FFF9FC',
        },
        {
          id: 'vi2',
          type: 'image',
          title: 'Independent Studio',
          content: 'Creating meaningful design work from a sunlit studio.',
          imageUrl: '/src/assets/images/vision_creative_career_1797153144933.jpg',
          category: 'Career',
          goalId: 'demo_goal_1',
          targetDate: `${currentYear}-09-30`,
          x: 328,
          y: 24,
          width: 280,
          height: 290,
          color: '#FFF9FC',
        },
        {
          id: 'vi3',
          type: 'affirmation',
          title: 'Daily Affirmation',
          content: 'I move toward my goals with poise, warmth, and steady focus.',
          category: 'Personal Development',
          goalId: 'demo_goal_4',
          x: 632,
          y: 24,
          width: 260,
          height: 180,
          color: '#F8DCE8',
        },
        {
          id: 'vi4',
          type: 'image',
          title: 'Mediterranean Golden Hour',
          content: 'Restorative slow travel by the sea.',
          imageUrl: '/src/assets/images/vision_travel_coastal_1797153146187.jpg',
          category: 'Travel',
          goalId: 'demo_goal_5',
          targetDate: `${currentYear}-10-25`,
          x: 632,
          y: 228,
          width: 260,
          height: 260,
          color: '#FFF9FC',
        },
      ],
    },
  ];

  const journals: JournalEntry[] = [
    {
      id: 'dj1',
      ownerId: demoUid,
      yearId,
      type: 'daily',
      title: 'Quiet Sunday Reset & Priorities',
      date: todayIso(0),
      content: 'Took time this morning to review my monthly milestones over herbal tea. Feeling grounded about Q4 studio work.',
      prompts: {
        accomplished: 'Finalized the typography hierarchy for case study #4.',
        learned: 'Batching creative work before noon preserves energy.',
        improve: 'Protect evening wind-down time away from screens.',
        grateful: 'Warm morning sunlight and supportive friends.',
        tomorrowFocus: 'Send portfolio preview and complete 5km tempo run.',
      },
      mood: 'Serene',
      goalId: 'demo_goal_1',
      tags: ['gratitude', 'focus'],
    },
    {
      id: 'dj2',
      ownerId: demoUid,
      yearId,
      type: 'monthly',
      title: 'Autumn Momentum Reflection',
      date: todayIso(-7),
      content: 'Savings goal crossed 75% ahead of schedule. Need to recommit to running consistency.',
      prompts: {
        accomplished: 'Crossed 135,000 THB in emergency savings.',
        learned: 'Consistency beats intensity in endurance training.',
        improve: 'Schedule morning workouts directly on Google Calendar.',
        grateful: 'Steady freelance retainers and good health.',
        tomorrowFocus: 'Plan next week training blocks.',
      },
      mood: 'Inspired',
      goalId: 'demo_goal_2',
      tags: ['finance', 'reflection'],
    },
  ];

  const prevYearId = String(currentYear - 1);
  return {
    account,
    years,
    datasets: {
      [yearId]: {
        goals,
        milestones,
        tasks,
        habits,
        habitLogs,
        events,
        visionBoards,
        journals,
      },
      [prevYearId]: {
        goals: [
          {
            id: 'prev_g1',
            ownerId: demoUid,
            yearId: prevYearId,
            title: 'Establish Freelance Client Pipeline',
            category: 'Career',
            priority: 'High',
            status: 'Completed',
            targetValue: 10,
            currentValue: 10,
            unit: 'clients',
            completionPercentage: 100,
          },
        ],
        milestones: [],
        tasks: [],
        habits: [],
        habitLogs: [],
        events: [],
        visionBoards: [],
        journals: [],
      },
    },
  };
}
