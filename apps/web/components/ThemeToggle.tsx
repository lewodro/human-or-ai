"use client";

import { Moon, Sun } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTheme } from "./ThemeProvider";

/**
 * A small sliding switch in the header. The knob glides between sun and moon,
 * the icon cross-fades, and the whole control squishes slightly on press.
 */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const reduce = useReducedMotion();
  const dark = theme === "dark";
  const next = dark ? "light" : "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      onClick={toggle}
      className="tap group relative h-9 w-[62px] shrink-0 rounded-full border border-line bg-surface text-muted transition-colors hover:border-ink/20 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
    >
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-between px-[9px]">
        <Sun size={13} strokeWidth={1.9} className={dark ? "opacity-45" : "opacity-0"} />
        <Moon size={13} strokeWidth={1.9} className={dark ? "opacity-0" : "opacity-45"} />
      </span>

      <motion.span
        aria-hidden="true"
        className="absolute left-[3px] top-[3px] grid h-[28px] w-[28px] place-items-center rounded-full bg-ink text-paper shadow-[0_2px_8px_-2px_rgba(36,36,32,0.55)]"
        animate={{ x: dark ? 26 : 0 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 34, mass: 0.7 }}
      >
        <motion.span
          key={dark ? "moon" : "sun"}
          initial={reduce ? false : { rotate: -35, scale: 0.6, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={reduce ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid place-items-center"
        >
          {dark ? <Moon size={14} strokeWidth={2} /> : <Sun size={14} strokeWidth={2} />}
        </motion.span>
      </motion.span>
    </button>
  );
}
