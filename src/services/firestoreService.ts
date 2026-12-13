import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_THEME_PREFERENCES,
  MONTH_NAMES,
} from '../constants/themes';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  AnnualGoal,
  CalendarEvent,
  HabitItem,
  HabitLog,
  IntegrationMeta,
  JournalEntry,
  MonthlyMilestone,
  PlanningYear,
  TaskItem,
  UserAccount,
  VisionBoard,
} from '../types/planner';

export function makeId(prefix = 'gp'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

export async function ensureUserAccountAndDefaultYear(
  uid: string,
  displayName: string,
  email?: string,
  photoUrl?: string
): Promise<{ account: UserAccount; years: PlanningYear[] }> {
  const userRef = doc(db, 'users', uid);
  const currentYear = new Date().getFullYear();
  const defaultYearId = String(currentYear);

  try {
    const snap = await getDoc(userRef);
    let account: UserAccount;

    if (!snap.exists()) {
      account = {
        ownerId: uid,
        displayName: displayName || 'Planner',
        email: email || '',
        photoUrl: photoUrl || '',
        activeYearId: defaultYearId,
        preferences: DEFAULT_THEME_PREFERENCES,
        settings: DEFAULT_NOTIFICATION_SETTINGS,
        entitlements: { plan: 'free', templatePacks: [] },
      };
      await setDoc(userRef, {
        ...stripUndefined(account as unknown as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      account = snap.data() as UserAccount;
    }

    const yearsCol = collection(db, 'users', uid, 'years');
    const yearsQ = query(yearsCol, where('ownerId', '==', uid), limit(25));
    const yearsSnap = await getDocs(yearsQ);
    let years = yearsSnap.docs.map((d) => d.data() as PlanningYear);

    if (years.length === 0) {
      const yearObj: PlanningYear = {
        id: defaultYearId,
        ownerId: uid,
        year: currentYear,
        title: `${currentYear} — Year of Intention`,
        themeWord: 'Purpose',
        status: 'active',
      };
      await setDoc(doc(db, 'users', uid, 'years', defaultYearId), {
        ...yearObj,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      years = [yearObj];
    }

    years.sort((a, b) => b.year - a.year);
    return { account, years };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function updateUserAccount(
  uid: string,
  updates: Partial<Pick<UserAccount, 'displayName' | 'email' | 'photoUrl' | 'activeYearId' | 'preferences' | 'settings'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...stripUndefined(updates as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface YearDataset {
  goals: AnnualGoal[];
  milestones: MonthlyMilestone[];
  tasks: TaskItem[];
  habits: HabitItem[];
  habitLogs: HabitLog[];
  events: CalendarEvent[];
  visionBoards: VisionBoard[];
  journals: JournalEntry[];
}

export async function loadYearDataset(uid: string, yearId: string): Promise<YearDataset> {
  const basePath = `users/${uid}/years/${yearId}`;
  try {
    const [
      goalsSnap,
      milestonesSnap,
      tasksSnap,
      habitsSnap,
      logsSnap,
      eventsSnap,
      boardsSnap,
      journalsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, `${basePath}/goals`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${basePath}/monthlyMilestones`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `${basePath}/tasks`), where('ownerId', '==', uid), limit(400))),
      getDocs(query(collection(db, `${basePath}/habits`), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, `${basePath}/habitLogs`), where('ownerId', '==', uid), limit(1000))),
      getDocs(query(collection(db, `${basePath}/calendarEvents`), where('ownerId', '==', uid), limit(400))),
      getDocs(query(collection(db, `${basePath}/visionBoards`), where('ownerId', '==', uid), limit(30))),
      getDocs(query(collection(db, `${basePath}/journals`), where('ownerId', '==', uid), limit(300))),
    ]);

    return {
      goals: goalsSnap.docs.map((d) => d.data() as AnnualGoal),
      milestones: milestonesSnap.docs.map((d) => d.data() as MonthlyMilestone),
      tasks: tasksSnap.docs.map((d) => d.data() as TaskItem),
      habits: habitsSnap.docs.map((d) => d.data() as HabitItem),
      habitLogs: logsSnap.docs.map((d) => d.data() as HabitLog),
      events: eventsSnap.docs.map((d) => d.data() as CalendarEvent),
      visionBoards: boardsSnap.docs.map((d) => d.data() as VisionBoard),
      journals: journalsSnap.docs.map((d) => d.data() as JournalEntry),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, basePath);
  }
}

export async function saveEntity<T extends { id: string }>(
  uid: string,
  yearId: string,
  subcollection: string,
  item: T,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}/years/${yearId}/${subcollection}/${item.id}`;
  try {
    const refDoc = doc(db, path);
    const cleaned = stripUndefined(item as unknown as Record<string, unknown>);
    if (isNew) {
      await setDoc(refDoc, {
        ...cleaned,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { id: _id, ownerId: _ownerId, yearId: _yearId, createdAt: _createdAt, ...rest } = cleaned;
      await updateDoc(refDoc, {
        ...rest,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteEntity(
  uid: string,
  yearId: string,
  subcollection: string,
  itemId: string
): Promise<void> {
  const path = `users/${uid}/years/${yearId}/${subcollection}/${itemId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createPlanningYearWithTemplate(
  uid: string,
  newYear: number,
  title: string,
  themeWord: string,
  copyGoals: AnnualGoal[],
  copyHabits: HabitItem[],
  includeStarterMilestones: boolean
): Promise<PlanningYear> {
  const yearId = String(newYear);
  const yearPath = `users/${uid}/years/${yearId}`;
  try {
    const existingSnap = await getDoc(doc(db, yearPath));
    if (existingSnap.exists()) {
      throw new Error(`Planning year ${newYear} already exists. Switch to it instead of overwriting.`);
    }

    const yearDoc: PlanningYear = {
      id: yearId,
      ownerId: uid,
      year: newYear,
      title: title.trim() || `${newYear} — Year of Purpose`,
      themeWord: themeWord.trim() || 'Clarity',
      status: 'active',
    };

    const batch = writeBatch(db);
    batch.set(doc(db, yearPath), {
      ...yearDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const g of copyGoals) {
      const newGoalId = makeId('goal');
      const goalCopy: AnnualGoal = {
        id: newGoalId,
        ownerId: uid,
        yearId,
        title: g.title,
        description: g.description || '',
        category: g.category,
        startDate: `${newYear}-01-01`,
        deadline: `${newYear}-12-31`,
        priority: g.priority,
        status: 'Not Started',
        targetValue: g.targetValue,
        currentValue: 0,
        unit: g.unit || '',
        completionPercentage: 0,
        notes: g.notes || '',
        milestones: [],
        progressHistory: [],
      };
      batch.set(doc(db, `${yearPath}/goals/${newGoalId}`), {
        ...stripUndefined(goalCopy as unknown as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const h of copyHabits) {
      const newHabitId = makeId('hab');
      const habitCopy: HabitItem = {
        id: newHabitId,
        ownerId: uid,
        yearId,
        title: h.title,
        category: h.category,
        color: h.color,
        icon: h.icon,
        scheduleType: h.scheduleType,
        customDays: h.customDays || [],
        targetFrequency: h.targetFrequency,
        archived: false,
      };
      batch.set(doc(db, `${yearPath}/habits/${newHabitId}`), {
        ...stripUndefined(habitCopy as unknown as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (includeStarterMilestones) {
      const starterMonths = [
        { month: 1, title: 'Q1 Foundation & Intention Setting', status: 'active' as const },
        { month: 4, title: 'Q2 Momentum & Mid-Spring Review', status: 'upcoming' as const },
        { month: 7, title: 'Mid-Year Reset & Alignment', status: 'upcoming' as const },
        { month: 10, title: 'Q4 Final Sprint & Harvest', status: 'upcoming' as const },
      ];
      for (const m of starterMonths) {
        const mid = makeId('ms');
        const ms: MonthlyMilestone = {
          id: mid,
          ownerId: uid,
          yearId,
          month: m.month,
          title: m.title,
          description: `${MONTH_NAMES[m.month - 1]} checkpoint for ${newYear}`,
          category: 'Personal Development',
          status: m.status,
          dueDate: `${newYear}-${String(m.month).padStart(2, '0')}-28`,
        };
        batch.set(doc(db, `${yearPath}/monthlyMilestones/${mid}`), {
          ...ms,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return yearDoc;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, yearPath);
  }
}

export async function updatePlanningYearStatus(
  uid: string,
  yearId: string,
  updates: Partial<Pick<PlanningYear, 'title' | 'themeWord' | 'status'>>
): Promise<void> {
  const path = `users/${uid}/years/${yearId}`;
  try {
    await updateDoc(doc(db, path), {
      ...stripUndefined(updates as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadIntegrationMeta(uid: string, integrationId: string): Promise<IntegrationMeta | null> {
  const path = `users/${uid}/integrations/${integrationId}`;
  try {
    const snap = await getDoc(doc(db, path));
    return snap.exists() ? (snap.data() as IntegrationMeta) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveIntegrationMeta(uid: string, meta: IntegrationMeta): Promise<void> {
  const path = `users/${uid}/integrations/${meta.id}`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) {
      await setDoc(doc(db, path), {
        ...stripUndefined(meta as unknown as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { id: _id, ownerId: _ownerId, provider: _provider, createdAt: _createdAt, ...rest } = stripUndefined(
        meta as unknown as Record<string, unknown>
      );
      await updateDoc(doc(db, path), {
        ...rest,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function uploadPlannerImage(uid: string, folder: string, file: File): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileRef = ref(storage, `users/${uid}/${folder}/${Date.now()}_${safeName}`);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
}
