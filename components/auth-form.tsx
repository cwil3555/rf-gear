"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase";
import { COLOR_PALETTE } from "@/lib/constants";
import { useAuth } from "./auth-provider";

type AuthMode = "login" | "signup";

interface AuthFormProps {
  mode: AuthMode;
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const supabase = useMemo(() => createBrowserClient(), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const isSignup = mode === "signup";

  useEffect(() => {
    if (!loading && user) {
      router.replace("/gear");
    }
  }, [loading, router, user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsLoading(true);

    if (isSignup && displayName.trim().length < 2) {
      setError("Display name must be at least 2 characters.");
      setIsLoading(false);
      return;
    }

    if (isSignup) {
      const { data: existingProfiles } = await supabase.from("profiles").select("color");
      const taken = new Set((existingProfiles ?? []).map((entry: { color: string }) => entry.color.toLowerCase()));
      const color =
        COLOR_PALETTE.find((candidate) => !taken.has(candidate.toLowerCase())) ??
        COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            color
          }
        }
      });

      if (signUpError) {
        setError(signUpError.message);
      } else {
        setMessage("Account created. Please verify your email if your Supabase project requires confirmation.");
        router.push("/login");
      }
    } else {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (signInError) {
        setError(signInError.message);
      } else {
        router.push("/");
      }
    }

    setIsLoading(false);
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl shadow-black/30">
      <h1 className="text-xl font-semibold text-slate-100">Running From Gear</h1>
      <p className="mt-1 text-sm text-slate-400">{isSignup ? "Create your band member account." : "Log in to your band workspace."}</p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label className="mb-1 block text-sm text-slate-300" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            className="input-field"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-slate-300" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="input-field"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={6}
          />
        </div>

        {isSignup ? (
          <div>
            <label className="mb-1 block text-sm text-slate-300" htmlFor="display-name">
              Display Name
            </label>
            <input
              id="display-name"
              type="text"
              className="input-field"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              required
            />
          </div>
        ) : null}

        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
        {message ? <p className="text-sm text-emerald-300">{message}</p> : null}

        <button type="submit" className="btn-primary w-full" disabled={isLoading}>
          {isLoading ? "Please wait..." : isSignup ? "Create account" : "Log in"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-400">
        {isSignup ? "Already have an account?" : "Need an account?"}{" "}
        <Link className="font-medium text-sky-300 hover:text-sky-200" href={isSignup ? "/login" : "/signup"}>
          {isSignup ? "Log in" : "Sign up"}
        </Link>
      </p>
    </div>
  );
}
