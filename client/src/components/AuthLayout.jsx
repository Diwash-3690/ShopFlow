import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import customerPickupLg from "../assets/customer-pickup.webp";
import customerPickupSm from "../assets/customer-pickup-560w.webp";
import vendorCounterLg from "../assets/vendor-counter.webp";
import vendorCounterSm from "../assets/vendor-counter-560w.webp";

function AuthLayout({ title, subtitle, children, accent = "blue" }) {
  const isEmerald = accent === "emerald";
  const panelImageLg = isEmerald ? customerPickupLg : vendorCounterLg;
  const panelImageSm = isEmerald ? customerPickupSm : vendorCounterSm;
  const panelAlt = isEmerald
    ? "Shopkeeper handing a packed brown paper bag across a wooden counter to a customer"
    : "Modern neighborhood shop counter with a black tablet POS stand and neatly folded paper bags";

  return (
    <div className="min-h-dvh grid lg:grid-cols-2 bg-[var(--background)] font-sans text-[var(--foreground)]">
      {/* Left Obsidian Editorial Panel */}
      <aside className="hidden lg:flex flex-col justify-between p-10 xl:p-12 commerce-hero-surface border-r border-[var(--ink-border)]">
        <div className="flex items-center justify-between">
          <Link to="/" className="group flex items-center gap-2.5 text-[var(--ink-text)] transition-opacity hover:opacity-90">
            <div className="w-9 h-9 rounded-lg bg-[var(--commerce-green)] text-white flex items-center justify-center font-display font-extrabold text-base transition-transform duration-200 group-hover:scale-105">
              S
            </div>
            <span className="font-display font-bold text-lg tracking-tight">ShopFlow</span>
          </Link>

          <span className="text-xs font-medium px-3 py-1 rounded-full bg-[var(--ink-elevated)] text-[var(--ink-text)] border border-[var(--ink-border)]">
            {isEmerald ? "Customer" : "Vendor"}
          </span>
        </div>

        <div className="space-y-6 max-w-lg my-auto py-8">
          <figure className="editorial-frame border border-[var(--ink-border)] bg-[var(--ink-surface)] shadow-2xl hero-media-in">
            <img
              src={panelImageLg}
              srcSet={`${panelImageSm} 560w, ${panelImageLg} 960w`}
              sizes="(max-width: 1024px) 0px, 42vw"
              alt={panelAlt}
              width={960}
              height={720}
              loading="eager"
              decoding="async"
              className="w-full h-auto aspect-[4/3] object-cover block"
            />
          </figure>

          <div className="space-y-2.5 hero-fade-up">
            <p className="text-sm font-medium text-[var(--commerce-glow)]">
              {isEmerald ? "Nearby shopping" : "Store and counter POS"}
            </p>
            <h2 className="font-display text-2xl xl:text-3xl font-bold tracking-tight text-white leading-tight">
              {isEmerald
                ? "Order from shops within 2 km and pick up at the counter."
                : "Take pickup orders and bill walk-ins in one place."}
            </h2>
            <p className="text-[var(--ink-muted)] text-sm leading-relaxed">
              {isEmerald
                ? "Browse local shops, pay the owner directly by UPI or cash, and collect once payment is confirmed."
                : "Update prices and stock, record counter sales, and verify customer UPI payments before issuing a pickup ID."}
            </p>
          </div>

          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-200 hero-fade-up-delay">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
              <span>2 km local range</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
              <span>Zero gateway fee</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
              <span>Confirmed pickup IDs</span>
            </li>
          </ul>
        </div>

        <div className="pt-5 border-t border-[var(--ink-border)] flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>ShopFlow</span>
          <span>Local retail</span>
        </div>
      </aside>

      {/* Right Form Container */}
      <main className="flex flex-col justify-center items-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md hero-fade-up">
          <div className="flex items-center justify-between mb-6 lg:hidden">
            <Link
              to="/"
              className="group text-sm font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center gap-1.5 min-h-[44px] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-0.5" aria-hidden="true" />
              <span>Back home</span>
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[var(--commerce-green)] text-white flex items-center justify-center font-display font-extrabold text-xs">
                S
              </div>
              <span className="font-display font-bold text-[var(--foreground)] text-sm">ShopFlow</span>
            </div>
          </div>

          <div className="bg-[var(--card)] rounded-3xl shadow-sm border border-[var(--border)] p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-[1.7rem] font-bold text-[var(--foreground)] tracking-tight">
                {title}
              </h1>
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                {subtitle}
              </p>
            </div>

            {children}
          </div>

          <div className="mt-6 flex items-center justify-between text-xs text-[var(--muted-foreground)] px-1">
            <Link
              to="/"
              className="hidden lg:inline-flex items-center gap-1.5 hover:text-[var(--foreground)] transition-colors font-medium min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back home</span>
            </Link>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 hover:text-[var(--foreground)] transition-colors font-medium min-h-[36px] mx-auto lg:mx-0"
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
