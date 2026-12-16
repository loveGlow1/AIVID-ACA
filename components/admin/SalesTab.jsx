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

  async function grant(e) {
    e.preventDefault();
    const cid = courseId || courses[0]?.id;
    const { data, error } = await supabase.rpc("academy_grant_access", { p_email: email.trim(), p_course: cid });
    if (error) return say(error.message, "error");
    say(`Access granted to ${email.trim()} until ${new Date(data).toLocaleDateString("en-GB")}.`);
    setEmail("");
  }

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
        <h2>Give a student free access</h2>
        <p className="muted">For testing, gifts or fixing a payment problem. The student must already have an account. Gives that course for its normal access period.</p>
        <form onSubmit={grant} className="adm-form adm-grant">
          <input type="email" placeholder="student@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required aria-label="Student email" />
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course">{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
          <button className="dx-solid-btn">Grant access</button>
        </form>
      </section>
    </>
  );
}
