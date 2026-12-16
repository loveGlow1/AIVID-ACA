"use client";

import { useEffect } from "react";

/**
 * Cursor-aware buttons: a soft light follows the pointer and the button leans a few pixels toward it.
 * Mouse and trackpad only; off for touch screens and for visitors who prefer reduced motion.
 */
export default function CursorFx() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || calm) return;

    const SEL = ".btn, .dx-solid-btn, .dx-outline-btn";
    let current = null;
    let frame = 0;

    const reset = (el) => { el.style.removeProperty("--tx"); el.style.removeProperty("--ty"); };

    const onMove = (e) => {
      const el = e.target.closest?.(SEL) || null;
      if (current && current !== el) reset(current);
      current = el;
      if (!el) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        el.style.setProperty("--mx", `${x}px`);
        el.style.setProperty("--my", `${y}px`);
        el.style.setProperty("--tx", `${(((x - r.width / 2) / (r.width / 2)) * 5).toFixed(1)}px`);
        el.style.setProperty("--ty", `${(((y - r.height / 2) / (r.height / 2)) * 3).toFixed(1)}px`);
      });
    };
    const onLeave = () => { if (current) { reset(current); current = null; } };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return null;
}
