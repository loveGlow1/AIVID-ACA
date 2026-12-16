"use client";

import React, { useState } from "react";
import { naira } from "@/lib/academy";

export default function SalesTab({ ctx }) {
  const { supabase, say, orders, courses, packages } = ctx;
  const [email, setEmail] = useState("");
  const [courseId, setCourseId] = useState("");
  const paid = orders.filter((o) => o.status === "paid");
  const revenue = paid.reduce((s, o) => s + o.amount_ngn, 0);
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
