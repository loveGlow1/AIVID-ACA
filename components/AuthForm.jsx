"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, authConfigured } from "@/lib/supabase/client";
import { supportUrl } from "@/lib/payments";
import Brand from "@/components/Logo";
import { SUPPORT_EMAIL } from "@/lib/support";

function safeNext(value) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

// Sign in only. Accounts are created automatically after a confirmed payment.
export default function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? "Sign in failed. Please try again." : "");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!authConfigured) return setError("Authentication is not configured yet.");
    setBusy(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setError(error.message);
    router.replace(next);
    router.refresh();
  }

  async function forgot() {
    setError("");
    setNotice("");
    if (!email) return setError("Enter your email first, then click “Forgot password?”.");
    if (!authConfigured) return setError("Authentication is not configured yet.");
    setSending(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${location.origin}/auth/callback?next=/reset-password&flow=recovery`
    });
    setSending(false);
    if (error) {
      // too many requests in a short time: say what to do, not a technical message
      if (error.status === 429 || /rate limit|too many|security purposes/i.test(error.message)) {
        return setError(`A reset link was requested a moment ago. Please wait a few minutes and check your inbox and spam folder, or email ${SUPPORT_EMAIL} and we will reset it for you.`);
      }
      return setError(error.message);
    }
    setNotice(`If that email has an account, a reset link is on its way. It can take a few minutes, so check your spam folder. The link works for one hour. Nothing after 10 minutes? Email ${SUPPORT_EMAIL} and we will reset it for you.`);
  }

  return (
    <main className="auth-page">
      <div className="auth-glow" />
      <Link href="/" className="brand auth-brand">
        <Brand />
      </Link>

      <div className="auth-card">
        <h1>Welcome back</h1>
        <p className="auth-sub">Sign in to continue learning.</p>

        <form onSubmit={onSubmit} className="auth-form">
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
          </label>
          <label>
            <span className="auth-label-row">
              Password
              <button type="button" className="auth-link" onClick={forgot} disabled={sending}>{sending ? "Sending…" : "Forgot password?"}</button>
            </span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" required />
          </label>

          {error && <p className="auth-msg error" role="alert">{error}</p>}
          {notice && <p className="auth-msg ok" role="status">{notice}</p>}

          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy ? "Please wait…" : "Sign in"}
          </button>
        </form>

        <p className="auth-switch">
          New here? Your account is created automatically when you <Link href="/#pricing">buy a course</Link>.
        </p>
        <p className="auth-switch" style={{ marginTop: 8 }}>
          Need help? <a href={supportUrl}>Contact support</a>
        </p>
      </div>

      <p className="auth-fine">By continuing you agree to our Terms of Service and Privacy Policy.</p>
    </main>
  );
}
