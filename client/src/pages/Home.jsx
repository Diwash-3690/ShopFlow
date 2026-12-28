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
} from "lucide-react";
import ShopFlowRoleLogo from "../components/ShopFlowRoleLogo";
import heroStorefrontLg from "../assets/hero-storefront.webp";
import heroStorefrontSm from "../assets/hero-storefront-560w.webp";
import customerPickupLg from "../assets/customer-pickup.webp";
import customerPickupSm from "../assets/customer-pickup-560w.webp";
import vendorCounterLg from "../assets/vendor-counter.webp";
import vendorCounterSm from "../assets/vendor-counter-560w.webp";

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

      {/* Sticky Obsidian Header (each route appears once across the entire page) */}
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
              <a href="#how-it-works" className="nav-link-underline hover:text-[var(--ink-text)] transition-colors">
                How it works
              </a>
              <a href="#for-shoppers" className="nav-link-underline hover:text-[var(--ink-text)] transition-colors">
                For shoppers
              </a>
              <a href="#for-vendors" className="nav-link-underline hover:text-[var(--ink-text)] transition-colors">
                For vendors
              </a>
            </nav>
          </div>

          <nav aria-label="Account" className="flex items-center gap-2 sm:gap-3">
            {authenticatedRole ? (
              <Link
                to={dashboardPath}
                className="commerce-pill-light group text-xs sm:text-sm h-10 px-5"
              >
                <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/customer/login"
                  className="commerce-pill-outline-dark text-xs sm:text-sm h-10 px-4"
                >
                  Customer sign in
                </Link>
                <Link
                  to="/vendor/register"
                  className="commerce-pill-light group text-xs sm:text-sm h-10 px-5"
                >
                  <span>Open a shop</span>
                  <ArrowRight className="w-3.5 h-3.5 commerce-arrow" aria-hidden="true" />
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {/* Band 1: Full-Bleed Obsidian Hero — Clear positioning + Editorial Storefront Photo */}
        <section className="commerce-hero-surface border-b border-[var(--ink-border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 text-left min-w-0">
              <h1 className="fluid-h1 font-bold text-[var(--ink-text)] hero-fade-up">
                Your neighborhood shops, ready for counter pickup.
              </h1>
              <p className="text-base sm:text-lg text-[var(--ink-muted)] leading-relaxed max-w-xl hero-fade-up-delay">
                Sign in to browse registered stores within 2 km, pay the owner straight by UPI or cash, and collect with a pickup ID once payment is confirmed.
              </p>

              <ul className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-slate-200 hero-fade-up-delay">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
                  <span>Registered local shops</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
                  <span>Zero gateway fees</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--commerce-glow)] shrink-0" aria-hidden="true" />
                  <span>Counter pickup IDs</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6 min-w-0 hero-media-in">
              <figure className="editorial-frame border border-[var(--ink-border)] bg-[var(--ink-surface)] shadow-2xl">
                <img
                  src={heroStorefrontLg}
                  srcSet={`${heroStorefrontSm} 560w, ${heroStorefrontLg} 960w`}
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  alt="Sunlit neighborhood grocery store interior with organized wooden shelves and paper pickup bags on the counter"
                  width={960}
                  height={720}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  className="w-full h-auto aspect-[4/3] object-cover block"
                />
              </figure>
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

        {/* Band 3: For Shoppers — Photo + Single Signup Action */}
        <section id="for-shoppers" className="bg-[var(--card)] border-b border-[var(--border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 min-w-0">
              <figure className="editorial-frame border border-[var(--border)] bg-[var(--background)] shadow-sm">
                <img
                  src={customerPickupLg}
                  srcSet={`${customerPickupSm} 560w, ${customerPickupLg} 960w`}
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  alt="Shopkeeper handing a packed brown paper bag across a wooden counter to a customer"
                  width={960}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto aspect-[4/3] object-cover block"
                />
              </figure>
            </div>

            <div className="lg:col-span-6 space-y-6 min-w-0">
              <h2 className="fluid-h2 font-bold text-[var(--foreground)]">
                Order ahead from trusted local shops.
              </h2>
              <p className="text-base text-[var(--muted-foreground)] leading-relaxed max-w-xl">
                Check prices and available stock before walking over, pay one shop at a time, and keep every bill and pickup ID in your order history.
              </p>
              <ul className="space-y-3 text-sm text-[var(--foreground)]">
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

              <div className="pt-2">
                <Link
                  to="/customer/register"
                  className="commerce-pill-green group text-sm h-11 px-6"
                >
                  <span>Create shopper account</span>
                  <ArrowRight className="w-4 h-4 commerce-arrow" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Band 4: For Vendors — Obsidian Photo Split + Single Sign-In Action */}
        <section id="for-vendors" className="bg-[var(--ink-canvas)] border-b border-[var(--ink-border)] text-[var(--ink-text)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-6 order-2 lg:order-1 min-w-0">
              <h2 className="fluid-h2 font-bold text-white">
                Run your catalog, orders, and counter POS.
              </h2>
              <p className="text-base text-[var(--ink-muted)] leading-relaxed max-w-xl">
                Manage products, categories, and stock in one dashboard. Check incoming UPI payments yourself and bill walk-in buyers cleanly.
              </p>
              <ul className="space-y-3 text-sm text-slate-200">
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

              <div className="pt-2">
                <Link
                  to="/vendor/login"
                  className="commerce-pill-light group text-sm h-11 px-6"
                >
                  <Store className="w-4 h-4" aria-hidden="true" />
                  <span>Vendor sign in</span>
                  <ArrowRight className="w-4 h-4 commerce-arrow" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 min-w-0">
              <figure className="editorial-frame border border-[var(--ink-border)] bg-[var(--ink-surface)] shadow-2xl">
                <img
                  src={vendorCounterLg}
                  srcSet={`${vendorCounterSm} 560w, ${vendorCounterLg} 960w`}
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  alt="Modern neighborhood shop counter with a black tablet POS stand and neatly folded paper bags"
                  width={960}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto aspect-[4/3] object-cover block"
                />
              </figure>
            </div>
          </div>
        </section>

        {/* Band 5: Quiet Forest Statement Band (no duplicate buttons) */}
        <section className="commerce-band-forest">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center space-y-8">
            <div className="space-y-3">
              <h2 className="fluid-h2 font-bold text-white">
                Direct payment. Honest pickup. Zero gateway fees.
              </h2>
              <p className="text-base text-emerald-100/90 max-w-xl mx-auto leading-relaxed">
                Every order settles directly between customer and shop owner via cash or personal UPI. Nothing is marked paid until the vendor confirms it.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto text-sm font-medium text-emerald-50">
              <div className="rounded-2xl border border-emerald-200/20 bg-white/5 px-5 py-4">
                2 km pickup range
              </div>
              <div className="rounded-2xl border border-emerald-200/20 bg-white/5 px-5 py-4">
                Cash or direct UPI
              </div>
              <div className="rounded-2xl border border-emerald-200/20 bg-white/5 px-5 py-4">
                Vendor-confirmed pickup IDs
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Obsidian Footer (single unique link to Platform admin) */}
      <footer className="bg-[var(--ink-canvas)] text-[var(--ink-muted)] border-t border-[var(--ink-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5 text-[var(--ink-text)]">
            <div className="w-6 h-6 rounded-md bg-[var(--commerce-green)] text-white flex items-center justify-center font-display font-extrabold text-xs">
              S
            </div>
            <span className="font-display font-bold text-sm">ShopFlow</span>
            <span className="text-[var(--ink-muted)]">© 2026</span>
          </div>

          <Link
            to="/admin/login"
            className="text-[var(--ink-muted)] hover:text-white transition-colors"
          >
            Platform admin
          </Link>
        </div>
      </footer>
    </div>
  );
}

export default Home;
