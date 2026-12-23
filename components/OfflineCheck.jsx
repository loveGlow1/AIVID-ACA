"use client";

import { useState } from "react";
import { listOffline, rememberedUser } from "@/lib/offline";

// Can a saved lesson really be played by this browser? Load it into a hidden video and see.
function canPlay(blob) {
  return new Promise((resolve) => {
    const typed = blob.type && blob.type.startsWith("video/") ? blob : new Blob([blob], { type: "video/mp4" });
    const url = URL.createObjectURL(typed);
    const v = document.createElement("video");
    v.preload = "metadata"; v.muted = true;
    const done = (ok, why) => { clearTimeout(t); v.removeAttribute("src"); URL.revokeObjectURL(url); resolve({ ok, why }); };
    const t = setTimeout(() => done(false, "it took too long to open"), 8000);
    v.onloadedmetadata = () => done(v.duration > 0, "it has no length");
    v.onerror = () => done(false, ["", "it was stopped", "it could not be read", "it is damaged", "this browser cannot play this file"][v.error?.code || 0] || "it could not be opened");
    v.src = url;
  });
}

/** Shows, step by step, whether offline watching is ready on this device. With a connection it also repairs what it can. */
export default function OfflineCheck({ userId }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    const online = typeof navigator !== "undefined" && navigator.onLine;
    const out = [];
    let storedPage = false, workerOn = false;
    try {
      if (online && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const c = await caches.open("aivid-shell-v2");
        const res = await fetch("/dashboard", { credentials: "include" });
        if (res.ok && !res.redirected) await c.put("/dashboard", res);
        const urls = [...new Set(performance.getEntriesByType("resource").map((r) => r.name))].filter((u) => u.startsWith(location.origin));
        (reg.active || navigator.serviceWorker.controller)?.postMessage({ type: "cache", urls });
        await new Promise((r) => setTimeout(r, 1500));
        try { await navigator.storage?.persist?.(); } catch {}
      }
      workerOn = !!(navigator.serviceWorker && (navigator.serviceWorker.controller || (await navigator.serviceWorker.getRegistration())));
      storedPage = !!(await caches.match("/dashboard", { cacheName: "aivid-shell-v2" }));
    } catch {}
    out.push([storedPage && workerOn, "The dashboard is stored on this device", storedPage && workerOn ? "" : online ? "It could not be stored. Open this page in your normal browser (not a private window) and try again." : "Connect to the internet and press the button again."]);
    out.push([rememberedUser()?.id === userId, "Your sign-in is remembered for offline use", rememberedUser()?.id === userId ? "" : "Reload this page while online."]);
    let kept = null; try { kept = await navigator.storage?.persisted?.(); } catch {}
    out.push([kept !== false, "The browser keeps saved lessons when space runs low", kept !== false ? "" : "Your browser may clear them if the phone is short of space. Free some space so it can keep them."]);
    const mine = (await listOffline()).filter((r) => r.userId === userId);
    if (mine.length === 0) out.push([false, "A lesson is saved on this device", "Open a lesson and tap “Save for offline”, and wait until it says Saved."]);
    for (const r of mine) {
      const res = r.blob ? await canPlay(r.blob) : { ok: false, why: "the file is missing" };
      out.push([res.ok, `${r.title} · ${(r.size / 1048576).toFixed(0)} MB`, res.ok ? "" : `This saved copy will not play: ${res.why}. Remove it and save it again.`]);
    }
    setRows(out);
    setBusy(false);
  }

  return (
    <div style={{ marginTop: 12 }}>
      <div className="dx-photo-actions">
        <button type="button" className="dx-dl-btn ghost" onClick={run} disabled={busy}>{busy ? "Checking…" : "Check offline watching"}</button>
      </div>
      {rows && (
        <ul style={{ listStyle: "none", padding: 0, margin: "10px 0 0", display: "grid", gap: 8, fontSize: 13 }}>
          {rows.map(([ok, label, fix], i) => (
            <li key={i} style={{ display: "grid", gridTemplateColumns: "20px 1fr", gap: 8 }}>
              <b style={{ color: ok ? "#58E17F" : "#ff9a9a" }}>{ok ? "✓" : "✗"}</b>
              <span>{label}{fix && <small style={{ display: "block", color: "#9aa5a0" }}>{fix}</small>}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
