"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, authConfigured } from "@/lib/supabase/client";

function safeNext(value) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export default function AuthForm({ mode }) {
  const isSignUp = mode === "signup";
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? "Sign in failed. Please try again." : "");
  const [notice, setNotice] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!authConfigured) return setError("Authentication is not configured yet.");
    if (isSignUp && password.length < 8) return setError("Password must be at least 8 characters.");

    setBusy(true);
    const supabase = createClient();

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`
        }
      });
      setBusy(false);
      if (error) return setError(error.message);
      if (data.session) return router.replace(next);
      setNotice("Check your email to confirm your account, then sign in.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setError(error.message);
      router.replace(next);
      router.refresh();
    }
  }

  async function google() {
    setError("");
    if (!authConfigured) return setError("Authentication is not configured yet.");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` }
    });
    if (error) setError(error.message);
  }

  async function forgot() {
    setError("");
    setNotice("");
    if (!email) return setError("Enter your email first, then click “Forgot password?”.");
    if (!authConfigured) return setError("Authentication is not configured yet.");
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/auth/callback?next=/dashboard`
    });
    if (error) return setError(error.message);
    setNotice("Password reset link sent. Check your email.");
  }

  return (
    <main className="auth-page">
      <div className="auth-glow" />
      <Link href="/" className="brand auth-brand">
        <span className="brand-icon">▶</span>
        <span>AI Video<br />Academy</span>
      </Link>

      <div className="auth-card">
        <h1>{isSignUp ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-sub">
          {isSignUp ? "Start learning AI video creation today." : "Sign in to continue learning."}
        </p>

        <button type="button" className="auth-google" onClick={google}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/>
            <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.9-6.2C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.2z"/>
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z"/>
          </svg>
          Continue with Google
        </button>

        <div className="auth-divider"><span>or</span></div>

        <form onSubmit={onSubmit} className="auth-form">
          {isSignUp && (
            <label>
              Full name
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" required />
            </label>
          )}
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
          </label>
          <label>
            <span className="auth-label-row">
              Password
              {!isSignUp && <button type="button" className="auth-link" onClick={forgot}>Forgot password?</button>}
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSignUp ? "At least 8 characters" : "Your password"}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              required
            />
          </label>

          {error && <p className="auth-msg error" role="alert">{error}</p>}
          {notice && <p className="auth-msg ok" role="status">{notice}</p>}

          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="auth-switch">
          {isSignUp ? "Already have an account? " : "New to AI Video Academy? "}
          <Link href={`${isSignUp ? "/login" : "/signup"}${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`}>
            {isSignUp ? "Sign in" : "Sign up"}
          </Link>
        </p>
      </div>

      <p className="auth-fine">By continuing you agree to our Terms of Service and Privacy Policy.</p>
    </main>
  );
}
