"use client";
import type { ComponentProps, ReactNode } from "react";

/** The one thing to do next: plain ink, white words. */
export function Cta({ children, icon, busy, className = "", ...o }: ComponentProps<"button"> & { icon?: ReactNode; busy?: boolean }) {
  return (
    <button type="button" {...o} disabled={o.disabled || busy} className={`cta ${className}`} data-busy={busy || undefined}>
      <span>
        {children}
        {icon}
      </span>
    </button>
  );
}
