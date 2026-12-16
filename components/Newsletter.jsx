"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function Newsletter() {
  const [supabase] = useState(() => createClient());
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | busy | done | error
  const [msg, setMsg] = useState("");

  async function submit(e) {
    e.preventDefault();
    const clean = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) { setState("error"); return setMsg("Enter a valid email address."); }
    setState("busy");
    const { error } = await supabase.from("academy_subscribers").insert({ email: clean });
    // 23505 = already on the list, which is fine for the visitor
    if (error && error.code !== "23505") { setState("error"); return setMsg("Could not subscribe right now. Please try again."); }
    setState("done");
    setMsg("You're on the list. Watch your inbox for new tutorials.");
    setEmail("");
  }

  return (
    <>
      <form className="newsletter" onSubmit={submit} noValidate>
        <input type="email" placeholder="Enter your email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <button type="submit" className="btn btn-primary" disabled={state === "busy"}>{state === "busy" ? "Joining…" : "Subscribe"}</button>
      </form>
      {msg && <p className={state === "error" ? "nl-msg error" : "nl-msg"} role="status">{msg}</p>}
    </>
  );
}
