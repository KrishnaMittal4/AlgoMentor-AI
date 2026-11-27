// Supabase client initialization with graceful fallback
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export interface UserSession {
  isLoggedIn: boolean;
  email?: string;
  fullName?: string;
  isDemo: boolean;
}

export function getCurrentSession(): UserSession {
  if (typeof window === 'undefined') {
    return { isLoggedIn: false, isDemo: true };
  }
  const saved = localStorage.getItem('algomentor_session');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // ignore
    }
  }
  return {
    isLoggedIn: false,
    fullName: 'Demo Learner',
    email: 'demo@algomentor.dev',
    isDemo: true,
  };
}

export function saveSession(session: UserSession) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('algomentor_session', JSON.stringify(session));
  }
}
