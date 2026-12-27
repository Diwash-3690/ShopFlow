import React from "react";
import { Package } from "lucide-react";
import { Button } from "./button";
import { Card } from "./card";

/**
 * Reusable, accessible empty state with clear next-step CTA.
 */
export function EmptyState({
  icon: Icon = Package,
  title = "Nothing here yet",
  description = "When items are available, they will show up right here.",
  badge = null,
  actionLabel = null,
  onAction = null,
  secondaryActionLabel = null,
  onSecondaryAction = null,
  className = "",
}) {
  return (
    <Card
      className={`rounded-3xl border border-slate-200/90 bg-white p-8 sm:p-12 text-center shadow-2xs ${className}`}
    >
      <div className="max-w-md mx-auto space-y-3.5">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200/70 text-slate-400 flex items-center justify-center mx-auto">
          <Icon className="w-7 h-7" aria-hidden="true" />
        </div>
        {badge && <div className="flex justify-center">{badge}</div>}
        <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
          {title}
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          {description}
        </p>
        {(actionLabel || secondaryActionLabel) && (
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            {actionLabel && onAction && (
              <Button
                type="button"
                onClick={onAction}
                className="w-full sm:w-auto min-h-[40px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                {actionLabel}
              </Button>
            )}
            {secondaryActionLabel && onSecondaryAction && (
              <Button
                type="button"
                variant="outline"
                onClick={onSecondaryAction}
                className="w-full sm:w-auto min-h-[40px] px-5 rounded-xl text-xs font-bold border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {secondaryActionLabel}
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

export default EmptyState;
