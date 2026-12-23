"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/** A header button that opens a small panel. Escape, a click outside or a new page closes it. */
export function HeaderMenu({ label, trigger, className = "", children }: { label: string; trigger: ReactNode; className?: string; children: ReactNode }) {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpenOn(null); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenOn(null);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div ref={root} className="sm:relative">
      <button ref={button} type="button" aria-expanded={open} aria-controls={id} aria-label={label} title={label}
        onClick={() => setOpenOn(open ? null : path)} className={`grid h-11 min-w-11 shrink-0 place-items-center rounded-xl ${className}`}>
        {trigger}
      </button>
      <div id={id} hidden={!open} className="absolute top-full right-0 mt-3 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-line bg-surface p-2 shadow-xl">
        {children}
      </div>
    </div>
  );
}
