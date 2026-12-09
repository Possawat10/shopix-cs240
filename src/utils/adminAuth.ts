import { hashPassword } from '../api/authApi';

const ADMIN_TAB_SESSION_KEY = 'shopix-cs240-admin-tab-session';
const DEFAULT_ADMIN_USERNAME = 'admin';
const DEFAULT_ADMIN_PASS_PLAIN = 'admin1234';

export interface AdminTabSession {
  username: string;
  loggedInAt: string;
}

export function getAdminTabSession(): AdminTabSession | null {
  try {
    const raw = window.sessionStorage.getItem(ADMIN_TAB_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') return null;
    const r = parsed as Record<string, unknown>;
    if (typeof r.username !== 'string' || !r.username.trim()) return null;
    return {
      username: r.username.trim(),
      loggedInAt:
        typeof r.loggedInAt === 'string'
          ? r.loggedInAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<boolean> {
  const cleanUser = username.trim().toLowerCase();
  if (cleanUser !== DEFAULT_ADMIN_USERNAME) return false;
  const [candidateHash, expectedHash] = await Promise.all([
    hashPassword(password),
    hashPassword(DEFAULT_ADMIN_PASS_PLAIN),
  ]);
  return candidateHash === expectedHash;
}

export function saveAdminTabSession(username: string): AdminTabSession {
  const session: AdminTabSession = {
    username: username.trim().toLowerCase(),
    loggedInAt: new Date().toISOString(),
  };
  try {
    window.sessionStorage.setItem(
      ADMIN_TAB_SESSION_KEY,
      JSON.stringify(session)
    );
  } catch {
    // ignore storage quota error
  }
  return session;
}

export function clearAdminTabSession(): void {
  try {
    window.sessionStorage.removeItem(ADMIN_TAB_SESSION_KEY);
  } catch {
    // ignore
  }
}
