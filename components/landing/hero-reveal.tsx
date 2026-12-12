"use client";

import { cn } from "@/lib/utils";
import { PointerEvent, ReactNode } from "react";

export function HeroReveal({
  children,
  className,
}: Readonly<{ children: ReactNode; className?: string }>) {
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - r.left}px`);
    el.style.setProperty("--y", `${e.clientY - r.top}px`);
  };

  return (
    <div
      onPointerMove={onPointerMove}
      className={cn("hero-reveal group relative", className)}
    >
      {children}
      <div
        aria-hidden
        className="hero-reveal-glow pointer-events-none absolute inset-0 rounded-lg opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
    </div>
  );
}
