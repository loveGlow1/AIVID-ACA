"use client";

import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/support";

export default function GlobalError({ reset }) {
  return (
    <main className="auth-page">
      <div className="auth-glow" />
      <div className="auth-card" style={{ textAlign: "center" }}>
        <p className="section-label" style={{ margin: 0 }}>SOMETHING WENT WRONG</p>
        <h1>We couldn&apos;t load this page</h1>
        <p className="auth-sub">Check your connection and try again. If it keeps happening, email {SUPPORT_EMAIL}.</p>
        <button type="button" className="btn btn-primary auth-submit" onClick={() => reset()}>Try again</button>
        <p className="auth-switch"><Link href="/">Home</Link> · <Link href="/dashboard">My library</Link></p>
      </div>
    </main>
  );
}
