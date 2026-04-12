"use client";

import {
  type PropsWithChildren,
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import { Session, User } from "@supabase/supabase-js";
import { createBrowserClient } from "@/lib/supabase";
import { ProfileRow } from "@/types/database";

interface AuthContextValue {
  user: User | null;
  profile: ProfileRow | null;
  loading: boolean;
  authError: string | null;
  refreshProfile: (userId?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  authError: null,
  refreshProfile: async () => undefined,
  signOut: async () => undefined
});

const supabase = createBrowserClient();
const SESSION_RESTORE_TIMEOUT_MS = 5000;
const SESSION_TIMEOUT_ERROR = "Session restoration timed out.";

async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    return null;
  }
  return data;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const applySession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);
    if (!nextSession?.user) {
      setProfile(null);
      return;
    }

    // Validate restored auth state before unlocking the workspace.
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      setSession(null);
      setProfile(null);
      throw new Error("Session is expired or invalid.");
    }

    const profileData = await fetchProfile(user.id);
    setProfile(profileData);
  }, []);

  const refreshProfile = useCallback(async (userId?: string) => {
    const id = userId ?? session?.user.id;
    if (!id) {
      setProfile(null);
      return;
    }
    const profileData = await fetchProfile(id);
    setProfile(profileData);
  }, [session?.user.id]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setAuthError(null);
  }, []);

  useEffect(() => {
    let active = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const bootstrapSession = async () => {
      setLoading(true);
      setAuthError(null);
      try {
        const sessionResult = (await Promise.race([
          supabase.auth.getSession(),
          new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
              () => reject(new Error(SESSION_TIMEOUT_ERROR)),
              SESSION_RESTORE_TIMEOUT_MS,
            );
          }),
        ])) as Awaited<ReturnType<typeof supabase.auth.getSession>>;

        if (!active) return;
        if (sessionResult.error) {
          throw sessionResult.error;
        }

        await applySession(sessionResult.data.session);
      } catch (error) {
        if (!active) return;
        const message =
          error instanceof Error ? error.message : "Failed to restore session.";
        setSession(null);
        setProfile(null);
        setAuthError(message);
      } finally {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (active) {
          setLoading(false);
        }
      }
    };

    void bootstrapSession();

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return;
      setLoading(true);
      setAuthError(null);
      try {
        await applySession(nextSession);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to restore session.";
        setSession(null);
        setProfile(null);
        setAuthError(message);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      subscription.unsubscribe();
    };
  }, [applySession]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      profile,
      loading,
      authError,
      refreshProfile,
      signOut
    }),
    [session, profile, loading, authError, refreshProfile, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
