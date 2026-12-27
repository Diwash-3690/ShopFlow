import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";

function AuthLayout({ title, subtitle, children, accent = "blue" }) {
  const isEmerald = accent === "emerald";

  return (
    <div className="min-h-dvh grid lg:grid-cols-2 bg-[var(--background)] font-sans text-slate-800">
      {/* Left Brand Panel */}
      <aside className="hidden lg:flex flex-col justify-between p-12 bg-[var(--brand-navy)] text-slate-100 border-r border-slate-800">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 text-white">
            <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center font-black text-lg shadow-sm">
              S
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg tracking-tight">ShopFlow</span>
              <span className="text-xs text-slate-400">Local store pickup</span>
            </div>
          </Link>

          <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 border border-slate-700">
            {isEmerald ? "Customer" : "Vendor"}
          </span>
        </div>

        <div className="space-y-6 max-w-md my-auto">
          <div>
            <p className="text-sm font-medium text-orange-400">
              {isEmerald ? "Nearby shopping" : "Shop counter and orders"}
            </p>
            <h2 className="text-3xl xl:text-4xl font-bold tracking-tight text-white mt-2 leading-tight">
              {isEmerald
                ? "Order from shops within 2 km and pick up at the counter."
                : "Take online pickup orders and bill walk-ins in one place."}
            </h2>
            <p className="text-slate-300 text-sm mt-3 leading-relaxed">
              {isEmerald
                ? "Browse local shops, pay the owner directly by UPI or cash, and collect your order once the shop confirms payment."
                : "Update prices and stock, record counter sales, and verify customer UPI payments before releasing a pickup ID."}
            </p>
          </div>

          <ul className="space-y-3 pt-2">
            <li className="flex items-center gap-2.5 text-sm text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Shows registered shops within 2 km</span>
            </li>
            <li className="flex items-center gap-2.5 text-sm text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Direct UPI or cash payment with no gateway fee</span>
            </li>
            <li className="flex items-center gap-2.5 text-sm text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Pickup ID issued after the vendor confirms payment</span>
            </li>
          </ul>
        </div>

        <div className="pt-6 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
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
              className="text-sm font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1.5 min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back home</span>
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-orange-600 text-white flex items-center justify-center font-black text-xs">
                S
              </div>
              <span className="font-bold text-slate-900 text-sm">ShopFlow</span>
            </div>
          </div>

          <div className="bg-[var(--card)] rounded-2xl shadow-xs border border-[var(--border)] p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                {title}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {subtitle}
              </p>
            </div>

            {children}
          </div>

          <div className="mt-6 text-center">
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 transition-colors font-medium min-h-[36px]"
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
