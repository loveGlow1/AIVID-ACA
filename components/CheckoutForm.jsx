"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { callPay, supportUrl } from "@/lib/payments";
import { naira, planTerms, LIFETIME_DAYS } from "@/lib/academy";
import Brand from "@/components/Logo";

export default function CheckoutForm() {
  const params = useSearchParams();
  const kind = params.get("kind");
  const id = params.get("id");
  const [supabase] = useState(() => createClient());

  const [item, setItem] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | missing
  const [session, setSession] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [existing, setExisting] = useState(false);

  useEffect(() => {
    (async () => {
      if (!["course", "package", "renewal"].includes(kind) || !id) return setState("missing");
      const table = kind === "package" ? "academy_packages" : "academy_courses";
      const [{ data }, { data: s }] = await Promise.all([
        supabase.from(table).select("*").eq("id", id).eq("published", true).maybeSingle(),
        supabase.auth.getSession()
      ]);
      setSession(s.session);
      if (!data) return setState("missing");
      setItem(data);
      setState("ready");
    })();
  }, [kind, id, supabase]);

  async function pay(e) {
    e.preventDefault();
    setError("");
    setExisting(false);
    setBusy(true);
    const { ok, data } = await callPay("checkout", { kind, id, name, email }, session?.access_token);
    if (ok && data.authorization_url) {
      window.location.href = data.authorization_url;
      return;
    }
    setBusy(false);
    if (data.code === "existing_user") return setExisting(true);
    setError(data.error || "Something went wrong. Please try again.");
  }

  if (state === "loading") return <main className="auth-page"><p className="muted">Loading…</p></main>;

  if (state === "missing") {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <h1>Not available</h1>
          <p className="auth-sub">This course or package isn&apos;t available right now.</p>
          <Link href="/#courses" className="btn btn-primary auth-submit">See what&apos;s available</Link>
        </div>
      </main>
    );
  }

  const nextHere = `/checkout?kind=${kind}&id=${id}`;

  return (
    <main className="auth-page">
      <div className="auth-glow" />
      <Link href="/" className="brand auth-brand">
        <Brand />
      </Link>

      <div className="auth-card">
        <h1>Checkout</h1>
        <div className="co-item">
          <div>
            <strong>{kind === "renewal" ? `${item.title}: renew the video` : item.title}</strong>
            <small>{kind === "renewal" ? "Video access until your month ends. PDF and downloads are unchanged." : planTerms(item)}{kind === "package" ? " · plan" : ""}</small>
          </div>
          <span className="co-price">{naira(kind === "renewal" ? item.renewal_price_ngn : item.price_ngn)}</span>
        </div>

        {existing ? (
          <div className="co-existing" role="alert">
            <strong>You already have an account.</strong>
            <p>This email is already registered. Sign in to renew or buy more courses. A second account can&apos;t be created with the same email.</p>
            <Link href={`/login?next=${encodeURIComponent(nextHere)}`} className="btn btn-primary auth-submit">Sign in to continue</Link>
            <p className="co-help">Locked out or something else wrong? <a href={supportUrl}>Contact support</a>.</p>
          </div>
        ) : (
          <form onSubmit={pay} className="auth-form">
            {session ? (
              <p className="auth-sub" style={{ margin: 0 }}>Buying as <strong>{session.user.email}</strong></p>
            ) : (
              <>
                <label>Full name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} placeholder="Your name" /></label>
                <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="you@example.com" /></label>
                <p className="co-note">Your account is created automatically once your payment is confirmed. Use an email you can access.</p>
              </>
            )}
            <p className="co-note">
              {kind === "renewal"
                ? "One-time payment. Your video opens again right away and stays open until your month of access ends. After that the full price applies for the next month."
                : item.video_days
                ? `One-time payment for ${item.video_days} days of video and ${item.access_days} days of PDF and downloads, starting when your payment is confirmed. After the video ends you can renew it for ${naira(item.renewal_price_ngn || 0)} until day ${item.access_days}. It does not renew automatically.`
                : item.viewing_days
                ? `One-time payment for ${item.viewing_days} viewing days. Use them on any days within ${item.access_days} days of payment. A day counts only when you press play. It does not renew automatically.`
                : item.access_days >= LIFETIME_DAYS
                ? "One-time payment for lifetime access."
                : `One-time payment for ${item.access_days} days of access, starting when your payment is confirmed. It does not renew automatically.`}
            </p>
            {error && <p className="auth-msg error" role="alert">{error}</p>}
            <button className="btn btn-primary auth-submit" disabled={busy}>
              {busy ? "Opening Paystack…" : `Pay ${naira(kind === "renewal" ? item.renewal_price_ngn : item.price_ngn)} with Paystack`}
            </button>
          </form>
        )}
        <p className="auth-switch">Already a student? <Link href={`/login?next=${encodeURIComponent(nextHere)}`}>Sign in</Link></p>
      </div>
      <p className="auth-fine">Secure payment by Paystack. Cards, bank transfer and USSD supported. By paying you agree to our <Link href="/terms">Terms</Link>, <Link href="/privacy">Privacy Policy</Link> and <Link href="/refunds">Refund Policy</Link>.</p>
    </main>
  );
}
