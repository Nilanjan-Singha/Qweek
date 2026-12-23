"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

const STORAGE_KEY = "cadence-planner-v1";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const cloudReady = isSupabaseConfigured();

  const persistProfileAndEnter = (profilePatch: {
    name: string;
    role: string;
    bio?: string;
    avatarColor?: string;
    isSignedIn?: boolean;
  }) => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.profile = {
          ...(parsed.profile || {}),
          ...profilePatch,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      } else {
        localStorage.setItem(
          "cadence-pending-profile",
          JSON.stringify(profilePatch)
        );
      }
    } catch {
      // Ignore storage errors
    }
    router.push("/");
  };

  const handleGoogle = async () => {
    setError("");
    setInfo("");
    setLoading(true);

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        setLoading(false);
      }
      return;
    }

    // Fallback preview flow when Supabase keys are not yet in .env.local
    setTimeout(() => {
      persistProfileAndEnter({
        name: "Google User",
        role: "Google Account",
        avatarColor: "#93C5FD",
        isSignedIn: true,
      });
    }, 250);
  };

  const handleGuest = async () => {
    setError("");
    setInfo("");
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.profile = {
          ...(parsed.profile || {}),
          isSignedIn: false,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      }
    } catch {
      // Ignore storage errors
    }
    router.push("/");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    const displayName =
      authMode === "signup" && name.trim()
        ? name.trim()
        : trimmedEmail.split("@")[0];

    setLoading(true);

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      if (authMode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: { full_name: displayName },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (signUpErr) {
          setError(signUpErr.message);
          setLoading(false);
          return;
        }
        if (!data.session) {
          setInfo("Check your email to confirm your account, then sign in.");
          setLoading(false);
          return;
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInErr) {
          setError(signInErr.message);
          setLoading(false);
          return;
        }
      }

      persistProfileAndEnter({
        name: displayName,
        role: trimmedEmail,
        avatarColor: "#C8B6FF",
        isSignedIn: true,
      });
      return;
    }

    // Fallback preview flow when Supabase keys are not yet in .env.local
    setTimeout(() => {
      persistProfileAndEnter({
        name: displayName,
        role: trimmedEmail,
        avatarColor: "#C8B6FF",
        isSignedIn: true,
      });
    }, 250);
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-canvas px-4 py-12 text-ink">
      {/* Subtle ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.12] blur-[140px]"
        style={{ backgroundColor: "var(--today)" }}
      />

      {/* Brand */}
      <div className="relative z-10 mb-8 flex flex-col items-center text-center">
        <img
          src="/logo.png"
          alt="Qweek"
          className="mb-3 h-14 w-14 select-none drop-shadow-sm"
        />
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          {authMode === "signin" ? "Welcome back" : "Create your space"}
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Calm weekly planning & time-blocking. Zero subscriptions.
        </p>
      </div>

      {/* Auth Card */}
      <div className="relative z-10 w-full max-w-[400px] rounded-[28px] border border-border-subtle bg-surface-elevated p-6 sm:p-7 shadow-[var(--shadow-elevated)]">
        {/* Google button */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-border-strong bg-surface px-4 py-3 text-sm font-semibold text-ink hover:bg-surface-muted transition-colors cursor-pointer disabled:opacity-60"
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-border-subtle" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
            or email
          </span>
          <div className="h-px flex-1 bg-border-subtle" />
        </div>

        {/* Sign in / Sign up toggle */}
        <div className="mb-4 grid grid-cols-2 rounded-xl bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => {
              setAuthMode("signin");
              setError("");
              setInfo("");
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              authMode === "signin"
                ? "bg-surface-elevated text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode("signup");
              setError("");
              setInfo("");
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              authMode === "signup"
                ? "bg-surface-elevated text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Sign up
          </button>
        </div>

        {/* Email form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {authMode === "signup" && (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Display name"
              className="w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-today focus:outline-none"
            />
          )}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-today focus:outline-none"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min. 6 chars)"
            className="w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-today focus:outline-none"
          />

          {error && (
            <p className="text-xs font-medium text-red-500 px-1">{error}</p>
          )}
          {info && (
            <p className="text-xs font-medium text-today px-1">{info}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-canvas hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
          >
            <span>
              {loading
                ? "Opening workspace…"
                : authMode === "signin"
                  ? "Sign in"
                  : "Create account"}
            </span>
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        {/* Continue as Guest */}
        <button
          type="button"
          onClick={handleGuest}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-surface-muted hover:text-ink transition-colors cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5 text-today" />
          <span>Continue as Guest</span>
        </button>
      </div>

      <p className="relative z-10 mt-6 max-w-[360px] text-center text-[11px] text-ink-muted">
        {cloudReady
          ? "Connected to Supabase cloud sync."
          : "Guest mode stores your workspace privately in your browser."}
      </p>
    </div>
  );
}
