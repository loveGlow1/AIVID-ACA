"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { callPay } from "@/lib/payments";
import { supportMailto } from "@/lib/support";

export default function Welcome() {
  const router = useRouter();
  const params = useSearchParams();
  const reference = params.get("reference") || params.get("trxref");
  const [supabase] = useState(() => createClient());
  const ran = useRef(false);
  const supportHref = supportMailto({ subject: "Payment help", body: `Hello, I need help with my payment.\n\nPayment reference: ${reference || "(not shown)"}\n` });

  // checking | pending | password | existing | claimed | expired | error
  const [phase, setPhase] = useState("checking");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function check(attempt = 0) {
    if (!reference) { setMessage("We couldn't find your payment reference."); return setPhase("error"); }
    const { ok, status, data } = await callPay("claim", { reference });
    if (!ok) {
      if (status === 402 && attempt < 5) { // Paystack can take a few seconds to confirm
        setPhase("pending");
        return setTimeout(() => check(attempt + 1), 3000);
      }
      setMessage(data.error || "We couldn't confirm your payment yet.");
      return setPhase(status === 402 ? "pending" : "error");
    }
    setEmail(data.email);
    if (data.status === "ready") {
      const { error } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: "magiclink" });
      if (error) { setMessage("Your payment is confirmed, but we couldn't sign you in automatically. Use “Forgot password” on the sign in page."); return setPhase("error"); }
      return setPhase("password");
    }
    setPhase(data.status); // existing | claimed | expired
  }

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function savePassword(e) {
    e.preventDefault();
    setMessage("");
    if (password.length < 8) return setMessage("Use at least 8 characters.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setBusy(false); return setMessage(error.message); }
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
        {phase === "checking" && (<><h1>Confirming your payment…</h1><p className="auth-sub">Please don&apos;t close this page.</p></>)}

        {phase === "pending" && (
          <>
            <h1>Waiting for confirmation</h1>
            <p className="auth-sub">{message || "Paystack is still confirming your payment. This usually takes a few seconds."}</p>
            <button className="btn btn-primary auth-submit" onClick={() => { setPhase("checking"); check(); }}>Check again</button>
            <p className="auth-switch">Paid but still stuck? <a href={supportHref}>Contact support</a> with reference <code>{reference}</code>.</p>
          </>
        )}

        {phase === "password" && (
          <>
            <h1>Payment confirmed 🎉</h1>
            <p className="auth-sub">Your account <strong>{email}</strong> is ready. Choose a password to finish. You&apos;ll need it to sign back in.</p>
            <form onSubmit={savePassword} className="auth-form">
              <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required /></label>
              {message && <p className="auth-msg error" role="alert">{message}</p>}
              <button className="btn btn-primary auth-submit" disabled={busy}>{busy ? "Saving…" : "Open my library"}</button>
            </form>
            <p className="co-note" style={{ textAlign: "center", marginTop: 14 }}>You&apos;ll use this email and password to sign back in.</p>
          </>
        )}

        {phase === "existing" && (
          <>
            <h1>Payment confirmed 🎉</h1>
            <p className="auth-sub">Your courses were added to your existing account <strong>{email}</strong>. Sign in to start watching.</p>
            <Link href="/login?next=/dashboard" className="btn btn-primary auth-submit">Sign in</Link>
          </>
        )}

        {(phase === "claimed" || phase === "expired") && (
          <>
            <h1>Your account is ready</h1>
            <p className="auth-sub">Your payment was confirmed for <strong>{email}</strong>. Sign in to open your library. If you haven&apos;t set a password yet, use “Forgot password”.</p>
            <Link href="/login?next=/dashboard" className="btn btn-primary auth-submit">Go to sign in</Link>
          </>
        )}

        {phase === "error" && (
          <>
            <h1>Something went wrong</h1>
            <p className="auth-sub">{message}</p>
            <Link href="/login" className="btn btn-primary auth-submit">Go to sign in</Link>
            <p className="auth-switch">Need help? <a href={supportHref}>Contact support</a>{reference ? <> with reference <code>{reference}</code></> : null}.</p>
          </>
        )}
      </div>
    </main>
  );
}
