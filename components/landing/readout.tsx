import { cn } from "@/lib/utils";
import localFont from "next/font/local";
import { ReactNode } from "react";

const segment = localFont({
  src: "../../styles/fonts/DSEG7Modern-Bold.woff2",
  display: "swap",
  preload: false,
});

// DSEG renders "!" as a blank of digit width and "8" with every segment lit,
// so padding with "!" keeps the value right-aligned over its unlit ghost.
function toSegments(value: string, width: number) {
  const digits = value.replace(/[^0-9-]/g, "").length;
  const pad = Math.max(0, width - digits);
  return "!".repeat(pad) + value;
}

export function SegmentDigits({
  value,
  width = 5,
  decimals = 2,
  className,
}: Readonly<{
  value: string;
  width?: number;
  decimals?: number;
  className?: string;
}>) {
  const ghost =
    decimals > 0
      ? "8".repeat(width - decimals) + "." + "8".repeat(decimals)
      : "8".repeat(width);
  return (
    <span
      className={cn(
        segment.className,
        "relative inline-block leading-none tabular-nums",
        className
      )}
    >
      <span aria-hidden className="opacity-[0.07] select-none">
        {ghost}
      </span>
      <span className="sr-only">{value}</span>
      <span
        aria-hidden
        className="absolute inset-0 text-right dark:drop-shadow-[0_0_6px_hsl(var(--foreground)/0.35)]"
      >
        {toSegments(value, width)}
      </span>
    </span>
  );
}

export function ReadoutPanel({
  children,
  className,
}: Readonly<{ children: ReactNode; className?: string }>) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-muted/50 shadow-[inset_0_2px_6px_rgba(0,0,0,0.12)] dark:shadow-[inset_0_2px_10px_rgba(0,0,0,0.6)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function ReadoutLabel({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <span className="text-[0.7rem] font-medium uppercase tracking-[0.2em] text-muted-foreground">
      {children}
    </span>
  );
}
