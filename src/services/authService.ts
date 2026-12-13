import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
];

const googleProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  googleProvider.addScope(scope);
}
googleProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory OAuth access token cache ONLY (never stored in localStorage/sessionStorage)
let cachedWorkspaceToken: string | null = null;
let tokenListeners: Array<(token: string | null) => void> = [];

function notifyTokenListeners(token: string | null) {
  tokenListeners.forEach((cb) => cb(token));
}

export function subscribeWorkspaceToken(cb: (token: string | null) => void): () => void {
  tokenListeners.push(cb);
  cb(cachedWorkspaceToken);
  return () => {
    tokenListeners = tokenListeners.filter((listener) => listener !== cb);
  };
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceToken = null;
  notifyTokenListeners(null);
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedWorkspaceToken = null;
      notifyTokenListeners(null);
    }
    callback(user);
  });
}

export async function signInWithGoogle(): Promise<{ user: User; accessToken: string | null }> {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedWorkspaceToken = credential.accessToken;
    notifyTokenListeners(cachedWorkspaceToken);
  }
  return { user: result.user, accessToken: cachedWorkspaceToken };
}

export async function connectGoogleWorkspace(): Promise<string> {
  const workspaceProvider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    workspaceProvider.addScope(scope);
  }
  workspaceProvider.setCustomParameters({ prompt: 'consent select_account' });
  const result = await signInWithPopup(auth, workspaceProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google did not return an OAuth access token. Please allow requested permissions.');
  }
  cachedWorkspaceToken = credential.accessToken;
  notifyTokenListeners(cachedWorkspaceToken);
  return cachedWorkspaceToken;
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim() });
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function sendResetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function reloadCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  return auth.currentUser;
}

export async function logoutUser(): Promise<void> {
  cachedWorkspaceToken = null;
  notifyTokenListeners(null);
  await signOut(auth);
}
