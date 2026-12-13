# Girlsplanning — Setup, Architecture & Deployment Guide

> **Tagline:** Plan with Positivity. Live with Purpose.  
> **Philosophy:** See the bigger picture. Make meaningful progress. Never lose sight of your goals.

---

## 1. Project Folder Structure

```text
/
├── public/
│   ├── icon.svg                  # Brand vector icon
│   ├── apple-touch-icon.png      # 180x180 iOS Safari touch icon
│   ├── pwa-192x192.png           # PWA manifest icon (192x192)
│   ├── pwa-512x512.png           # PWA manifest icon (512x512)
│   └── pwa-maskable-512x512.png  # Maskable icon with 16% safe-zone padding
├── src/
│   ├── assets/images/            # Generated lifestyle & vision board imagery
│   ├── components/
│   │   ├── AuthScreen.tsx        # Google Sign-In, Email/Password, Forgot Password, Demo Mode
│   │   ├── CalendarView.tsx      # Year / Month / Week / Day views + Google Calendar sync
│   │   ├── ConfirmDialog.tsx     # Accessible confirmation modal for destructive actions
│   │   ├── DashboardView.tsx     # Annual Life Overview (8 sections)
│   │   ├── ErrorBoundary.tsx     # Graceful Firestore & runtime error boundary
│   │   ├── GoalsView.tsx         # Complete goal hierarchy, milestones, and progress history
│   │   ├── HabitsView.tsx        # Daily/weekly/monthly habit tracker & annual heatmap
│   │   ├── JournalView.tsx       # Daily, weekly, monthly, yearly reflections & notes
│   │   ├── PWAInstallButton.tsx  # In-app PWA install trigger & iOS Safari guide
│   │   ├── QuickAddModal.tsx     # Universal Quick Add for tasks, goals, events, habits, notes
│   │   ├── SettingsView.tsx      # 6 theme presets, custom colors, Excel & Google Sheets export
│   │   ├── TasksView.tsx         # Task manager with subtasks, recurrence & reminders
│   │   ├── VisionBoardView.tsx   # Draggable/resizable visual cards per planning year
│   │   └── YearManagerModal.tsx  # Unlimited planning years, archiving & selective carry-over
│   ├── constants/
│   │   └── themes.ts             # 6 pastel themes, 8 life categories, quotes, timezones
│   ├── context/
│   │   └── PlannerContext.tsx    # App state, Firestore hydration, offline sync & Google Calendar sync
│   ├── hooks/
│   │   ├── useOnlineStatus.ts    # Browser connectivity listener
│   │   └── usePWAInstall.ts      # beforeinstallprompt + standalone detection hook
│   ├── lib/
│   │   └── firebase.ts           # Firebase SDK initialization with named Firestore database & offline cache
│   ├── services/
│   │   ├── authService.ts        # Firebase Auth + in-memory OAuth access token management
│   │   ├── demoData.ts           # Explicit Demo Mode sample dataset
│   │   ├── exportService.ts      # Multi-sheet .xlsx export & Google Sheets API v4 exporter
│   │   ├── firestoreService.ts   # Typed Firestore CRUD & Firebase Storage uploads
│   │   ├── googleCalendarService.ts # Google Calendar v3 REST client
│   │   └── notificationService.ts   # Browser & PWA Notification API helper
│   ├── types/
│   │   └── planner.ts            # Domain TypeScript interfaces
│   ├── App.tsx                   # Responsive layout shell (Desktop, Tablet, Mobile)
│   ├── index.css                 # Tailwind CSS v4 + CSS theme variables + dark variant
│   └── main.tsx                  # React entry point
├── firebase-applet-config.json   # Provisioned Firebase project configuration
├── firebase-blueprint.json       # Entity & Firestore path schema blueprint
├── firestore.rules               # Hardened Firestore Security Rules
├── firestore.rules.test.ts       # Dirty Dozen adversarial security verification specs
├── security_spec.md              # Security invariants documentation
├── eslint.config.js              # ESLint security rules config
├── vite.config.ts                # Vite + VitePWA manifest & Workbox offline service worker
└── .env.example                  # Environment variable template
```

---

## 2. Firebase Setup Instructions

1. **Provisioned Configuration**: `firebase-applet-config.json` is already configured for this project (`projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId`, `storageBucket`).
2. **Authentication Providers**:
   - **Google Sign-In** is enabled by default.
   - To enable **Email & Password** registration/login, open the **Firebase Console** -> **Authentication** -> **Sign-in method** -> enable **Email/Password**.
3. **Security Rules**:
   - `firestore.rules` is deployed and validated against `@firebase/eslint-plugin-security-rules`.
   - Every collection under `users/{userId}` enforces strict owner-only read/write isolation and email verification (`request.auth.token.email_verified == true`) for writes.
4. **Firebase Storage (for file attachments & uploaded images)**:
   - In Firebase Console -> **Storage**, ensure Storage is initialized and add user-scoped Storage rules (`match /users/{userId}/{allPaths=**} { allow read, write: if request.auth != null && request.auth.uid == userId; }`).

---

## 3. Environment Variable Examples

See `.env.example`:

```env
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="MY_APP_URL"
```

Note: Client-side Firebase configuration uses `firebase-applet-config.json`, and Google OAuth tokens are obtained client-side via Firebase `GoogleAuthProvider` and stored strictly in memory (never in `localStorage` or `server` secrets).

---

## 4. Google OAuth 2.0 Setup (Calendar & Sheets)

The application requests least-privilege Google Workspace scopes during sign-in / connection:
- `https://www.googleapis.com/auth/calendar.events`
- `https://www.googleapis.com/auth/calendar.calendarlist.readonly`
- `https://www.googleapis.com/auth/spreadsheets`
- `https://www.googleapis.com/auth/drive.file`

If deploying to your own custom domain or Vercel URL:
1. Open **Google Cloud Console** -> **APIs & Services** -> **Enabled APIs** and ensure **Google Calendar API**, **Google Sheets API**, and **Google Drive API** are enabled.
2. Under **Firebase Console** -> **Authentication** -> **Settings** -> **Authorized domains**, add your Vercel production domain (e.g., `girlsplanning.vercel.app`).
3. Under **Google Cloud Console** -> **OAuth consent screen**, add authorized test users (if in Testing mode) or publish the consent screen for production users.

---

## 5. Vercel Deployment Instructions

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the repository in **Vercel** (`https://vercel.com/new`).
3. Framework Preset: **Vite**.
4. Build Command: `npm run build`.
5. Output Directory: `dist`.
6. Deploy and add the resulting `*.vercel.app` domain to **Firebase Authentication > Authorized domains**.

---

## 6. Testing & Verification

Run the following checks before releasing:
- TypeScript check: `npm run lint` (`tsc --noEmit`)
- Production build & PWA bundle generation: `npm run build`
- Firestore Security Rules audit: `npx eslint firestore.rules`
- Functional checks:
  1. Sign in with Google or try **Demo Mode**.
  2. Switch between the 6 preset themes and Light/Dark mode in **Settings**.
  3. Create a Goal, Task, Habit log, Calendar event (Year/Month/Week/Day), Vision Board card, and Journal entry.
  4. Create a new Planning Year and verify prior year data remains untouched.
  5. Export an `.xlsx` workbook and test Google Calendar / Google Sheets sync with your Google account.
  6. Test offline mode in Browser DevTools (Network -> Offline) to verify cached assets and offline status banner.
