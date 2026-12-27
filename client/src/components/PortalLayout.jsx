import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Store,
  Package,
  PlusCircle,
  FolderTree,
  ShoppingBag,
  CreditCard,
  Calculator,
  User,
  Settings,
  Bell,
  Search,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LogOut,
  MapPin,
  Clock,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  Layers,
  ArrowRight,
  MonitorCheck,
  Lock,
} from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import ShopFlowRoleLogo from "./ShopFlowRoleLogo";

/**
 * Unified PortalLayout inspired by Retaillet & Pixel Commerce:
 * - Clean organized collapsible sidebar
 * - Top header with quick action buttons (+ Add New, POS), search, notifications, profile
 * - Supports VENDOR, CUSTOMER, and ADMIN portals
 */
export default function PortalLayout({
  children,
  role = "VENDOR", // "VENDOR" | "CUSTOMER" | "ADMIN"
  user = null,
  shop = null,
  activeItem = "dashboard",
  notifications = [],
  unreadCount = 0,
  onNotificationClick,
  onLogout,
  quickActionButtons = null,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const profileMenuRef = useRef(null);
  const notifMenuRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target)) {
        setShowNotifMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Keyboard shortcut ⌘K / Ctrl+K focus search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        const searchInput = document.getElementById("portal-search-input");
        if (searchInput) searchInput.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Navigation Items by Role
  const vendorNav = [
    {
      group: "Main",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/vendor/dashboard" },
        ...(shop?.shopId
          ? [{ id: "storefront", label: "View storefront", icon: Store, path: `/shops/${shop.shopId}`, external: true }]
          : [{ id: "register-shop", label: "Register shop", icon: Store, path: "/vendor/register-shop" }]),
      ],
    },
    {
      group: "Inventory",
      items: [
        { id: "products", label: "Products", icon: Package, path: "/vendor/products" },
        { id: "categories", label: "Categories", icon: FolderTree, path: "/vendor/categories" },
      ],
    },
    {
      group: "Orders",
      items: [
        { id: "orders", label: "Orders and pickups", icon: ShoppingBag, path: "/vendor/orders" },
      ],
    },
    {
      group: "Counter",
      items: [
        { id: "pos", label: "Walk-in POS", icon: Calculator, path: "/vendor/pos" },
      ],
    },
  ];

  const customerNav = [
    {
      group: "Main",
      items: [
        { id: "dashboard", label: "My orders", icon: LayoutDashboard, path: "/customer/dashboard" },
        { id: "discover", label: "Nearby shops (2 km)", icon: MapPin, path: "/shops" },
      ],
    },
    {
      group: "Purchases",
      items: [
        { id: "pickups", label: "Counter pickups", icon: ShoppingBag, path: "/customer/dashboard" },
      ],
    },
  ];

  const adminNav = [
    {
      group: "Main",
      items: [
        { id: "dashboard", label: "Admin console", icon: LayoutDashboard, path: "/admin/dashboard" },
      ],
    },
    {
      group: "Directory",
      items: [
        { id: "shops", label: "Shops", icon: Store, path: "/admin/dashboard" },
        { id: "users", label: "Customers", icon: User, path: "/admin/dashboard" },
      ],
    },
  ];

  const currentNav = role === "ADMIN" ? adminNav : role === "CUSTOMER" ? customerNav : vendorNav;

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (role === "CUSTOMER") {
      navigate(`/shops?q=${encodeURIComponent(searchQuery.trim())}`);
    } else if (role === "VENDOR") {
      navigate(`/vendor/products?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--background)] flex flex-col font-sans text-slate-800 antialiased selection:bg-orange-600 selection:text-white">
      <a href="#portal-main" className="skip-link">
        Skip to main content
      </a>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="flex flex-1 w-full min-h-dvh">
        {/* Left Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 left-0 h-dvh z-50 bg-[var(--card)] border-r border-[var(--border)] transition-transform duration-200 flex flex-col justify-between ${
            collapsed ? "w-20" : "w-64"
          } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        >
          {/* Top Brand & Store Section */}
          <div>
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100">
              <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center font-black text-lg shadow-xs shrink-0">
                  S
                </div>
                {!collapsed && (
                  <div className="flex flex-col">
                    <span className="font-bold text-base text-slate-900 tracking-tight flex items-center gap-1.5">
                      ShopFlow
                      <Badge
                        variant="secondary"
                        className={`text-[11px] font-medium px-1.5 py-0 ${
                          role === "VENDOR"
                            ? "bg-orange-50 text-orange-800 border-orange-200"
                            : role === "ADMIN"
                            ? "bg-slate-100 text-slate-800 border-slate-200"
                            : "bg-emerald-50 text-emerald-800 border-emerald-200"
                        }`}
                      >
                        {role.charAt(0) + role.slice(1).toLowerCase()}
                      </Badge>
                    </span>
                    <span className="text-xs text-slate-500">Local store pickup</span>
                  </div>
                )}
              </Link>

              {/* Collapse button on Desktop */}
              <button
                type="button"
                onClick={() => setCollapsed(!collapsed)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden lg:flex w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 items-center justify-center transition-colors cursor-pointer"
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? <ChevronRight className="w-4 h-4" aria-hidden="true" /> : <ChevronLeft className="w-4 h-4" aria-hidden="true" />}
              </button>

              {/* Close button on Mobile */}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="lg:hidden w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Active Store Capsule (When in Vendor mode) */}
            {role === "VENDOR" && shop && !collapsed && (
              <div className="mx-3 mt-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 truncate">{shop.shopName}</p>
                  <p className="text-xs text-slate-500 truncate">
                    ID: <span className="font-mono">{shop.shopId}</span>
                  </p>
                </div>
              </div>
            )}

            {/* Navigation Menus */}
            <nav aria-label="Portal" className="p-3 space-y-5 overflow-y-auto max-h-[calc(100dvh-180px)] scrollbar-none">
              {currentNav.map((grp, gIdx) => (
                <div key={gIdx} className="space-y-1">
                  {!collapsed && (
                    <p className="px-3 text-xs font-medium text-slate-500">
                      {grp.group}
                    </p>
                  )}
                  {grp.items.map((item) => {
                    const isActive =
                      location.pathname === item.path ||
                      activeItem === item.id ||
                      (item.id === "products" && location.pathname.includes("/products")) ||
                      (item.id === "categories" && location.pathname.includes("/categories")) ||
                      (item.id === "orders" && location.pathname.includes("/orders")) ||
                      (item.id === "pos" && location.pathname.includes("/pos"));

                    const IconComp = item.icon;

                    return (
                      <Link
                        key={item.id}
                        to={item.path}
                        target={item.external ? "_blank" : undefined}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-[color,background-color,border-color] duration-150 group min-h-[40px] ${
                          isActive
                            ? "bg-orange-50 text-orange-800 border border-orange-200/80 font-semibold"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent"
                        } ${collapsed ? "justify-center px-2" : ""}`}
                        title={collapsed ? item.label : undefined}
                      >
                        <IconComp
                          aria-hidden="true"
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? "text-orange-700" : "text-slate-500 group-hover:text-slate-800"
                          }`}
                        />
                        {!collapsed && (
                          <span className="truncate flex-1 flex items-center justify-between">
                            <span>{item.label}</span>
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          {/* Bottom Profile / Quick Info Card */}
          <div className="p-3 border-t border-slate-100 bg-white">
            {!collapsed ? (
              <div className="flex items-center justify-between p-2 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center text-xs font-black shrink-0">
                    {user?.name ? user.name.charAt(0).toUpperCase() : role.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {user?.name || (role === "VENDOR" ? "Shop Owner" : role === "ADMIN" ? "Super Admin" : "Shopper")}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">{user?.mobile || role}</p>
                  </div>
                </div>
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* ================= RIGHT MAIN LAYOUT ================= */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* ================= TOP NAVBAR (Retaillet Header) ================= */}
          <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-40 shadow-2xs">
            {/* Left: Mobile Menu + Search Bar */}
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>

              {/* Global Quick Search (Retaillet ⌘K Search Bar) */}
              <form onSubmit={handleGlobalSearch} className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="portal-search-input"
                  type="text"
                  placeholder="Search products, orders, categories..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200/90 rounded-2xl pl-10 pr-12 py-2 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white transition"
                />
                <span className="hidden sm:inline-flex items-center gap-0.5 absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-400 shadow-2xs">
                  ⌘ K
                </span>
              </form>
            </div>

            {/* Right: Actions, Badges, Notifications & Profile */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 ml-4">
              {/* Optional Portal-Specific Quick Action Buttons */}
              {quickActionButtons}

              {/* Default Vendor Action Buttons (Retaillet "+ Add New" & "POS" buttons) */}
              {role === "VENDOR" && (
                <>
                  <Button
                    type="button"
                    onClick={() => navigate("/vendor/products")}
                    className="hidden sm:flex bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs h-9 px-3.5 rounded-xl shadow-xs gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add Product</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => navigate("/vendor/pos")}
                    className="bg-[var(--brand-navy)] hover:bg-slate-800 text-white font-bold text-xs h-9 px-3.5 rounded-xl shadow-xs gap-1.5 cursor-pointer active:scale-95 transition-transform"
                  >
                    <Calculator className="w-3.5 h-3.5 text-orange-400" />
                    <span>POS</span>
                  </Button>
                </>
              )}

              {/* Notification Bell Dropdown */}
              <div className="relative" ref={notifMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowNotifMenu(!showNotifMenu)}
                  className="relative w-9 h-9 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-center transition cursor-pointer"
                  title="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-600 text-white font-black text-[9px] rounded-full flex items-center justify-center shadow-xs">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifMenu && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-3xl shadow-xl border border-slate-200/90 py-2 z-50 animate-fade-in">
                    <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-900">Notifications</span>
                      {unreadCount > 0 && (
                        <Badge variant="secondary" className="text-[10px] bg-orange-50 text-orange-700">
                          {unreadCount} new
                        </Badge>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-50">
                      {notifications.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-400">
                          No notifications yet
                        </div>
                      ) : (
                        notifications.map((n, i) => (
                          <div
                            key={i}
                            onClick={() => {
                              if (onNotificationClick) onNotificationClick(n);
                              setShowNotifMenu(false);
                            }}
                            className={`p-3 text-xs hover:bg-slate-50 cursor-pointer transition flex items-start gap-2.5 ${
                              !n.isRead ? "bg-orange-50/30" : ""
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                            <div>
                              <p className="font-semibold text-slate-800 text-[11px]">{n.title || n.message}</p>
                              {n.createdAt && (
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                  {new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </p>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Avatar Dropdown */}
              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center gap-2 p-1 rounded-2xl hover:bg-slate-50 transition cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-900 to-slate-800 text-white font-black text-xs flex items-center justify-center shadow-xs">
                    {user?.name ? user.name.charAt(0).toUpperCase() : role.charAt(0)}
                  </div>
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 z-50 animate-fade-in text-xs">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="font-bold text-slate-900 truncate">{user?.name || "Signed in"}</p>
                      <p className="text-[11px] text-slate-400 truncate">{user?.email || user?.mobile || role}</p>
                    </div>
                    {role === "VENDOR" && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate("/vendor/dashboard");
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium"
                      >
                        <Store className="w-4 h-4 text-slate-400" />
                        <span>Shop Profile</span>
                      </button>
                    )}
                    {role === "CUSTOMER" && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate("/customer/dashboard");
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium"
                      >
                        <User className="w-4 h-4 text-slate-400" />
                        <span>My Account</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        navigate("/");
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium"
                    >
                      <Store className="w-4 h-4 text-slate-400" />
                      <span>Back to Landing Page</span>
                    </button>
                    {onLogout && (
                      <div className="border-t border-slate-100 mt-1 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            onLogout();
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-600 font-semibold flex items-center gap-2"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main id="portal-main" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6 outline-none">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
