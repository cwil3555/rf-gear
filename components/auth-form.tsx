"use client";

import { useState } from "react";
import { useAuth } from "./auth-provider";

const COLORS = [
  { name: "Red", value: "#ef4444" },
  { name: "Blue", value: "#3b82f6" },
  { name: "Green", value: "#22c55e" },
  { name: "Orange", value: "#f97316" },
  { name: "Purple", value: "#a855f7" },
  { name: "Teal", value: "#14b8a6" },
];

export function AuthForm() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [color, setColor] = useState(COLORS[0].value);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    if (mode === "login") {
      const r = await signIn(email, password);
      if (r.error) {
        setError(r.error);
        setLoading(false);
      }
    } else {
      const r = await signUp(email, password, displayName, color);
      if (r.error) {
        setError(r.error);
        setLoading(false);
      }
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <div className="panel p-8 w-full max-w-md">
        <h1 className="text-2xl font-bold text-white mb-1">Running From Gear</h1>
        <p className="text-slate-400 mb-6">
          {mode === "login" ? "Log in to your band workspace." : "Create your band member account."}
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm text-slate-300 block mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="input-field" />
          </div>
          <div>
            <label className="text-sm text-slate-300 block mb-1">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required className="input-field" />
          </div>
          {mode === "signup" && (
            <>
              <div>
                <label className="text-sm text-slate-300 block mb-1">Display Name</label>
                <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required className="input-field" />
              </div>
              <div>
                <label className="text-sm text-slate-300 block mb-1">Your Color</label>
                <div className="flex gap-3">
                  {COLORS.map((c) => (
                    <button key={c.value} type="button" onClick={() => setColor(c.value)}
                      className={`w-8 h-8 rounded-full border-2 transition ${color === c.value ? "border-white scale-110" : "border-transparent"}`}
                      style={{ backgroundColor: c.value }} title={c.name} />
                  ))}
                </div>
              </div>
            </>
          )}
          {error && <p className="text-rose-400 text-sm">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
        <p className="text-slate-400 text-sm text-center mt-4">
          {mode === "login" ? "Need an account? " : "Already have an account? "}
          <button
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError("");
            }}
            className="text-sky-400 font-semibold hover:underline"
          >
            {mode === "login" ? "Sign up" : "Log in"}
          </button>
        </p>
      </div>
    </div>
  );
}
