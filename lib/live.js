"use client";

import { useEffect, useRef } from "react";

/**
 * Keeps a screen live. Runs `onChange` (a refetch) whenever one of the tables changes in the database,
 * when the tab becomes visible again, and when the browser comes back online.
 * Row-level security still applies: a student only receives events for rows they are allowed to see.
 */
export function useLive(supabase, tables, onChange) {
  const cb = useRef(onChange);
  cb.current = onChange;
  const key = tables.join(",");

  useEffect(() => {
    let timer;
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(() => cb.current?.(), 350); // batch bursts of changes into one refetch
    };
    const channel = supabase.channel(`live-${key}-${Math.random().toString(36).slice(2, 8)}`);
    key.split(",").forEach((table) => channel.on("postgres_changes", { event: "*", schema: "public", table }, bump));
    channel.subscribe();

    const onVisible = () => document.visibilityState === "visible" && bump();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", bump);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", bump);
      supabase.removeChannel(channel);
    };
  }, [supabase, key]);
}
