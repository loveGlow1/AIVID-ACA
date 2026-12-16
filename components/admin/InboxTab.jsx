"use client";

import React, { useState } from "react";
import { SUPPORT_EMAIL } from "@/lib/support";

const TOPIC = { payment: "Payment problem", access: "Can't open course", video: "Video won't play", refund: "Refund request", other: "Question" };
const enc = encodeURIComponent;

export default function InboxTab({ ctx }) {
  const { supabase, say, reload, messages } = ctx;
  const [filter, setFilter] = useState("open");
  const shown = messages.filter((m) => filter === "all" || m.status === filter);
  const nOpen = messages.filter((m) => m.status === "open").length;

  async function setStatus(m, status) {
    const { error } = await supabase.from("academy_support_messages").update({ status, resolved_at: status === "resolved" ? new Date().toISOString() : null }).eq("id", m.id);
    error ? say(error.message, "error") : say(status === "resolved" ? "Marked as resolved." : "Reopened.");
    reload();
  }
  async function remove(m) {
    if (!confirm("Delete this message for good?")) return;
    const { error } = await supabase.from("academy_support_messages").delete().eq("id", m.id);
    error ? say(error.message, "error") : say("Message deleted.");
    reload();
  }
  const reply = (m) => `mailto:${m.email}?cc=${enc(SUPPORT_EMAIL)}&subject=${enc(`Re: ${TOPIC[m.topic] || "Your message"} — Learn Stark AI Video Academy`)}&body=${enc(`Hi,\n\n\n\n---\nYou wrote:\n${m.message}`)}`;

  return (
    <>
      <section className="adm-stats">
        <div><b>{nOpen}</b><span>open</span></div>
        <div><b>{messages.length - nOpen}</b><span>resolved</span></div>
        <div><b>{messages.length}</b><span>total (latest 200)</span></div>
      </section>
      <section className="adm-card">
        <div className="adm-card-head">
          <h2>Support inbox <small>messages from students, live</small></h2>
          <div className="adm-seg" role="tablist">
            {[["open", `Open (${nOpen})`], ["resolved", "Resolved"], ["all", "All"]].map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? "active" : ""} onClick={() => setFilter(k)}>{label}</button>
            ))}
          </div>
        </div>
        {shown.length === 0 && <p className="muted">{filter === "open" ? "No open messages. You're all caught up." : "Nothing here."}</p>}
        <ul className="adm-rows">
          {shown.map((m) => (
            <li key={m.id}>
              <div className="adm-row-main">
                <div>
                  <h3>{m.email} <span className="adm-b">{TOPIC[m.topic] || m.topic}</span></h3>
                  <p>{new Date(m.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}{m.payment_ref ? ` · payment ${m.payment_ref}` : ""}</p>
                </div>
                <span className={m.status === "open" ? "adm-b warn" : "adm-b ok"}>{m.status === "open" ? "Open" : "Resolved"}</span>
              </div>
              <p className="adm-msg-body">{m.message}</p>
              <div className="adm-lesson-actions">
                <a className="adm-act play" href={reply(m)}>Reply by email</a>
                {m.status === "open"
                  ? <button type="button" className="adm-act" onClick={() => setStatus(m, "resolved")}>Mark resolved</button>
                  : <button type="button" className="adm-act" onClick={() => setStatus(m, "open")}>Reopen</button>}
                <button type="button" className="adm-act danger" onClick={() => remove(m)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
