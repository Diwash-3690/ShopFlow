import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";

function AuthLayout({ title, subtitle, children, accent = "blue" }) {
  const isEmerald = accent === "emerald";

  return (
    <div className="min-h-dvh grid lg:grid-cols-2 bg-[var(--background)] font-sans text-[var(--foreground)]">
      {/* Left Obsidian Editorial Panel */}
      <aside className="hidden lg:flex flex-col justify-between p-12 commerce-hero-surface border-r border-[var(--ink-border)]">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-[var(--ink-text)]">
            <div className="w-9 h-9 rounded-lg bg-[var(--commerce-green)] text-white flex items-center justify-center font-display font-extrabold text-base">
              S
            </div>
            <span className="font-display font-bold text-lg tracking-tight">ShopFlow</span>
          </Link>

          <span className="text-xs font-medium px-3 py-1 rounded-full bg-[var(--ink-elevated)] text-[var(--ink-text)] border border-[var(--ink-border)]">
            {isEmerald ? "Customer" : "Vendor"}
          </span>
        </div>

        <div className="space-y-6 max-w-md my-auto">
          <div className="space-y-3">
            <p className="text-sm font-medium text-[var(--commerce-glow)]">
              {isEmerald ? "Nearby shopping" : "Store and counter POS"}
            </p>
            <h2 className="font-display text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight">
              {isEmerald
                ? "Order from shops within 2 km and pick up at the counter."
                : "Take pickup orders and bill walk-ins in one place."}
            </h2>
            <p className="text-[var(--ink-muted)] text-sm sm:text-base leading-relaxed">
              {isEmerald
                ? "Browse local shops, pay the owner directly by UPI or cash, and collect once payment is confirmed."
                : "Update prices and stock, record counter sales, and verify customer UPI payments before issuing a pickup ID."}
            </p>
          </div>

          <ul className="space-y-3 pt-2">
            <li className="flex items-center gap-2.5 text-sm text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
              <span>Shows registered shops within 2 km</span>
            </li>
            <li className="flex items-center gap-2.5 text-sm text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
              <span>Direct UPI or cash payment with no gateway fee</span>
            </li>
            <li className="flex items-center gap-2.5 text-sm text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
              <span>Pickup ID issued after the vendor confirms payment</span>
            </li>
          </ul>
        </div>

        <div className="pt-6 border-t border-[var(--ink-border)] flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>ShopFlow</span>
          <span>Local retail</span>
        </div>
      </aside>

      {/* Right Form Container */}
      <main className="flex flex-col justify-center items-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-between mb-6 lg:hidden">
            <Link
              to="/"
              className="text-sm font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center gap-1.5 min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back home</span>
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[var(--commerce-green)] text-white flex items-center justify-center font-display font-extrabold text-xs">
                S
              </div>
              <span className="font-display font-bold text-[var(--foreground)] text-sm">ShopFlow</span>
            </div>
          </div>

          <div className="bg-[var(--card)] rounded-2xl shadow-xs border border-[var(--border)] p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--foreground)] tracking-tight">
                {title}
              </h1>
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                {subtitle}
              </p>
            </div>

            {children}
          </div>

          <div className="mt-6 text-center">
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors font-medium min-h-[36px]"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Platform admin</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
