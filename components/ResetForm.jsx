"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetForm() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (pw.length < 8) return setError("Use at least 8 characters.");
    if (pw !== pw2) return setError("The two passwords don't match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { setBusy(false); return setError(error.message); }
    await fetch("/auth/reset-done", { method: "POST" });
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="auth-page">
      <div className="auth-glow" />
      <Link href="/" className="brand auth-brand">
        <span className="brand-icon">▶</span>
        <span>Learn Stark AI<br />Video Academy</span>
      </Link>
      <div className="auth-card">
        <h1>Choose a new password</h1>
        <p className="auth-sub">You followed a reset link from your email, so you don&apos;t need your old password.</p>
        <form onSubmit={submit} className="auth-form">
          <label>New password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required /></label>
          <label>Confirm new password<input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} minLength={8} autoComplete="new-password" required /></label>
          {error && <p className="auth-msg error" role="alert">{error}</p>}
          <button className="btn btn-primary auth-submit" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
        </form>
      </div>
    </main>
  );
}
