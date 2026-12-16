"use client";

import React, { useState } from "react";
import Icon from "@/components/Icon";
import { naira, slugify, LIFETIME_DAYS } from "@/lib/academy";

const terms = (p) => (p.access_days >= LIFETIME_DAYS ? "Lifetime access" : p.viewing_days ? `${p.viewing_days} viewing days within ${p.access_days} days` : `${p.access_days}-day access`);

export default function PlansTab({ ctx }) {
  const { supabase, say, reload, packages, pkgCourses, courses, lessons, readyIds } = ctx;
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState({ title: "", desc: "", price: "", days: 31, viewing: "", scope: "selected", lifetime: false, pick: [] });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  // why a plan isn't on sale yet: which of its courses have no video
  const missing = (p) => {
    const included = p.scope === "all" ? courses.filter((c) => c.published) : courses.filter((c) => pkgCourses.some((x) => x.package_id === p.id && x.course_id === c.id));
    return included.filter((c) => !lessons.some((l) => l.course_id === c.id && l.video_path)).map((c) => c.title);
  };

  async function create(e) {
    e.preventDefault();
    const price = parseInt(f.price, 10);
    if (!f.title.trim() || !(price > 0)) return say("Enter a plan name and a price above zero.", "error");
    if (f.scope === "selected" && f.pick.length === 0) return say("Tick at least one course, or choose “All courses”.", "error");
    const { data, error } = await supabase.from("academy_packages").insert({
      slug: `${slugify(f.title)}-${Math.random().toString(36).slice(2, 6)}`, title: f.title.trim(), description: f.desc.trim(), price_ngn: price,
      access_days: f.lifetime ? LIFETIME_DAYS : Number(f.days) || 31, scope: f.scope, viewing_days: !f.lifetime && f.viewing ? Number(f.viewing) : null, published: false
    }).select().single();
    if (error) return say(error.message, "error");
    if (f.scope === "selected") {
      const { error: e2 } = await supabase.from("academy_package_courses").insert(f.pick.map((course_id) => ({ package_id: data.id, course_id })));
      if (e2) return say(e2.message, "error");
    }
    setF({ title: "", desc: "", price: "", days: 31, viewing: "", scope: "selected", lifetime: false, pick: [] });
    setCreating(false);
    say("Plan created. Publish it to put it on the pricing section.");
    reload();
  }

  async function publish(p) {
    const { error } = await supabase.from("academy_packages").update({ published: !p.published }).eq("id", p.id);
    error ? say(error.message, "error") : say(p.published ? "Plan hidden." : "Plan is on the pricing section.");
    reload();
  }
  async function remove(p) {
    if (!confirm(`Delete the plan “${p.title}”? People who already bought it keep their access.`)) return;
    const { error } = await supabase.from("academy_packages").delete().eq("id", p.id);
    error ? say(error.message, "error") : say("Plan deleted.");
    reload();
  }

  return (
    <section className="adm-card">
      <div className="adm-card-head">
        <div><h2>Plans</h2><p className="muted">A plan is what people pay for. It gives access to one or more courses for a set time. These fill the pricing section.</p></div>
        <button type="button" className="dx-solid-btn" onClick={() => setCreating((v) => !v)}><Icon name="plus" size={15} /> New plan</button>
      </div>

      {creating && (
        <form onSubmit={create} className="adm-form adm-new">
          <div className="adm-row">
            <label>Plan name<input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Premium Bundle" required autoFocus /></label>
            <label>Price (₦)<input type="number" min="1" value={f.price} onChange={(e) => set("price", e.target.value)} required /></label>
          </div>
          <label>Short description<textarea value={f.desc} onChange={(e) => set("desc", e.target.value)} rows={2} /></label>
          <div className="adm-row">
            <label>Access (days)<input type="number" min="1" value={f.days} onChange={(e) => set("days", e.target.value)} disabled={f.lifetime} /></label>
            <label>Viewing days (optional)<input type="number" min="1" value={f.viewing} onChange={(e) => set("viewing", e.target.value)} placeholder="blank = watch any day" disabled={f.lifetime} /></label>
            <label>Includes<select value={f.scope} onChange={(e) => set("scope", e.target.value)}><option value="selected">Courses I tick</option><option value="all">All published courses</option></select></label>
          </div>
          <label className="adm-check"><input type="checkbox" checked={f.lifetime} onChange={(e) => set("lifetime", e.target.checked)} /> Lifetime access (never expires)</label>
          {f.scope === "selected" && (
            <div className="adm-ticks">
              {courses.map((c) => (
                <label key={c.id} className="adm-check"><input type="checkbox" checked={f.pick.includes(c.id)} onChange={(e) => set("pick", e.target.checked ? [...f.pick, c.id] : f.pick.filter((x) => x !== c.id))} /> {c.title}</label>
              ))}
            </div>
          )}
          <button className="dx-solid-btn">Create plan</button>
        </form>
      )}

      {packages.length === 0 && <p className="muted">No plans yet.</p>}
      <ul className="adm-rows">
        {packages.map((p) => {
          const miss = missing(p);
          const onSale = p.published && readyIds.includes(p.id);
          const names = p.scope === "all" ? "Every published course" : courses.filter((c) => pkgCourses.some((x) => x.package_id === p.id && x.course_id === c.id)).map((c) => c.title).join(", ") || "No courses ticked";
          return (
            <li key={p.id}>
              <div className="adm-row-main">
                <div>
                  <h3>{p.title} <span className="adm-price">{naira(p.price_ngn)}</span></h3>
                  <p>{terms(p)} · {names}</p>
                  {p.published && !onSale && <p className="warnt">Not on sale yet: {miss.length ? `no videos in ${miss.join(", ")}` : "waiting for a video"}.</p>}
                </div>
                <span className={onSale ? "adm-b ok" : p.published ? "adm-b warn" : "adm-b"}>{onSale ? "On sale" : p.published ? "Waiting for videos" : "Draft"}</span>
                <button type="button" className="adm-act" onClick={() => publish(p)}>{p.published ? "Unpublish" : "Publish"}</button>
                <button type="button" className="adm-act danger" onClick={() => remove(p)} aria-label="Delete plan"><Icon name="trash" size={15} /></button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
