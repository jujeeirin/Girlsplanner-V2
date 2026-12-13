import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Mail, Sparkles } from 'lucide-react';
import {
  loginWithEmail,
  registerWithEmail,
  sendResetPassword,
  signInWithGoogle,
} from '../services/authService';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  onEnterDemoMode: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onEnterDemoMode }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else if (mode === 'register') {
        if (password.length < 6) {
          throw new Error('Please choose a password of at least 6 characters.');
        }
        await registerWithEmail(name, email, password);
        setNotice(
          'Account created! A verification email has been sent to your inbox. Please verify your email before syncing to cloud storage.'
        );
      } else {
        await sendResetPassword(email);
        setNotice('Password reset instructions have been sent to your email address.');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/operation-not-allowed')) {
        setError(
          'Email/Password sign-in is not yet enabled in this Firebase project. Use "Sign in with Google" above, or enable Email/Password under Authentication > Sign-in method in Firebase Console.'
        );
      } else {
        setError(raw.replace('Firebase: ', ''));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--gp-bg)] text-[var(--gp-text)] flex flex-col">
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="font-display text-2xl font-semibold tracking-tight whitespace-nowrap shrink-0">
          Girlsplanning
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onEnterDemoMode}
            className="px-4 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-surface)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50 transition-colors whitespace-nowrap shrink-0"
          >
            Explore Demo Mode
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl overflow-hidden border border-[var(--gp-border)] bg-[var(--gp-surface)]">
          <div className="relative h-72 sm:h-96 lg:h-[420px] w-full overflow-hidden bg-[var(--gp-secondary)]">
            <img
              src="/src/assets/images/girlsplanning_desk_hero_1797153143890.jpg"
              alt="Sunlit linen planner workspace with ceramic cup and brass pen"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white">
              <p className="text-xs tracking-wide uppercase opacity-90">Personal Life Planning Suite</p>
              <h1 className="mt-1 font-display text-3xl sm:text-5xl font-medium leading-tight">
                Plan with Positivity. Live with Purpose.
              </h1>
            </div>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <h3 className="font-editorial text-lg font-semibold">Annual Clarity</h3>
              <p className="mt-1 text-sm text-[var(--gp-muted)] leading-relaxed">
                See all twelve months, life balance categories, and yearly progress at a glance.
              </p>
            </div>
            <div>
              <h3 className="font-editorial text-lg font-semibold">Mindful Routines</h3>
              <p className="mt-1 text-sm text-[var(--gp-muted)] leading-relaxed">
                Connect daily habits, tasks, and calendar blocks directly to your bigger goals.
              </p>
            </div>
            <div>
              <h3 className="font-editorial text-lg font-semibold">Private & Portable</h3>
              <p className="mt-1 text-sm text-[var(--gp-muted)] leading-relaxed">
                Sync with Google Calendar, export to Excel or Google Sheets, and use offline as a PWA.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-center rounded-3xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 sm:p-9">
          <div>
            <p className="text-xs font-medium text-[var(--gp-muted)]">
              Welcome to your personal sanctuary
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold">
              {mode === 'login' && 'Sign in to your planner'}
              {mode === 'register' && 'Create your planner account'}
              {mode === 'reset' && 'Reset your password'}
            </h2>
          </div>

          <div className="mt-6">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGoogleSignIn()}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">Sign in with Google</span>
              </div>
            </button>
          </div>

          <div className="my-6 flex items-center gap-3 text-xs text-[var(--gp-muted)]">
            <div className="h-px flex-1 bg-[var(--gp-border)]" />
            <span>or continue with email</span>
            <div className="h-px flex-1 bg-[var(--gp-border)]" />
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1.5">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Sophia"
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[var(--gp-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[var(--gp-accent)]"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[var(--gp-accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gp-muted)] hover:text-[var(--gp-text)]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: 'var(--gp-accent)' }}
            >
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : mode === 'register'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--gp-muted)]">
            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                    setNotice(null);
                  }}
                  className="hover:text-[var(--gp-text)] underline underline-offset-2"
                >
                  Create an account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                    setNotice(null);
                  }}
                  className="hover:text-[var(--gp-text)] underline underline-offset-2"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
                className="hover:text-[var(--gp-text)] underline underline-offset-2"
              >
                Back to Sign In
              </button>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-[var(--gp-border)] flex items-center justify-between gap-3">
            <span className="text-xs text-[var(--gp-muted)]">Want to preview first?</span>
            <button
              type="button"
              onClick={onEnterDemoMode}
              className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
              style={{ color: 'var(--gp-accent)' }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Try Interactive Demo Mode
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
