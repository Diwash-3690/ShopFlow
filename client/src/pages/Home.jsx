import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Store,
  ShieldCheck,
  ArrowRight,
  QrCode,
  MapPin,
  LayoutDashboard,
  CheckCircle2,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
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
    <div className="min-h-dvh bg-[var(--background)] flex flex-col justify-between font-sans text-slate-800 antialiased selection:bg-orange-600 selection:text-white overflow-x-clip">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Header Navigation */}
      <header className="bg-[var(--card)]/95 backdrop-blur-md border-b border-[var(--border)] px-4 sm:px-6 py-3.5 sticky top-0 z-30 shadow-xs">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center space-x-3">
            {authenticatedRole ? (
              <ShopFlowRoleLogo role={authenticatedRole} />
            ) : (
              <Link to="/" className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-600 text-white flex items-center justify-center font-black text-base shadow-xs">
                  S
                </div>
                <div className="flex flex-col">
                  <span className="text-lg font-bold text-slate-900 tracking-tight leading-tight">
                    ShopFlow
                  </span>
                  <span className="text-xs text-slate-500">Local store pickup</span>
                </div>
              </Link>
            )}
          </div>

          <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
            {authenticatedRole ? (
              <Link to={dashboardPath}>
                <Button size="sm" className="font-semibold bg-[var(--brand-navy)] hover:bg-slate-800 text-white text-xs sm:text-sm h-10 px-4 rounded-xl shadow-xs gap-1.5">
                  <LayoutDashboard className="w-4 h-4 text-orange-400" aria-hidden="true" />
                  <span>Go to dashboard</span>
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/customer/login">
                  <Button variant="ghost" size="sm" className="font-semibold text-xs sm:text-sm text-slate-700 hover:bg-slate-100 rounded-xl h-10 px-3.5">
                    Sign in
                  </Button>
                </Link>
                <Link to="/vendor/login">
                  <Button size="sm" className="font-semibold bg-[var(--brand-navy)] hover:bg-slate-800 text-white text-xs sm:text-sm h-10 px-4 rounded-xl shadow-xs">
                    Vendor portal
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-16 flex-1 flex flex-col justify-center items-center text-center space-y-10 outline-none">
        {/* Hero Title & Subtitle */}
        <div className="space-y-4 max-w-2xl">
          <h1 className="fluid-h1 font-bold text-slate-900 tracking-tight">
            Shop from nearby stores and pick up at the counter.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl mx-auto">
            Find registered shops within 2 km, pay the shop directly by UPI or cash, and collect your order with your pickup ID.
          </p>
        </div>

        {/* Primary Call to Actions */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          <Button
            size="lg"
            onClick={() => navigate("/shops")}
            className="w-full sm:w-auto bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm h-11 px-6 rounded-xl shadow-xs gap-2"
          >
            <MapPin className="w-4 h-4" aria-hidden="true" />
            <span>Find nearby shops</span>
          </Button>

          <Button
            size="lg"
            variant="outline"
            onClick={() => navigate("/vendor/login")}
            className="w-full sm:w-auto border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold text-sm h-11 px-6 rounded-xl"
          >
            <Store className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>Open vendor portal</span>
          </Button>
        </div>

        {/* Three-step overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full text-left pt-2">
          <div className="bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <MapPin className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-bold text-slate-900 text-base">1. Search within 2 km</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Look up local shops by name, shop number, or your current location.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-medium text-teal-800">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Local pickup only</span>
            </div>
          </div>

          <div className="bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-700 flex items-center justify-center">
                <QrCode className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-bold text-slate-900 text-base">2. Pay the shop directly</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pay with cash or the vendor's UPI link or QR code. No payment gateway fee is taken out.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-medium text-orange-800">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cash or direct UPI</span>
            </div>
          </div>

          <div className="bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="font-bold text-slate-900 text-base">3. Collect with your pickup ID</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Once the shop owner verifies your payment, your order gets a pickup ID to show at the counter.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-medium text-blue-800">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Vendor-confirmed pickup</span>
            </div>
          </div>
        </div>

        {/* Portal Access Sections */}
        <div className="grid md:grid-cols-2 gap-5 w-full text-left pt-2">
          <Card className="rounded-2xl border-[var(--border)] bg-[var(--card)] p-6 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-800">Customers</span>
                <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium px-2.5 py-0.5 rounded-full">
                  Shopper account
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Order from nearby shops</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Browse categories and stock, place an order with one shop at a time, and track pickup status.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <Button
                onClick={() => navigate("/customer/login")}
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm h-11 rounded-xl shadow-xs gap-1.5"
              >
                <span>Customer sign in</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>

          <Card className="rounded-2xl border-[var(--border)] bg-[var(--card)] p-6 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-orange-800">Shop owners</span>
                <span className="text-xs bg-orange-50 text-orange-800 border border-orange-200 font-medium px-2.5 py-0.5 rounded-full">
                  Vendor account
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Run your shop and counter</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Manage products, categories, and stock. Review UPI payments, handle walk-in sales, and track bills.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <Button
                onClick={() => navigate("/vendor/login")}
                className="w-full bg-[var(--brand-navy)] hover:bg-slate-800 text-white font-semibold text-sm h-11 rounded-xl shadow-xs gap-1.5"
              >
                <span>Vendor sign in</span>
                <ArrowRight className="w-4 h-4 text-orange-400" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] py-5 px-6 bg-[var(--card)] text-xs text-slate-600">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>© {new Date().getFullYear()} ShopFlow</span>
          <Link
            to="/admin/login"
            className="text-slate-500 hover:text-slate-800 font-medium transition-colors"
          >
            Platform admin
          </Link>
        </div>
      </footer>
    </div>
  );
}

export default Home;
