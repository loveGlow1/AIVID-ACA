"use client";

import { useEffect, useRef, useState } from "react";
import { clipFor } from "@/lib/motion";

/**
 * A thumbnail that moves. Uses a looping clip when one exists, otherwise a slow camera drift.
 * Clips play only while on screen, stay still for visitors who prefer reduced motion,
 * and show the still picture until the clip is ready.
 */
export default function MotionThumb({ src, alt = "", shape = "wide", delay = 0 }) {
  const clip = clipFor(src, shape);
  const ref = useRef(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || reduced) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.2 }
    );
    io.observe(v);
    return () => io.disconnect();
  }, [clip, reduced]);

  if (!clip || reduced) {
    return <img className={clip || reduced ? "mt-still" : "mt-still mt-kb"} style={{ animationDelay: `${-delay}s` }} src={src} alt={alt} />;
  }
  return (
    <video ref={ref} className="mt-video" poster={src} muted loop playsInline preload="metadata" aria-label={alt}>
      <source src={`${clip}.webm`} type="video/webm" />
      <source src={`${clip}.mp4`} type="video/mp4" />
    </video>
  );
}
