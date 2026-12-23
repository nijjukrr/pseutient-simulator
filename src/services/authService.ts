import type { User } from '../types/domain';

const SESSION_KEY = 'pseutient_session_v1';

interface DemoAccount {
  user: User;
  password: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    password: 'Demo123!',
    user: {
      id: 'student-demo-1',
      email: 'student@pseutient.demo',
      name: 'Alex Rivera',
      role: 'student',
      institution: 'Pseutient Medical School (Demo)',
      yearOrDepartment: 'Year 4 Clinical Rotation',
      isDemo: true,
    },
  },
  {
    password: 'Demo123!',
    user: {
      id: 'faculty-demo-1',
      email: 'faculty@pseutient.demo',
      name: 'Dr. Evelyn Shaw',
      role: 'faculty',
      institution: 'Pseutient Medical School (Demo)',
      yearOrDepartment: 'Department of Clinical Education',
      isDemo: true,
    },
  },
];

export const DEMO_STUDENT_ROSTER: User[] = [
  DEMO_ACCOUNTS[0].user,
  {
    id: 'student-demo-2',
    email: 'jordan.patel@pseutient.demo',
    name: 'Jordan Patel (Sample Record)',
    role: 'student',
    institution: 'Pseutient Medical School (Demo)',
    yearOrDepartment: 'Year 4 Clinical Rotation',
    isDemo: true,
  },
];

export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  return Boolean(url && url.trim().length > 0 && key && key.trim().length > 0);
}

export function getSavedSession(): User | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    if (parsed && parsed.id && parsed.email && (parsed.role === 'student' || parsed.role === 'faculty')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function signInWithDemoCredentials(
  email: string,
  password: string
): { ok: true; user: User } | { ok: false; error: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const match = DEMO_ACCOUNTS.find(
    (acc) => acc.user.email.toLowerCase() === normalizedEmail && acc.password === password
  );

  if (!match) {
    return {
      ok: false,
      error: 'Invalid demo email or password. Use student@pseutient.demo or faculty@pseutient.demo with Demo123!.',
    };
  }

  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(match.user));
  } catch {
    return {
      ok: false,
      error: 'Unable to persist session in browser storage. Check storage permissions.',
    };
  }

  return { ok: true, user: match.user };
}

export function signOutDemo(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage removal errors on logout
  }
}
