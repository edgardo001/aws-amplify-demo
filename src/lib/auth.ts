import { createHmac, timingSafeEqual } from 'node:crypto';
import type { AstroCookies } from 'astro';
import { createAmplifyClient, isAmplifyConfigured } from './amplify';

export { isAmplifyConfigured };

export type UserRole = 'admin' | 'agent';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  accessToken?: string;
}

export interface DemoProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

const SESSION_COOKIE = 'nexus_crm_session';
const FALLBACK_DEV_SECRET = 'nexus-crm-dev-only-hmac-secret-key-2026';

const DEMO_USERS: Record<string, { password: string; user: SessionUser }> = {
  'admin@nexuscrm.cl': {
    password: 'admin123',
    user: {
      id: 'usr-admin-01',
      email: 'admin@nexuscrm.cl',
      name: 'Carolina Méndez',
      role: 'admin',
    },
  },
  'agente@nexuscrm.cl': {
    password: 'agente123',
    user: {
      id: 'usr-agent-01',
      email: 'agente@nexuscrm.cl',
      name: 'Matías Rojas',
      role: 'agent',
    },
  },
  'camila@nexuscrm.cl': {
    password: 'camila123',
    user: {
      id: 'usr-agent-02',
      email: 'camila@nexuscrm.cl',
      name: 'Camila Fuentes',
      role: 'agent',
    },
  },
};

function getAuthSecret(): string {
  const envSecret =
    (import.meta.env as Record<string, string | undefined>).AUTH_SECRET ||
    (typeof process !== 'undefined' ? process.env.AUTH_SECRET : undefined) ||
    '';
  const trimmed = envSecret.trim();
  if (trimmed.length >= 16) {
    return trimmed;
  }
  return FALLBACK_DEV_SECRET;
}

function signPayload(payloadB64: string): string {
  return createHmac('sha256', getAuthSecret()).update(payloadB64).digest('base64url');
}

function verifySignature(payloadB64: string, signatureB64: string): boolean {
  const expected = signPayload(payloadB64);
  const expectedBuf = Buffer.from(expected, 'utf-8');
  const providedBuf = Buffer.from(signatureB64, 'utf-8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, providedBuf);
}

export function listDemoProfiles(): DemoProfile[] {
  return Object.values(DEMO_USERS).map(({ user }) => ({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  }));
}

export async function authenticateUser(
  email: string,
  password: string
): Promise<SessionUser | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) return null;

  if (isAmplifyConfigured()) {
    try {
      const authClient = createAmplifyClient();
      const { data, error } = await authClient.auth.signIn.email({
        email: normalizedEmail,
        password,
      });

      if (!error && data?.user) {
        const accessToken = data.session?.access_token;
        let role: UserRole = 'agent';
        let name = data.user.name || normalizedEmail.split('@')[0];

        if (accessToken) {
          const authedDb = createAmplifyClient(accessToken);
          const { data: profile } = await authedDb
            .from('crm_profiles')
            .select('full_name, role')
            .eq('user_id', data.user.id)
            .maybeSingle();

          if (profile) {
            name = profile.full_name || name;
            role = profile.role === 'admin' ? 'admin' : 'agent';
          }
        }

        return {
          id: data.user.id,
          email: data.user.email ?? normalizedEmail,
          name,
          role,
          accessToken,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  const demo = DEMO_USERS[normalizedEmail];
  if (demo && demo.password === password) {
    return { ...demo.user };
  }

  return null;
}

export function setSessionCookie(cookies: AstroCookies, user: SessionUser): void {
  const payloadB64 = Buffer.from(JSON.stringify(user), 'utf-8').toString('base64url');
  const signature = signPayload(payloadB64);
  const signedToken = `${payloadB64}.${signature}`;

  cookies.set(SESSION_COOKIE, signedToken, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    maxAge: 60 * 60 * 8,
  });
}

export function clearSessionCookie(cookies: AstroCookies): void {
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

export function getSessionUser(cookies: AstroCookies): SessionUser | null {
  const raw = cookies.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;

  const payloadB64 = raw.slice(0, dotIdx);
  const signatureB64 = raw.slice(dotIdx + 1);
  if (!payloadB64 || !signatureB64 || !verifySignature(payloadB64, signatureB64)) {
    return null;
  }

  try {
    const json = Buffer.from(payloadB64, 'base64url').toString('utf-8');
    const parsed = JSON.parse(json) as SessionUser;
    if (
      parsed &&
      typeof parsed.id === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.name === 'string' &&
      (parsed.role === 'admin' || parsed.role === 'agent')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
