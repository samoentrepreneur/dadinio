import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import type { User, Session } from '@supabase/supabase-js';

export interface AppUser {
  id: string;
  email: string;
  displayName: string | null;
  plan: 'free' | 'vip';
  isAdmin: boolean;
  blocked: boolean;
  ageConfirmed: boolean;
  freeDownloadsUsed: number;
  subscriptionEndsAt: string | null;
  createdAt: string;
  avatarUrl?: string;
}

interface AuthContextType {
  user: User | null;
  appUser: AppUser | null;
  session: Session | null;
  isLoading: boolean;
  isAdmin: boolean;
  isVip: boolean;
  isSignedIn: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, displayName?: string) => Promise<{ error: any; data: any }>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: any }>;
  updatePassword: (password: string) => Promise<{ error: any }>;
}

export function isActiveVipUser(appUser: AppUser | null | undefined): boolean {
  if (!appUser || appUser.blocked) return false;
  if (appUser.isAdmin) return true;
  if (appUser.plan !== 'vip') return false;
  if (!appUser.subscriptionEndsAt) return true;
  return new Date(appUser.subscriptionEndsAt).getTime() > Date.now();
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function useAuth() {
  return useContext(AuthContext);
}

// Map raw Supabase row (snake_case) → AppUser (camelCase)
function mapUser(data: any, emailOverride?: string): AppUser {
  const email = data.email || emailOverride || '';
  return {
    id: data.id,
    email,
    displayName: data.display_name || null,
    plan: data.plan || 'free',
    isAdmin: data.is_admin === true,
    blocked: data.blocked === true,
    ageConfirmed: data.age_confirmed === true,
    freeDownloadsUsed: data.free_downloads_used || 0,
    subscriptionEndsAt: data.subscription_ends_at || null,
    createdAt: data.created_at || new Date().toISOString(),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchAppUser = useCallback(async (authUser: User) => {
    try {
      const email = authUser.email || '';
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single();

      if (error || !data) {
        // Public profile rows are created by the auth.users database trigger.
        // The browser intentionally has no INSERT privilege on public.users.
        // Never restore a missing profile from the client or infer admin rights
        // from an email address.
        console.error('User profile row is missing; verify handle_new_user():', error);

        const displayName = authUser.user_metadata?.display_name
          || authUser.user_metadata?.name
          || email.split('@')[0]
          || null;

        setAppUser({
          id: authUser.id,
          email,
          displayName,
          plan: 'free',
          isAdmin: false,
          blocked: false,
          ageConfirmed: false,
          freeDownloadsUsed: 0,
          subscriptionEndsAt: null,
          createdAt: authUser.created_at || new Date().toISOString(),
        });
      } else {
        // Expiry is enforced by the database download/media checks. Reflect it
        // locally without letting a browser update its own protected plan field.
        const now = new Date().toISOString();
        if (data.plan === 'vip' && data.subscription_ends_at && data.subscription_ends_at <= now) {
          setAppUser(mapUser({ ...data, plan: 'free' }, email));
          return;
        }

        // Administrator privileges come only from the protected database profile.
        setAppUser(mapUser(data, email));
      }
    } catch (err) {
      console.error('Failed to fetch app user:', err);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        const { data: { session: s } } = await supabase.auth.getSession();
        setSession(s);
        setUser(s?.user ?? null);
        if (s?.user) {
          await fetchAppUser(s.user);
        }
      } catch (err) {
        console.error('Failed to initialize auth:', err);
      } finally {
        setIsLoading(false);
      }
    };
    init();

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        await fetchAppUser(s.user);
      } else {
        setAppUser(null);
      }
      setIsLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [fetchAppUser]);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error };
    } catch (err) {
      return { error: err };
    }
  };

  const signUp = async (email: string, password: string, displayName?: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          // ⚠️  IMPORTANT: Désactiver "Confirm email" dans Supabase
          //    Authentication > Providers > Email > Confirm email = OFF
          //    Sinon l'utilisateur ne peut pas se connecter immédiatement
          data: {
            display_name: displayName || email.split('@')[0],
          },
        },
      });
      return { data, error };
    } catch (err) {
      return { data: null, error: err };
    }
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setAppUser(null);
      setSession(null);
    } catch (err) {
      console.error('Failed to sign out:', err);
    }
  };

  const refreshUser = async () => {
    if (user) {
      await fetchAppUser(user);
    }
  };

  const resetPassword = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      return { error };
    } catch (err) {
      return { error: err };
    }
  };

  const updatePassword = async (password: string) => {
    try {
      const { error } = await supabase.auth.updateUser({ password });
      return { error };
    } catch (err) {
      return { error: err };
    }
  };

  const isAdmin = appUser?.isAdmin ?? false;
  const isVip = isActiveVipUser(appUser);
  const isSignedIn = !!user;

  return (
    <AuthContext.Provider value={{
      user,
      appUser,
      session,
      isLoading,
      isAdmin,
      isVip,
      isSignedIn,
      signIn,
      signUp,
      signOut,
      refreshUser,
      resetPassword,
      updatePassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
