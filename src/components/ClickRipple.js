"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Very slow, serene raindrop-on-water ripple effect for Standard Anniversary:
 * large, soft aqua ripples appear gently at random screen spots,
 * using GPU-only transform + opacity animations for zero mobile lag.
 */
export default function ClickRipple() {
  const [ripples, setRipples] = useState([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) return;

    const spawnRipple = (x, y, isPercent = false) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setRipples((prev) => [...prev.slice(-3), { id, x, y, isPercent }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 4200);
    };

    // Initial gentle raindrop shortly after mount
    const initTimer = setTimeout(() => {
      spawnRipple(25 + Math.random() * 50, 20 + Math.random() * 55, true);
    }, 600);

    // Very slow drizzle at random screen coordinates
    const drizzleInterval = setInterval(() => {
      const rx = 10 + Math.random() * 80;
      const ry = 10 + Math.random() * 80;
      spawnRipple(rx, ry, true);
    }, 2600);

    // Light tap/click ripple
    const handlePointerDown = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      spawnRipple(e.clientX, e.clientY, false);
    };

    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    return () => {
      clearTimeout(initTimer);
      clearInterval(drizzleInterval);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {ripples.map((r) => (
          <div
            key={r.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 will-change-transform"
            style={{
              left: r.isPercent ? `${r.x}%` : r.x,
              top: r.isPercent ? `${r.y}%` : r.y,
            }}
          >
            {/* Large slow glowing aqua water ripple */}
            <motion.span
              initial={{ scale: 0.06, opacity: 0.58 }}
              animate={{ scale: 1.05, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 3.6, ease: [0.16, 1, 0.3, 1] }}
              className="block w-56 h-56 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(103,232,249,0.38) 0%, rgba(34,211,238,0.14) 52%, rgba(34,211,238,0) 72%)",
              }}
            />
            {/* Slow concentric water surface ring */}
            <motion.span
              initial={{ scale: 0.05, opacity: 0.52 }}
              animate={{ scale: 1.25, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 3.9, delay: 0.15, ease: "easeOut" }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 block w-56 h-56 rounded-full border border-cyan-300/40"
            />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
