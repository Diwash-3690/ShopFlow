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
  Package,
  Calculator,
  Clock,
  ShoppingBag,
} from "lucide-react";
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
    <div className="min-h-dvh bg-[var(--background)] flex flex-col font-sans text-[var(--foreground)] antialiased selection:bg-[var(--commerce-green)] selection:text-white overflow-x-clip">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Sticky Obsidian Commerce Header */}
      <header className="sticky top-0 z-40 bg-[var(--ink-canvas)]/92 backdrop-blur-md border-b border-[var(--ink-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            {authenticatedRole ? (
              <ShopFlowRoleLogo role={authenticatedRole} variant="dark" />
            ) : (
              <Link to="/" className="flex items-center gap-2.5 text-[var(--ink-text)]">
                <div className="w-8 h-8 rounded-lg bg-[var(--commerce-green)] text-white flex items-center justify-center font-display font-extrabold text-base">
                  S
                </div>
                <span className="font-display font-bold text-lg tracking-tight">
                  ShopFlow
                </span>
              </Link>
            )}

            <nav aria-label="Sections" className="hidden md:flex items-center gap-6 text-sm text-[var(--ink-muted)]">
              <a href="#how-it-works" className="hover:text-[var(--ink-text)] transition-colors">
                How it works
              </a>
              <Link to="/shops" className="hover:text-[var(--ink-text)] transition-colors">
                Browse shops
              </Link>
              <a href="#for-vendors" className="hover:text-[var(--ink-text)] transition-colors">
                For vendors
              </a>
            </nav>
          </div>

          <nav aria-label="Account" className="flex items-center gap-2 sm:gap-3">
            {authenticatedRole ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--ink-text)] text-[var(--ink-canvas)] hover:bg-white font-semibold text-xs sm:text-sm h-10 px-5 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/customer/login"
                  className="inline-flex items-center justify-center rounded-full text-[var(--ink-text)] hover:bg-[var(--ink-elevated)] font-medium text-xs sm:text-sm h-10 px-4 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/vendor/register"
                  className="inline-flex items-center justify-center rounded-full bg-[var(--ink-text)] text-[var(--ink-canvas)] hover:bg-white font-semibold text-xs sm:text-sm h-10 px-5 transition-colors whitespace-nowrap"
                >
                  Open a shop
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {/* Band 1: Full-Bleed Obsidian Hero */}
        <section className="commerce-hero-surface border-b border-[var(--ink-border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-6 text-left">
              <h1 className="fluid-h1 font-bold text-[var(--ink-text)]">
                Your neighborhood shops, ready for counter pickup.
              </h1>
              <p className="text-base sm:text-lg text-[var(--ink-muted)] leading-relaxed max-w-xl">
                Find registered stores within 2 km, pay the owner straight by UPI or cash, and collect with a pickup ID once payment is confirmed.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/shops")}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--ink-text)] text-[var(--ink-canvas)] hover:bg-white font-semibold text-sm h-12 px-7 transition-colors cursor-pointer"
                >
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  <span>Find nearby shops</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/vendor/login")}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--ink-border)] bg-[var(--ink-surface)] text-[var(--ink-text)] hover:border-[var(--commerce-glow)] font-semibold text-sm h-12 px-7 transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4" aria-hidden="true" />
                  <span>Vendor portal</span>
                </button>
              </div>
            </div>

            {/* Interactive-feel Product Architecture Preview (zero fabricated stats) */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-[var(--ink-border)] bg-[var(--ink-surface)] p-5 sm:p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] pb-3 border-b border-[var(--ink-border)]">
                  <span className="font-medium text-[var(--ink-text)]">Order flow preview</span>
                  <span>2 km radius pickup</span>
                </div>

                {/* Step A: Discovery card */}
                <div className="rounded-2xl border border-[var(--ink-border)] bg-[var(--ink-elevated)] p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[var(--commerce-green-deep)] text-[var(--commerce-glow)] flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--ink-text)] truncate">Local storefront</p>
                      <p className="text-xs text-[var(--ink-muted)] truncate">Search by name, shop number, or GPS</p>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[var(--commerce-glow)] whitespace-nowrap">Step 1</span>
                </div>

                {/* Step B: Manual UPI verification */}
                <div className="rounded-2xl border border-[var(--ink-border)] bg-[var(--ink-elevated)] p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[var(--ink-surface)] border border-[var(--ink-border)] text-[var(--ink-text)] flex items-center justify-center shrink-0">
                      <QrCode className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--ink-text)] truncate">Cash or direct UPI check</p>
                      <p className="text-xs text-[var(--ink-muted)] truncate">Vendor verifies credit before confirming</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Step 2</span>
                  </span>
                </div>

                {/* Step C: Pickup ID issued */}
                <div className="pickup-card-cyber rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[var(--commerce-glow)]">Pickup ID released after confirmation</p>
                    <p className="font-mono text-lg sm:text-xl font-bold text-white num-tabular">
                      Sample ID
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-full bg-[var(--commerce-green)] text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Band 2: Clean Stone Canvas — How it works */}
        <section id="how-it-works" className="bg-[var(--background)] border-b border-[var(--border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
            <div className="max-w-2xl space-y-3">
              <h2 className="fluid-h2 font-bold text-[var(--foreground)]">
                Built for how local shops actually sell.
              </h2>
              <p className="text-base text-[var(--muted-foreground)] leading-relaxed">
                No middleman holding your money and no courier wait times. Browse what is on the shelf, pay the shop directly, and pick it up yourself.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <article className="bento-card p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--commerce-green-soft)] text-[var(--commerce-green-deep)] flex items-center justify-center">
                    <MapPin className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[var(--foreground)]">
                    Search within 2 km
                  </h3>
                  <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                    Look up registered shops by name, shop number, or your current location so pickup stays close to home.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[var(--commerce-green-deep)]">Step 01</span>
              </article>

              <article className="bento-card p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--commerce-green-soft)] text-[var(--commerce-green-deep)] flex items-center justify-center">
                    <QrCode className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[var(--foreground)]">
                    Pay direct UPI or cash
                  </h3>
                  <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                    Payments go directly to the shop owner's UPI ID or QR code. No payment gateway commission is taken out.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[var(--commerce-green-deep)]">Step 02</span>
              </article>

              <article className="bento-card p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--commerce-green-soft)] text-[var(--commerce-green-deep)] flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[var(--foreground)]">
                    Collect with a pickup ID
                  </h3>
                  <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                    The shop owner confirms payment manually, then issues your pickup ID so the right bag goes to the right buyer.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[var(--commerce-green-deep)]">Step 03</span>
              </article>
            </div>
          </div>
        </section>

        {/* Band 3: Editorial Split — Customers & Vendors */}
        <section id="for-vendors" className="bg-[var(--card)] border-b border-[var(--border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-2 gap-6">
            {/* Customer Editorial Tile */}
            <div className="rounded-3xl bg-[var(--background)] border border-[var(--border)] p-8 sm:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[var(--commerce-green)] text-white flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--foreground)] tracking-tight">
                  Order ahead from trusted local shops.
                </h2>
                <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                  Check prices and available stock before walking over, pay one shop at a time, and keep every bill and pickup ID in your order history.
                </p>
                <ul className="space-y-2.5 pt-2 text-sm text-[var(--foreground)]">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[var(--commerce-green)] shrink-0" aria-hidden="true" />
                    <span>Browse categories, live stock, and prices</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[var(--commerce-green)] shrink-0" aria-hidden="true" />
                    <span>Simple single-shop cart and checkout</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[var(--commerce-green)] shrink-0" aria-hidden="true" />
                    <span>Track payment check and counter pickup status</span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/customer/login"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--commerce-green)] hover:bg-[var(--commerce-green-hover)] text-white font-semibold text-sm h-11 px-6 transition-colors"
                >
                  <span>Customer sign in</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/customer/register"
                  className="inline-flex items-center justify-center rounded-full border border-[var(--border-strong)] text-[var(--foreground)] hover:bg-[var(--secondary)] font-medium text-sm h-11 px-6 transition-colors"
                >
                  Create account
                </Link>
              </div>
            </div>

            {/* Vendor Dark Editorial Tile */}
            <div className="rounded-3xl bg-[var(--ink-canvas)] border border-[var(--ink-border)] p-8 sm:p-10 flex flex-col justify-between gap-8 text-[var(--ink-text)]">
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[var(--ink-elevated)] border border-[var(--ink-border)] text-[var(--commerce-glow)] flex items-center justify-center">
                  <Store className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Run your catalog, orders, and counter POS.
                </h2>
                <p className="text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed">
                  Manage products, categories, and stock in one dashboard. Check incoming UPI payments yourself and bill walk-in buyers cleanly.
                </p>
                <ul className="space-y-2.5 pt-2 text-sm text-slate-200">
                  <li className="flex items-center gap-2.5">
                    <Package className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
                    <span>Categories, product pricing, and quick stock updates</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
                    <span>Manual UPI verification before releasing pickup IDs</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Calculator className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
                    <span>Walk-in POS counter tickets and printable bills</span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/vendor/login"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--ink-text)] text-[var(--ink-canvas)] hover:bg-white font-semibold text-sm h-11 px-6 transition-colors"
                >
                  <span>Vendor sign in</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/vendor/register"
                  className="inline-flex items-center justify-center rounded-full border border-[var(--ink-border)] text-[var(--ink-text)] hover:border-[var(--commerce-glow)] font-medium text-sm h-11 px-6 transition-colors"
                >
                  Register shop
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Band 4: Deep Forest Closing Callout */}
        <section className="commerce-band-forest">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center space-y-6">
            <h2 className="fluid-h2 font-bold text-white">
              Direct payment. Honest pickup. Zero gateway fees.
            </h2>
            <p className="text-base text-emerald-100/90 max-w-xl mx-auto leading-relaxed">
              Every order settles directly between customer and shop owner via cash or personal UPI. Nothing is marked paid until the vendor confirms it.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                to="/shops"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-white text-[var(--commerce-green-deep)] hover:bg-emerald-50 font-semibold text-sm h-12 px-7 transition-colors"
              >
                <span>Browse nearby shops</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/vendor/register"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-emerald-200/40 text-white hover:bg-white/10 font-semibold text-sm h-12 px-7 transition-colors"
              >
                Start selling as a vendor
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Editorial Multi-Column Obsidian Footer */}
      <footer className="bg-[var(--ink-canvas)] text-[var(--ink-muted)] border-t border-[var(--ink-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <div className="flex items-center gap-2.5 text-[var(--ink-text)]">
              <div className="w-7 h-7 rounded-lg bg-[var(--commerce-green)] text-white flex items-center justify-center font-display font-extrabold text-sm">
                S
              </div>
              <span className="font-display font-bold text-base">ShopFlow</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Local storefront ordering, counter pickup IDs, and walk-in POS billing.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[var(--ink-text)]">Customers</p>
            <ul className="space-y-2 text-xs">
              <li><Link to="/shops" className="hover:text-white transition-colors">Find nearby shops</Link></li>
              <li><Link to="/customer/login" className="hover:text-white transition-colors">Customer sign in</Link></li>
              <li><Link to="/customer/register" className="hover:text-white transition-colors">Create account</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[var(--ink-text)]">Vendors</p>
            <ul className="space-y-2 text-xs">
              <li><Link to="/vendor/login" className="hover:text-white transition-colors">Vendor sign in</Link></li>
              <li><Link to="/vendor/register" className="hover:text-white transition-colors">Register account</Link></li>
              <li><Link to="/vendor/dashboard" className="hover:text-white transition-colors">Dashboard</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[var(--ink-text)]">Platform</p>
            <ul className="space-y-2 text-xs">
              <li><Link to="/admin/login" className="hover:text-white transition-colors">Platform admin</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[var(--ink-border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <span>© 2026 ShopFlow</span>
            <span>Direct UPI and cash pickup</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Home;
