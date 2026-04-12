"use client";

import {
  type PropsWithChildren,
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { createBrowserClient } from "@/lib/supabase";
import { ProfileRow } from "@/types/database";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  profile: ProfileRow | null;
  loading: boolean; // kept for compatibility
  authError: string | null; // kept for compatibility
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  status: "loading",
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
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const applySession = (nextSession: Session | null) => {
    setSession(nextSession);
    if (nextSession?.user) {
      setStatus("authenticated");
    } else {
      setStatus("unauthenticated");
      setProfile(null);
    }
  };

  const refreshProfile = useCallback(async () => {
    if (!session?.user.id) {
      setProfile(null);
      return;
    }
    const profileData = await fetchProfile(session.user.id);
    setProfile(profileData);
  }, [session?.user.id]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  useEffect(() => {
    let active = true;
    let bootstrapTimeout: ReturnType<typeof setTimeout> | null = null;
    let authSubscription: ReturnType<typeof supabase.auth.onAuthStateChange>["data"]["subscription"] | null = null;

    const handleAuthEvent = (
      event: AuthChangeEvent,
      nextSession: Session | null,
    ) => {
      if (!active) return;
      if (event === "SIGNED_IN") {
        setAuthError(null);
        applySession(nextSession);
      }
      if (event === "SIGNED_OUT") {
        setAuthError(null);
        applySession(null);
        if (window.location.pathname !== "/login") {
          window.location.replace("/login");
        }
      }
    };

    const bootstrap = async () => {
      setStatus("loading");
      setAuthError(null);
      try {
        const sessionResult = (await Promise.race([
          supabase.auth.getSession(),
          new Promise<never>((_, reject) => {
            bootstrapTimeout = setTimeout(
              () => reject(new Error(SESSION_TIMEOUT_ERROR)),
              SESSION_RESTORE_TIMEOUT_MS,
            );
          }),
        ])) as Awaited<ReturnType<typeof supabase.auth.getSession>>;

        if (!active) return;
        if (sessionResult.error) {
          throw sessionResult.error;
        }

        applySession(sessionResult.data.session);
      } catch (error) {
        if (!active) return;
        const message =
          error instanceof Error ? error.message : "Failed to restore session.";
        setAuthError(message);
        applySession(null);
        if (window.location.pathname !== "/login") {
          window.location.replace("/login");
        }
      } finally {
        if (bootstrapTimeout) {
          clearTimeout(bootstrapTimeout);
          bootstrapTimeout = null;
        }
        if (!active) return;
        const { data } = supabase.auth.onAuthStateChange(handleAuthEvent);
        authSubscription = data.subscription;
      }
    };

    void bootstrap();

    return () => {
      active = false;
      if (bootstrapTimeout) {
        clearTimeout(bootstrapTimeout);
      }
      authSubscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user.id) {
      setProfile(null);
      return;
    }

    let active = true;
    void fetchProfile(session.user.id).then((profileData) => {
      if (!active) return;
      setProfile(profileData);
    });

    return () => {
      active = false;
    };
  }, [session?.user.id]);

  const value = useMemo(
    () => ({
      status,
      user: session?.user ?? null,
      profile,
      loading: status === "loading",
      authError,
      refreshProfile,
      signOut
    }),
    [status, session, profile, authError, refreshProfile, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
