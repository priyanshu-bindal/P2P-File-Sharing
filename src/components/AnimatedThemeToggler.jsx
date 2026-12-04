import React, { useCallback, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";

export function AnimatedThemeToggler({
  className,
  theme,
  onThemeChange,
  ...props
}) {
  const isControlled = theme !== undefined;
  const [internalIsDark, setInternalIsDark] = useState(false);
  const isDark = isControlled ? theme === "dark" : internalIsDark;

  useEffect(() => {
    if (isControlled) return;
    const updateTheme = () => {
      setInternalIsDark(document.documentElement.classList.contains("dark"));
    };
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, [isControlled]);

  const applyNextTheme = useCallback(() => {
    const nextTheme = isDark ? "light" : "dark";

    if (isControlled) {
      onThemeChange?.(nextTheme);
      return;
    }
    const root = document.documentElement;
    root.classList.toggle("dark", nextTheme === "dark");
    root.classList.toggle("light", nextTheme === "light");
    document.getElementById("theme-color-meta")?.setAttribute("content", nextTheme === "dark" ? "#08090B" : "#e8ebf2");
    try {
      localStorage.setItem("theme", nextTheme);
    } catch (_) {}
    setInternalIsDark(nextTheme === "dark");
  }, [isDark, isControlled, onThemeChange]);

  const toggleTheme = (event) => {
    const root = document.documentElement;
    if (root.hasAttribute("data-theme-reveal")) return;
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      applyNextTheme();
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
    // Percentage coordinates also align with the snapshot at fractional display scales.
    root.style.setProperty("--theme-origin", `${100 * x / width}% ${100 * y / height}%`);
    root.style.setProperty("--theme-radius", `${100 * radius * Math.SQRT2 / Math.hypot(width, height)}%`);
    root.setAttribute("data-theme-reveal", "");
    const cleanup = () => {
      root.removeAttribute("data-theme-reveal");
      root.style.removeProperty("--theme-origin");
      root.style.removeProperty("--theme-radius");
    };
    try {
      const transition = document.startViewTransition(() => flushSync(applyNextTheme));
      transition.finished.then(cleanup, cleanup);
    } catch {
      cleanup();
      applyNextTheme();
    }
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      onPointerDown={(e) => e.stopPropagation()}
      style={{ WebkitTapHighlightColor: "transparent" }}
      className={cn(
        "relative flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/80 dark:border-white/[0.1] bg-[#e6eaf2] hover:bg-[#dce1ec] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-neutral-300 shadow-xs dark:shadow-sm active:scale-90 cursor-pointer touch-manipulation select-none",
        className
      )}
      title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
      aria-label="Toggle theme"
      {...props}
    >
      {isDark
        ? <Sun aria-hidden="true" className="h-4 w-4 text-amber-500" />
        : <Moon aria-hidden="true" className="h-4 w-4 text-blue-600" />}
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}

export const ThemeToggler = AnimatedThemeToggler;
