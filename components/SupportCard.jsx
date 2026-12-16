"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { SUPPORT_EMAIL, supportMailto, supportGmail } from "@/lib/support";

/** Contact options that work with or without a mail app on the visitor's device. */
export default function SupportCard({ accountEmail, reference }) {
  const [copied, setCopied] = useState(false);
  const body = [
    "Hello, I need help with Learn Stark AI Video Academy.",
    "",
    accountEmail ? `My account email: ${accountEmail}` : "",
    reference ? `Payment reference: ${reference}` : "",
    "",
    "What happened:",
    ""
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  const msg = { subject: "Learn Stark AI Video Academy support", body };

  async function copy() {
    try { await navigator.clipboard.writeText(SUPPORT_EMAIL); } catch { /* the address is shown on screen */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="sup-card">
      <div className="sup-addr">
        <Icon name="headset" size={22} />
        <div>
          <small>Email us at</small>
          <strong>{SUPPORT_EMAIL}</strong>
        </div>
      </div>
      <div className="sup-actions">
        <a className="dx-solid-btn" href={supportMailto(msg)}>Email support</a>
        <a className="dx-outline-btn" href={supportGmail(msg)} target="_blank" rel="noopener noreferrer">Open in Gmail</a>
        <button type="button" className="dx-outline-btn" onClick={copy}>{copied ? "Copied ✓" : "Copy address"}</button>
      </div>
      <p className="sup-tip">Your account email{reference ? " and latest payment reference are" : " is"} already in the message, so we can find you quickly.</p>
    </div>
  );
}
