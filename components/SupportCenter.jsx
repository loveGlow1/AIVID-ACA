"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { SUPPORT_EMAIL, supportMailto, supportGmail } from "@/lib/support";

const TOPICS = [
  ["payment", "Payment problem", "I paid but something isn't right with my payment.", "What I paid for and what went wrong:"],
  ["access", "Can't open my course", "I can't open a course I should have access to.", "Which course, and what you see when you open it:"],
  ["video", "Video won't play", "A video isn't playing properly.", "Which course and lesson, the device and browser you use, and what happens:"],
  ["refund", "Refund request", "I'd like to ask for a refund.", "Why you're asking (see the Refund Policy first):"],
  ["other", "Something else", "I have a question.", "How can we help?"]
];

/** Contact support by email: pick a topic, then open the message in your mail app or in Gmail. */
export default function SupportCenter({ accountEmail, reference }) {
  const [topic, setTopic] = useState("payment");
  const [copied, setCopied] = useState(false);
  const t = TOPICS.find((x) => x[0] === topic);
  const body = [
    "Hello, I need help with Learn Stark AI Video Academy.",
    "",
    t[2],
    accountEmail ? `My account email: ${accountEmail}` : "",
    reference ? `Latest payment reference: ${reference}` : "",
    "",
    t[3],
    ""
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  const msg = { subject: `Support: ${t[1]}`, body };

  async function copy() {
    try { await navigator.clipboard.writeText(SUPPORT_EMAIL); } catch { /* the address is shown on screen anyway */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="dx-set-card dx-sup-single">
      <h3><Icon name="headset" size={18} /> Contact us</h3>
      <div className="dx-sup-addr">
        <div><small>Email us at</small><strong>{SUPPORT_EMAIL}</strong></div>
        <button type="button" className="dx-dl-btn ghost" onClick={copy}>{copied ? "Copied ✓" : "Copy"}</button>
      </div>
      <p className="dx-set-note">What is this about? Pick a topic and we'll start the message for you.</p>
      <div className="dx-sup-topics" role="radiogroup" aria-label="Topic">
        {TOPICS.map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={topic === k} className={topic === k ? "active" : ""} onClick={() => setTopic(k)}>{label}</button>
        ))}
      </div>
      <div className="dx-photo-actions">
        <a className="dx-dl-btn" href={supportMailto(msg)}>Email support</a>
        <a className="dx-dl-btn ghost" href={supportGmail(msg)} target="_blank" rel="noopener noreferrer">Open in Gmail</a>
      </div>
      <p className="dx-set-note small">Your account email{reference ? " and your latest payment reference are" : " is"} added to the message so we can find you quickly. We reply within 2 working days.</p>
    </div>
  );
}
