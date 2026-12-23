"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useLang } from "./language";

/** Colours the browser's address bar to match the chosen theme, not the device's. */
export function ThemeColor() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const color = resolvedTheme === "dark" ? "#13211e" : "#e3eae7";
    const apply = () => document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { if (m.getAttribute("content") !== color) m.setAttribute("content", color); });
    apply();
    // Next.js replaces this tag when the page changes.
    const watch = new MutationObserver(apply);
    watch.observe(document.head, { childList: true });
    return () => watch.disconnect();
  }, [resolvedTheme]);
  return null;
}

export function ThemeToggle() {
  const { t } = useLang();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      aria-label={t("Switch between light and dark theme")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="raised-sm grid size-11 place-items-center rounded-xl"
    >
      <Moon className="size-5 dark:hidden" aria-hidden="true" />
      <Sun className="hidden size-5 dark:block" aria-hidden="true" />
    </button>
  );
}
