import React from "react";

function Button({
  children,
  type = "button",
  onClick,
  loading = false,
  variant = "blue",
}) {
  const isEmerald = variant === "emerald";

  const styleClass = loading
    ? "opacity-70 cursor-not-allowed pointer-events-none"
    : "";

  const pillClass = isEmerald ? "commerce-pill-green" : "commerce-pill-dark";

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading}
      aria-busy={loading || undefined}
      className={`w-full min-h-[44px] px-5 text-sm ${pillClass} ${styleClass}`}
    >
      {loading ? (
        <>
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />
          <span>Please wait…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export default Button;
