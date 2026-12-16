"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { SUPPORT_EMAIL, supportMailto, supportGmail } from "@/lib/support";
import { naira } from "@/lib/academy";

const TOPICS = [
  ["payment", "Payment problem", "I paid but something isn't right with my payment.", "What I paid for and what went wrong:"],
  ["access", "Can't open my course", "I can't open a course I should have access to.", "Which course, and what you see when you open it:"],
  ["video", "Video won't play", "A video isn't playing properly.", "Which course and lesson, the device and browser you use, and what happens:"],
  ["refund", "Refund request", "I'd like to ask for a refund.", "Why you're asking (see the Refund Policy first):"],
  ["other", "Something else", "I have a question.", "How can we help?"]
];

const QUICK = [
  ["I paid but I don't see my course", "Open My Courses and refresh the page. Access is added the moment Paystack confirms your payment, which usually takes seconds. If it still isn't there after 5 minutes, choose “Payment problem” above and send us the reference shown under Your details."],
  ["A video won't play", "Check your connection and try again. Chrome, Safari, Edge and Firefox all work. If you saved the lesson for offline, remove it from Downloads and save it again. Still stuck? Choose “Video won't play” and tell us the lesson and your device."],
  ["Why is my course locked?", "A course locks when your access period ends or, on viewing-day plans, when all your viewing days are used. The course card shows exactly how long you have. You can renew from the course card at any time."],
  ["I forgot my password", "Sign out, then choose “Forgot password?” on the sign in page and follow the email link. You can change it any time in Settings."],
  ["How do refunds work?", "You can ask within 7 days if you haven't started the course, and payment problems are always fixed or refunded. Read the full Refund Policy at the link below, then choose “Refund request”."]
];

export default function SupportCenter({ supabase, userId, accountEmail, payments = [], messages = [], onSent }) {
  const [topic, setTopic] = useState("payment");
  const [ref, setRef] = useState(payments[0]?.reference || "");
  const [copied, setCopied] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sentMsg, setSentMsg] = useState(null); // {ok, text}
  async function send(e) {
    e.preventDefault();
    const msg = text.trim();
    if (msg.length < 5) return setSentMsg({ ok: false, text: "Please tell us a little more (at least a few words)." });
    setSending(true); setSentMsg(null);
    const { error } = await supabase.from("academy_support_messages").insert({ user_id: userId, topic, message: msg, payment_ref: ref || null });
    setSending(false);
    if (error) return setSentMsg({ ok: false, text: error.message });
    setText("");
    setSentMsg({ ok: true, text: "Message sent. We'll reply to your account email within 2 working days." });
    onSent?.();
  }
  const t = TOPICS.find((x) => x[0] === topic);
  const body = [
    "Hello, I need help with Learn Stark AI Video Academy.",
    "",
    t[2],
    accountEmail ? `My account email: ${accountEmail}` : "",
    ref ? `Payment reference: ${ref}` : "",
    "",
    t[3],
    ""
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  const msg = { subject: `Support: ${t[1]}`, body };

  async function copy(text, key) {
    try { await navigator.clipboard.writeText(text); } catch { /* shown on screen anyway */ }
    setCopied(key);
    setTimeout(() => setCopied(""), 1800);
  }

  return (
    <div className="dx-set-grid dx-sup">
      <div className="dx-set-card">
        <h3><Icon name="review" size={18} /> Send us a message</h3>
        <p className="dx-set-note">Your message is saved straight to our support inbox. We reply to {accountEmail} within 2 working days.</p>
        <div className="dx-sup-topics" role="radiogroup" aria-label="Topic">
          {TOPICS.map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={topic === k} className={topic === k ? "active" : ""} onClick={() => setTopic(k)}>{label}</button>
          ))}
        </div>
        <form className="dx-set-form" onSubmit={send}>
          {payments.length > 0 && (
            <label>Payment this is about (optional)
              <select value={ref} onChange={(e) => setRef(e.target.value)}>
                <option value="">None</option>
                {payments.map((o) => <option key={o.id} value={o.reference}>{o.title} · {naira(o.amount_ngn)} · {o.reference}</option>)}
              </select>
            </label>
          )}
          <label>Your message<textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={4000} placeholder={t[3]} required /></label>
          {sentMsg && <p className={sentMsg.ok ? "dx-ok" : "dx-err"} role="status">{sentMsg.text}</p>}
          <button className="dx-dl-btn" disabled={sending}>{sending ? "Sending…" : "Send message"}</button>
        </form>
      </div>

      <div className="dx-set-card">
        <h3><Icon name="list" size={18} /> Your messages</h3>
        {messages.length === 0 && <p className="dx-set-note">You haven't sent us a message yet. Anything you send appears here, with its status.</p>}
        <div className="dx-sup-msgs">
          {messages.map((m) => (
            <div key={m.id} className="dx-sup-msg">
              <div className="dx-sup-msg-top">
                <strong>{TOPICS.find((x) => x[0] === m.topic)?.[1] || "Message"}</strong>
                <span className={m.status === "resolved" ? "dx-pill ok" : "dx-pill"}>{m.status === "resolved" ? "Resolved" : "Open"}</span>
              </div>
              <p>{m.message}</p>
              <small>{new Date(m.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}{m.payment_ref ? ` · ${m.payment_ref}` : ""}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="dx-set-card">
        <h3><Icon name="headset" size={18} /> Prefer email?</h3>
        <div className="dx-sup-addr">
          <div><small>Email us at</small><strong>{SUPPORT_EMAIL}</strong></div>
          <button type="button" className="dx-dl-btn ghost" onClick={() => copy(SUPPORT_EMAIL, "addr")}>{copied === "addr" ? "Copied ✓" : "Copy"}</button>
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
        <p className="dx-set-note small">Your account email{ref ? " and the payment reference you pick are" : " is"} added to the message so we can find you quickly. We reply within 2 working days.</p>
      </div>

      <div className="dx-set-card">
        <h3><Icon name="doc" size={18} /> Your details</h3>
        <div className="dx-sup-row">
          <div><small>Account email</small><strong>{accountEmail}</strong></div>
          <button type="button" className="dx-dl-btn ghost" onClick={() => copy(accountEmail, "mail")}>{copied === "mail" ? "Copied ✓" : "Copy"}</button>
        </div>
        <p className="dx-set-note">{payments.length ? "Your payments. Choose the one this message is about." : "No payments on this account yet."}</p>
        <div className="dx-sup-pays">
          {payments.map((o) => (
            <div key={o.id} className={ref === o.reference ? "dx-sup-pay active" : "dx-sup-pay"}>
              <label>
                <input type="radio" name="payref" checked={ref === o.reference} onChange={() => setRef(o.reference)} />
                <span><strong>{o.title} · {naira(o.amount_ngn)}</strong><small>ref {o.reference}</small></span>
              </label>
              <button type="button" className="dx-dls-dots" onClick={() => copy(o.reference, o.id)} aria-label="Copy reference">{copied === o.id ? "✓" : <Icon name="doc" size={16} />}</button>
            </div>
          ))}
        </div>
      </div>

      <div className="dx-set-card dx-sup-wide">
        <h3><Icon name="star" size={18} /> Quick answers</h3>
        <div className="dx-sup-qa">
          {QUICK.map(([q, a]) => (
            <details key={q} className="dx-sup-q"><summary>{q}</summary><p>{a}</p></details>
          ))}
        </div>
        <p className="dx-set-note small"><a href="/refunds">Refund Policy</a> · <a href="/terms">Terms of Service</a> · <a href="/privacy">Privacy Policy</a></p>
      </div>
    </div>
  );
}
