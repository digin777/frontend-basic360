'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import type { User, Role } from '@/types';
import * as authService from '@/lib/auth';
import { getErrorMessage } from '@/lib/api/index';

interface AuthContextValue {
  user: User | null;
  roles: string[];
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, twoFactorCode?: string) => Promise<void>;
  register: (data: authService.RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (roleArn: string) => boolean;
  hasAnyRole: (roleArns: string[]) => boolean;
  isSuperAdmin: boolean;
  isPlatformAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!user;
  const isSuperAdmin = authService.isSuperAdmin(roles);
  const isPlatformAdmin = authService.isPlatformAdmin(roles);

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      try {
        // Check if we have a stored user/token
        const storedUser = authService.getStoredUser();
        const isAuth = authService.isAuthenticated();

        if (storedUser && isAuth) {
          setUser(storedUser);
          
          // Fetch fresh user data and roles
          try {
            const [freshUser, userRoles] = await Promise.all([
              authService.getProfile(),
              authService.getUserRoles(),
            ]);
            
            setUser(freshUser);
            setRoles(userRoles.map((r) => r.arn));
            authService.storeUser(freshUser);
          } catch {
            // Token might be expired, clear auth
            authService.clearStoredUser();
            setUser(null);
            setRoles([]);
          }
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  const login = useCallback(
    async (email: string, password: string, twoFactorCode?: string) => {
      setIsLoading(true);
      try {
        const { user: loggedInUser } = await authService.login({
          email,
          password,
          twoFactorCode,
        });

        setUser(loggedInUser);
        authService.storeUser(loggedInUser);

        // Fetch user roles
        const userRoles = await authService.getUserRoles();
        setRoles(userRoles.map((r) => r.arn));

        router.push('/dashboard');
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  const register = useCallback(
    async (data: authService.RegisterData) => {
      setIsLoading(true);
      try {
        const { user: newUser } = await authService.register(data);

        setUser(newUser);
        authService.storeUser(newUser);

        // Fetch user roles
        const userRoles = await authService.getUserRoles();
        setRoles(userRoles.map((r) => r.arn));

        router.push('/dashboard');
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setRoles([]);
      authService.clearStoredUser();
      setIsLoading(false);
      router.push('/login');
    }
  }, [router]);

  const refreshUser = useCallback(async () => {
    if (!isAuthenticated) return;

    try {
      const [freshUser, userRoles] = await Promise.all([
        authService.getProfile(),
        authService.getUserRoles(),
      ]);

      setUser(freshUser);
      setRoles(userRoles.map((r) => r.arn));
      authService.storeUser(freshUser);
    } catch (error) {
      console.error('Failed to refresh user:', error);
    }
  }, [isAuthenticated]);

  const hasRole = useCallback(
    (roleArn: string) => {
      return authService.hasRole(roles, roleArn);
    },
    [roles]
  );

  const hasAnyRole = useCallback(
    (roleArns: string[]) => {
      return authService.hasAnyRole(roles, roleArns);
    },
    [roles]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        roles,
        isLoading,
        isAuthenticated,
        login,
        register,
        logout,
        refreshUser,
        hasRole,
        hasAnyRole,
        isSuperAdmin,
        isPlatformAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

