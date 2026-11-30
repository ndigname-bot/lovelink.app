"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Ambient raindrop-on-water ripple effect: large, soft aqua ripples appear
 * gently at random positions across the screen (plus on tap/click),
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
      setRipples((prev) => [...prev.slice(-4), { id, x, y, isPercent }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 2200);
    };

    // Initial soft raindrop shortly after mount
    const initTimer = setTimeout(() => {
      spawnRipple(25 + Math.random() * 50, 20 + Math.random() * 55, true);
    }, 450);

    // Gentle drizzle at random screen coordinates
    const drizzleInterval = setInterval(() => {
      const rx = 8 + Math.random() * 84;
      const ry = 8 + Math.random() * 84;
      spawnRipple(rx, ry, true);
    }, 1100);

    // Light tap/click ripple (no pointermove = zero mobile lag)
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
    <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden" aria-hidden="true">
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
            {/* Large soft glowing aqua water ripple */}
            <motion.span
              initial={{ scale: 0.08, opacity: 0.65 }}
              animate={{ scale: 1, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.9, ease: [0.16, 1, 0.3, 1] }}
              className="block w-48 h-48 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(103,232,249,0.42) 0%, rgba(34,211,238,0.16) 52%, rgba(34,211,238,0) 72%)",
              }}
            />
            {/* Concentric water surface ring */}
            <motion.span
              initial={{ scale: 0.06, opacity: 0.6 }}
              animate={{ scale: 1.15, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.05, delay: 0.08, ease: "easeOut" }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 block w-48 h-48 rounded-full border border-cyan-300/45"
            />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
