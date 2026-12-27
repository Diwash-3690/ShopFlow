import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShoppingBag,
  Store,
  ShieldCheck,
  ArrowRight,
  QrCode,
  MapPin,
  Receipt,
  LayoutDashboard,
  CheckCircle2,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import ShopFlowRoleLogo from "../components/ShopFlowRoleLogo";

function Home() {
  const navigate = useNavigate();
  const [authenticatedRole, setAuthenticatedRole] = useState(null);

  useEffect(() => {
    const adminToken = localStorage.getItem("adminToken");
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    if (adminToken) {
      setAuthenticatedRole("ADMIN");
      navigate("/admin/dashboard", { replace: true });
    } else if (token && role === "VENDOR") {
      setAuthenticatedRole("VENDOR");
      navigate("/vendor/dashboard", { replace: true });
    } else if (token && role === "CUSTOMER") {
      setAuthenticatedRole("CUSTOMER");
      navigate("/customer/dashboard", { replace: true });
    }
  }, [navigate]);

  const dashboardPath =
    authenticatedRole === "ADMIN"
      ? "/admin/dashboard"
      : authenticatedRole === "VENDOR"
      ? "/vendor/dashboard"
      : "/customer/dashboard";

  return (
    <div className="min-h-dvh bg-[#f8fafc] flex flex-col justify-between font-sans text-slate-800 antialiased selection:bg-orange-500 selection:text-white overflow-x-clip">
      {/* Header Navigation */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-4 flex items-center justify-between gap-2 sticky top-0 z-30 shadow-2xs">
        <div className="flex items-center space-x-3">
          {authenticatedRole ? (
            <ShopFlowRoleLogo role={authenticatedRole} />
          ) : (
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center font-black text-base shadow-xs">
                S
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-black text-slate-900 tracking-tight leading-tight">
                  ShopFlow
                </span>
                <span className="text-[10px] text-slate-400 font-medium">Hyperlocal Commerce</span>
              </div>
            </Link>
          )}
        </div>

        <div className="flex items-center space-x-3">
          {authenticatedRole ? (
            <Link to={dashboardPath}>
              <Button size="sm" className="font-bold bg-[#0f172a] hover:bg-slate-800 text-white text-xs h-9 px-4 rounded-xl shadow-xs gap-1.5 cursor-pointer">
                <LayoutDashboard className="w-3.5 h-3.5 text-orange-400" /> Go to Dashboard
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/customer/login">
                <Button variant="ghost" size="sm" className="font-bold text-xs text-slate-700 hover:bg-slate-100 rounded-xl h-9 px-3.5 cursor-pointer">
                  Customer Sign In
                </Button>
              </Link>
              <Link to="/vendor/login">
                <Button size="sm" className="font-bold bg-[#0f172a] hover:bg-slate-800 text-white text-xs h-9 px-4 rounded-xl shadow-xs cursor-pointer active:scale-95 transition">
                  Merchant Portal
                </Button>
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Main Hero Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 flex-1 flex flex-col justify-center items-center text-center space-y-10">
        {/* Proximity Pill */}
        <div className="inline-flex items-center gap-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold px-4 py-1.5 rounded-full shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Hyperlocal 2 km Radius Discovery & Zero Gateway Fees</span>
        </div>

        {/* Hero Title & Subtitle */}
        <div className="space-y-4 max-w-2xl">
          <h1 className="fluid-h1 font-black text-slate-900 tracking-tight">
            Connect with your neighborhood retail stores.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl mx-auto">
            Order ahead from local physical shops within 2 km, pay directly to the merchant's personal UPI with zero deductions, and pick up ready items at the counter.
          </p>
        </div>

        {/* Primary Call to Actions (Single clean option per intent) */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          <Button
            size="lg"
            onClick={() => navigate("/shops")}
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm h-11 px-6 rounded-xl shadow-xs gap-2 cursor-pointer active:scale-95 transition"
          >
            <MapPin className="w-4 h-4" />
            <span>Discover Nearby Stores</span>
          </Button>

          <Button
            size="lg"
            variant="outline"
            onClick={() => navigate("/vendor/login")}
            className="w-full sm:w-auto border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs sm:text-sm h-11 px-6 rounded-xl cursor-pointer"
          >
            <Store className="w-4 h-4 text-slate-500" />
            <span>Shop Owner Portal</span>
          </Button>
        </div>

        {/* Realistic 3-Step Feature Cards (Zero fake numbers) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full text-left pt-4">
          {/* Pillar 1 */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
                <MapPin className="w-5 h-5" />
              </div>
              <h3 className="font-black text-slate-900 text-base">1. Real 2 km Boundary</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Customers are matched strictly with stores within 2 km based on live GPS coordinates, guaranteeing quick in-person pickup.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-teal-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Hyperlocal Boundary</span>
            </div>
          </div>

          {/* Pillar 2 */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
                <QrCode className="w-5 h-5" />
              </div>
              <h3 className="font-black text-slate-900 text-base">2. Direct Merchant UPI</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Payments transfer directly into the shop owner's personal or merchant UPI ID. Zero gateway commissions or platform deductions.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-orange-600">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>0% Platform Commission</span>
            </div>
          </div>

          {/* Pillar 3 */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-black text-slate-900 text-base">3. Counter Pickup Pass</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                A verified Pickup ID is unlocked once the merchant confirms payment, ensuring error-free handovers at the store counter.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-blue-600">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Cryptographic Pickup ID</span>
            </div>
          </div>
        </div>

        {/* Portal Access Sections (Single clear option per user type) */}
        <div className="grid md:grid-cols-2 gap-5 w-full text-left pt-2">
          {/* Customer Portal Entry */}
          <Card className="rounded-2xl border-slate-200/90 bg-white p-6 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Shopper Account</span>
                <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold px-2 py-0.5 rounded-full">
                  Customer
                </span>
              </div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">Order from Nearby Stores</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Discover neighborhood stores, order ahead, pay directly via UPI, and pick up your items at the counter.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <Button
                onClick={() => navigate("/customer/login")}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 rounded-xl shadow-xs gap-1.5 cursor-pointer active:scale-95 transition"
              >
                <span>Sign In as Customer</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </Card>

          {/* Vendor Portal Entry */}
          <Card className="rounded-2xl border-slate-200/90 bg-white p-6 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-orange-600 uppercase tracking-wider">Merchant Account</span>
                <span className="text-[10px] bg-orange-50 text-orange-800 border border-orange-200 font-bold px-2 py-0.5 rounded-full">
                  Store Owner
                </span>
              </div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">Manage Your Shop & POS</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Maintain product catalog, manage stock, run walk-in counter sales with digital bills, and receive customer payments.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <Button
                onClick={() => navigate("/vendor/login")}
                className="w-full bg-[#0f172a] hover:bg-slate-800 text-white font-bold text-xs h-10 rounded-xl shadow-xs gap-1.5 cursor-pointer active:scale-95 transition"
              >
                <span>Sign In as Shop Owner</span>
                <ArrowRight className="w-4 h-4 text-orange-400" />
              </Button>
            </div>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 py-5 px-6 bg-white text-xs text-slate-500">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>© {new Date().getFullYear()} ShopFlow. Hyperlocal retail commerce platform.</span>
          <Link
            to="/admin/login"
            className="text-slate-400 hover:text-slate-700 font-medium transition"
          >
            Platform Administration
          </Link>
        </div>
      </footer>
    </div>
  );
}

export default Home;
