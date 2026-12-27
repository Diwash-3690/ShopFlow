import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";

/**
 * Accessible server-driven Pagination bar with 44px mobile touch targets & tabular numerals.
 */
export function Pagination({ pagination, onPageChange, disabled = false, className = "" }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { page = 1, totalPages = 1, total = 0, limit = 20, hasPrevPage, hasNextPage } = pagination;
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 ${className}`}
    >
      <p className="text-xs text-slate-500 font-medium tabular-nums">
        Showing <strong className="text-slate-800">{start} to {end}</strong> of{" "}
        <strong className="text-slate-800">{total}</strong>
      </p>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !(hasPrevPage ?? page > 1)}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          aria-label="Previous page"
          className="min-h-[40px] min-w-[40px] px-3 rounded-xl text-xs font-bold border-slate-200 gap-1 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </Button>

        <span
          aria-current="page"
          className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold tabular-nums min-h-[36px] inline-flex items-center"
        >
          {page} / {totalPages}
        </span>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !(hasNextPage ?? page < totalPages)}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          aria-label="Next page"
          className="min-h-[40px] min-w-[40px] px-3 rounded-xl text-xs font-bold border-slate-200 gap-1 cursor-pointer"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

export default Pagination;
