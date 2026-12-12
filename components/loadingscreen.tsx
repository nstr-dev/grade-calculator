"use client";
import { LoadingSpinner } from "@/components/ui/spinner";
import { useLoginProviders } from "@/lib/hooks/useLoginProviders";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { useState } from "react";

export function LoadingScreen() {
  const session = useSession();
  const providerQuery = useLoginProviders();
  const [gone, setGone] = useState(false);

  const show =
    session.status === "loading" ||
    (providerQuery.isFetching && !providerQuery.data);

  if (show && gone) setGone(false);
  if (gone) return null;

  return (
    <div
      aria-hidden={!show}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && !show) setGone(true);
      }}
      className={cn(
        "fixed inset-0 flex flex-col items-center justify-center bg-background z-50 transition-opacity duration-500 ease-out",
        !show && "pointer-events-none opacity-0",
      )}
    >
      <div className="items-center gap-8 flex flex-col">
        <h1 className="text-4xl font-bold tracking-tight text-white-900 sm:text-6xl">
          Grade
          <br />
          Calculator
        </h1>
        <LoadingSpinner size="50" />
      </div>
    </div>
  );
}
