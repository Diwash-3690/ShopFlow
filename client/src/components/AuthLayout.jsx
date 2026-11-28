import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ShieldCheck, Store, MapPin } from "lucide-react";
import { Badge } from "./ui/badge";

function AuthLayout({ title, subtitle, children, accent = "blue", brandBadge = "ShopFlow" }) {
  const isEmerald = accent === "emerald";

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#f8fafc] font-sans text-slate-800">
      {/* Left Brand Panel (Realistic, Clean SaaS Style) */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-[#0f172a] text-white border-r border-slate-800">
        {/* Top Logo */}
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 text-white group">
            <div className="w-10 h-10 rounded-xl bg-orange-500 text-white flex items-center justify-center font-black text-lg shadow-sm">
              S
            </div>
            <div className="flex flex-col">
              <span className="font-black text-lg tracking-tight">ShopFlow</span>
              <span className="text-[10px] text-slate-400 font-medium">Hyperlocal Commerce</span>
            </div>
          </Link>

          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 font-mono">
            {isEmerald ? "Shopper Portal" : "Merchant Portal"}
          </span>
        </div>

        {/* Center Content */}
        <div className="space-y-6 max-w-md my-auto">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
              {isEmerald ? "Neighborhood Shopping" : "Store Management"}
            </span>
            <h2 className="text-3xl xl:text-4xl font-black tracking-tight text-white mt-2 leading-tight">
              {isEmerald
                ? "Order ahead from nearby stores with zero markup."
                : "Digitize your shop counter with zero commissions."}
            </h2>
            <p className="text-slate-400 text-sm mt-3 leading-relaxed">
              {isEmerald
                ? "Browse verified local shops within 2 km, pay directly to the merchant's UPI, and collect with a private pickup pass."
                : "Manage live stock, record walk-in counter sales, and receive instant direct customer UPI payments into your account."}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2.5 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Strict 2 km radius for guaranteed counter collection</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Direct merchant UPI transfer (0% gateway deductions)</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Verified Pickup ID codes prevent queues and counter confusion</span>
            </div>
          </div>
        </div>

        {/* Bottom System Info */}
        <div className="pt-6 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>ShopFlow Retail Platform</span>
          <span className="font-mono">v2.0</span>
        </div>
      </div>

      {/* Right Form Container */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md">
          {/* Mobile Back & Brand */}
          <div className="flex items-center justify-between mb-6 lg:hidden">
            <Link
              to="/"
              className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back Home</span>
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-orange-500 text-white flex items-center justify-center font-black text-xs">
                S
              </div>
              <span className="font-black text-slate-900 text-sm">ShopFlow</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {title}
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {subtitle}
              </p>
            </div>

            {children}
          </div>

          {/* Bottom Admin Link */}
          <div className="mt-6 text-center">
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-700 transition font-medium"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Platform Administration</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;
