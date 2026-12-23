"use client";

import React from "react";

interface Flake {
  left: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

// Deterministic positions so there are zero SSR hydration mismatches
const FLAKES: Flake[] = Array.from({ length: 34 }, (_, i) => {
  const seed = (i * 9301 + 49297) % 233280;
  const r1 = seed / 233280;
  const r2 = ((i * 7919 + 12347) % 10000) / 10000;
  const r3 = ((i * 3571 + 29173) % 10000) / 10000;
  return {
    left: `${(r1 * 100).toFixed(2)}%`,
    size: 2.5 + (i % 4) * 1.15,
    duration: 9 + r2 * 11,
    delay: -(r3 * 18),
    opacity: 0.25 + (i % 5) * 0.1,
  };
});

export function SnowOverlay({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden print:hidden"
    >
      {FLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="snowflake absolute top-0 rounded-full bg-sky-300/80 dark:bg-white dark:shadow-[0_0_4px_rgba(255,255,255,0.65)]"
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDuration: `${flake.duration.toFixed(2)}s`,
            animationDelay: `${flake.delay.toFixed(2)}s`,
          }}
        />
      ))}
    </div>
  );
}
