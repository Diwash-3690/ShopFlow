import React, { useEffect, useRef } from "react";
import { cn } from "../../lib/utils";

/**
 * Base skeleton primitive reserving exact dimensions to avoid CLS.
 * Uses surface-aware color-mix() tokens and respects prefers-reduced-motion & forced-colors.
 */
export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn("skeleton-surface rounded-lg", className)}
      {...props}
    />
  );
}

/**
 * Accessible live region that MUST stay mounted empty before loading begins.
 * Appends a no-break space (\u00A0) on repeated identical messages so VoiceOver re-announces them.
 */
export function LiveLoadingStatus({ loading, message = "Loading content..." }) {
  const ref = useRef(null);
  const lastMsgRef = useRef("");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!loading) {
      el.textContent = "";
      return;
    }
    const timer = setTimeout(() => {
      if (!ref.current) return;
      let nextMsg = message;
      if (nextMsg === lastMsgRef.current) nextMsg += "\u00A0";
      lastMsgRef.current = nextMsg;
      ref.current.textContent = nextMsg;
    }, 100);
    return () => clearTimeout(timer);
  }, [loading, message]);

  return <p ref={ref} role="status" aria-live="polite" className="sr-only" />;
}

export function ShopCardSkeletonGrid({ count = 6 }) {
  return (
    <div
      className="skeleton grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
      aria-busy="true"
      inert="true"
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-6 rounded-3xl border border-slate-200/80 bg-white space-y-4">
          <div className="flex justify-between items-center">
            <Skeleton className="h-5 w-24 rounded-lg" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-6 w-3/4 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-2/3 rounded-md" />
          </div>
          <Skeleton className="h-10 w-full rounded-xl mt-2" />
        </div>
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div
      className="skeleton grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5"
      aria-busy="true"
      inert="true"
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
          <Skeleton className="w-full aspect-[4/3] rounded-none" />
          <div className="p-4 space-y-3">
            <Skeleton className="h-3 w-16 rounded-sm" />
            <Skeleton className="h-4 w-4/5 rounded-sm" />
            <Skeleton className="h-3 w-full rounded-sm" />
            <Skeleton className="h-6 w-24 rounded-md" />
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeletonRows({ rows = 6, cols = 6 }) {
  return (
    <div
      className="skeleton rounded-3xl border border-slate-200/90 bg-white overflow-hidden"
      aria-busy="true"
      inert="true"
      aria-hidden="true"
    >
      <div className="p-4 border-b border-slate-100 flex gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-3 flex-1 rounded-sm" />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="px-6 py-4 flex items-center gap-4">
            <Skeleton className="w-11 h-11 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/5 rounded-sm" />
              <Skeleton className="h-3 w-3/5 rounded-sm" />
            </div>
            {Array.from({ length: Math.max(1, cols - 2) }).map((_, c) => (
              <Skeleton key={c} className="h-5 w-16 rounded-lg hidden sm:block" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrderCardSkeletonList({ count = 4 }) {
  return (
    <div className="skeleton space-y-4" aria-busy="true" inert="true" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-slate-200/90 p-5 sm:p-6 bg-white space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex gap-2">
              <Skeleton className="h-7 w-28 rounded-xl" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="h-4 w-32 rounded-sm" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-full rounded-sm" />
            <Skeleton className="h-4 w-5/6 rounded-sm" />
          </div>
          <div className="flex justify-between items-center pt-3 border-t border-slate-100">
            <Skeleton className="h-6 w-32 rounded-md" />
            <Skeleton className="h-9 w-36 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageFallbackSkeleton() {
  return (
    <div className="min-h-dvh bg-slate-50 p-4 sm:p-8 max-w-6xl mx-auto space-y-6" aria-busy="true">
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-40 rounded-xl" />
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-8 w-64 rounded-lg" />
        <Skeleton className="h-4 w-96 max-w-full rounded-sm" />
      </div>
      <ShopCardSkeletonGrid count={6} />
    </div>
  );
}
