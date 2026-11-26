import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  getMe,
  loginAccount,
  registerAccount,
} from '@/lib/api/auth';
import type {
  AreaClass,
  AuthUser,
  EmployeeRecord,
  EmployerProfile,
  RegionCode,
} from '@/lib/api/types';
import {
  clearStoredToken,
  getStoredToken,
  storeToken,
} from '@/lib/auth/storage';

interface SignUpInput {
  email: string;
  password: string;
  display_name: string;
  role: 'employer' | 'worker';
  region?: RegionCode;
  area_class?: AreaClass;
  employee_code?: string;
}

interface AuthContextType {
  token: string | null;
  user: AuthUser | null;
  employerProfile: EmployerProfile | null;
  employeeProfile: EmployeeRecord | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType>({
  token: null,
  user: null,
  employerProfile: null,
  employeeProfile: null,
  loading: true,
  error: null,
  signIn: async () => {},
  signUp: async () => {},
  signOut: async () => {},
  refresh: async () => {},
  clearError: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [employerProfile, setEmployerProfile] =
    useState<EmployerProfile | null>(null);
  const [employeeProfile, setEmployeeProfile] =
    useState<EmployeeRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applySession = useCallback(
    (nextToken: string, payload: {
      user: AuthUser;
      employer_profile?: EmployerProfile;
      employee_profile?: EmployeeRecord;
    }) => {
      setToken(nextToken);
      setUser(payload.user);
      setEmployerProfile(payload.employer_profile ?? null);
      setEmployeeProfile(payload.employee_profile ?? null);
    },
    []
  );

  const refresh = useCallback(async () => {
    const stored = await getStoredToken().catch(() => null);
    if (!stored) {
      setLoading(false);
      return;
    }

    try {
      const me = await getMe(stored);
      applySession(stored, me);
    } catch {
      await clearStoredToken();
      setToken(null);
      setUser(null);
      setEmployerProfile(null);
      setEmployeeProfile(null);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setError(null);
      try {
        const response = await loginAccount(email, password);
        await storeToken(response.token).catch(() => undefined);
        applySession(response.token, response);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Unable to sign in.');
        throw caught;
      }
    },
    [applySession]
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      setError(null);
      try {
        const response = await registerAccount(input);
        await storeToken(response.token).catch(() => undefined);
        applySession(response.token, response);
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : 'Unable to create account.'
        );
        throw caught;
      }
    },
    [applySession]
  );

  const signOut = useCallback(async () => {
    await clearStoredToken().catch(() => undefined);
    setToken(null);
    setUser(null);
    setEmployerProfile(null);
    setEmployeeProfile(null);
    setError(null);
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      employerProfile,
      employeeProfile,
      loading,
      error,
      signIn,
      signUp,
      signOut,
      refresh,
      clearError: () => setError(null),
    }),
    [
      token,
      user,
      employerProfile,
      employeeProfile,
      loading,
      error,
      signIn,
      signUp,
      signOut,
      refresh,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
