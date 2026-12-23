"use client";

import React, { useState } from "react";
import { naira } from "@/lib/academy";

export default function SalesTab({ ctx }) {
  const { supabase, say, orders, courses, packages, downloads = [] } = ctx;
  const [email, setEmail] = useState("");
  const [courseId, setCourseId] = useState("");
  const paid = orders.filter((o) => o.status === "paid");
  const revenue = paid.reduce((s, o) => s + o.amount_ngn, 0);
  // one row per file, counted by the file's own id (never its name)
  const byFile = Object.values(downloads.reduce((m, d) => {
    const k = `${d.item_kind}:${d.item_id}`;
    (m[k] ||= { key: k, title: d.title, course: d.course_title, total: 0, who: new Set() });
    m[k].total += 1; m[k].who.add(d.email);
    return m;
  }, {})).map((x) => ({ ...x, students: x.who.size })).sort((a, b) => b.total - a.total);
  const pkgName = (id) => packages.find((p) => p.id === id)?.title;
  const courseName = (id) => courses.find((c) => c.id === id)?.title;

  const [name, setName] = useState("");
  const [what, setWhat] = useState(""); // "package:<id>" or "course:<id>"
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const options = [
    ...packages.map((p) => ({ v: `package:${p.id}`, label: `Plan: ${p.title}` })),
    ...courses.map((c) => ({ v: `course:${c.id}`, label: `Course: ${c.title}` }))
  ];

  async function grant(e) {
    e.preventDefault();
    setResult(null);
    const [kind, id] = (what || options[0]?.v || "").split(":");
    if (!id) return say("Choose a course or plan.", "error");
    setBusy(true);
    const { data: sess } = await supabase.auth.getSession();
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    let body;
    try {
      const res = await fetch(`${base}/functions/v1/academy-admin/gift`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.session?.access_token}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "" },
        body: JSON.stringify({ email: email.trim(), name: name.trim(), kind, id })
      });
      body = await res.json();
      if (!res.ok) throw new Error(body.error || "Something went wrong.");
    } catch (err) { setBusy(false); return say(err.message, "error"); }
    setBusy(false);
    setResult(body);
    setEmail(""); setName("");
    ctx.reload && ctx.reload();
  }

  const copy = (t) => navigator.clipboard?.writeText(t).then(() => say("Copied."), () => say("Copy failed. Select it and copy by hand.", "error"));

  return (
    <>
      <section className="adm-stats">
        <div><b>{paid.length}</b><span>paid orders</span></div>
        <div><b>{naira(revenue)}</b><span>revenue (latest {orders.length})</span></div>
        <div><b>{orders.filter((o) => o.status === "pending").length}</b><span>unfinished checkouts</span></div>
      </section>

      <section className="adm-card">
        <h2>Orders <small>updates live</small></h2>
        {orders.length === 0 && <p className="muted">No orders yet.</p>}
        <ul className="adm-rows">
          {orders.map((o) => (
            <li key={o.id}>
              <div className="adm-row-main">
                <div>
                  <h3>{o.email}</h3>
                  <p>{(o.kind === "package" ? pkgName(o.package_id) : courseName(o.course_id)) || o.kind} · {naira(o.amount_ngn)} · {new Date(o.created_at).toLocaleString("en-GB")}</p>
                  <p className="adm-ref">ref {o.reference}</p>
                </div>
                <span className={o.status === "paid" ? "adm-b ok" : o.status === "failed" ? "adm-b warn" : "adm-b"}>{o.status}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="adm-card">
        <h2>Downloads <small>who downloaded which file</small></h2>
        {downloads.length === 0 ? <p className="muted">No downloads yet. They appear here the moment a student downloads a file.</p> : (
          <>
            <h3 className="adm-sub">By file</h3>
            <ul className="adm-rows">
              {byFile.map((f) => (
                <li key={f.key}><div className="adm-row-main"><div><h3>{f.title}</h3><p>{f.course}</p></div><span className="adm-b ok">{f.students} student{f.students === 1 ? "" : "s"} · {f.total} download{f.total === 1 ? "" : "s"}</span></div></li>
              ))}
            </ul>
            <h3 className="adm-sub">Latest</h3>
            <ul className="adm-rows">
              {downloads.slice(0, 25).map((d, i) => (
                <li key={i}><div className="adm-row-main"><div><h3>{d.email}</h3><p>{d.title} · {d.course_title}</p></div><span className="adm-b">{new Date(d.downloaded_at).toLocaleString("en-GB")}</span></div></li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="adm-card">
        <h2>Gift access to anyone</h2>
        <p className="muted">Type any email. If they have no account, one is created now with a temporary password you can send them. They are asked to choose their own after signing in. The gift follows the course or plan&apos;s normal access period.</p>
        <form onSubmit={grant} className="adm-form adm-grant">
          <input type="email" placeholder="person@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required aria-label="Their email" />
          <input type="text" placeholder="Their name (optional)" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} aria-label="Their name" />
          <select value={what || options[0]?.v || ""} onChange={(e) => setWhat(e.target.value)} aria-label="What to gift">{options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}</select>
          <button className="dx-solid-btn" disabled={busy}>{busy ? "Working…" : "Gift access"}</button>
        </form>
        {result && (
          <div className="adm-gift-result" role="status">
            <p><b>{result.plan}</b> gifted to <b>{result.email}</b>.</p>
            <ul>{result.items.map((i, k) => <li key={k}>{i.title}: until {new Date(i.expires_at).toLocaleDateString("en-GB")}</li>)}</ul>
            {result.created ? (
              <>
                <p>New account created. Send them this to sign in at the website’s sign-in page. <b>It is shown only now.</b></p>
                <div className="adm-pw"><code>{result.temp_password}</code><button type="button" className="dx-solid-btn" onClick={() => copy(`Email: ${result.email}\nTemporary password: ${result.temp_password}`)}>Copy both</button></div>
              </>
            ) : <p>They already had an account, so nothing about their password changed. The courses are added to it.</p>}
          </div>
        )}
      </section>
    </>
  );
}
