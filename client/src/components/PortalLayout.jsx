import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Store,
  Package,
  PlusCircle,
  FolderTree,
  ShoppingBag,
  Calculator,
  User,
  Bell,
  Search,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LogOut,
  MapPin,
} from "lucide-react";
import { Badge } from "./ui/badge";

/**
 * Polaris-inspired PortalLayout:
 * - Obsidian left sidebar with high-contrast emerald active accent
 * - Crisp stone main canvas and white top action bar
 * - Preserves all routes, keyboard shortcut (Ctrl/Cmd+K), dropdowns, and callbacks
 */
export default function PortalLayout({
  children,
  role = "VENDOR",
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
    <div className="min-h-dvh bg-[var(--background)] flex flex-col font-sans text-[var(--foreground)] antialiased selection:bg-[var(--commerce-green)] selection:text-white">
      <a href="#portal-main" className="skip-link">
        Skip to main content
      </a>

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[var(--ink-canvas)]/60 backdrop-blur-xs z-50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="flex flex-1 w-full min-h-dvh">
        {/* Obsidian Commerce Admin Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 left-0 h-dvh z-50 bg-[var(--ink-canvas)] border-r border-[var(--ink-border)] text-[var(--ink-text)] transition-transform duration-200 flex flex-col justify-between ${
            collapsed ? "w-20" : "w-64"
          } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        >
          <div>
            <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--ink-border)]">
              <Link to="/" className="flex items-center gap-2.5 overflow-hidden text-[var(--ink-text)]">
                <div className="w-9 h-9 rounded-lg bg-[var(--commerce-green)] text-white flex items-center justify-center font-display font-extrabold text-base shrink-0">
                  S
                </div>
                {!collapsed && (
                  <div className="flex flex-col">
                    <span className="font-display font-bold text-base tracking-tight flex items-center gap-1.5">
                      ShopFlow
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--ink-elevated)] text-[var(--commerce-glow)] border border-[var(--ink-border)]">
                        {role.charAt(0) + role.slice(1).toLowerCase()}
                      </span>
                    </span>
                  </div>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setCollapsed(!collapsed)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden lg:flex w-8 h-8 rounded-lg border border-[var(--ink-border)] text-[var(--ink-muted)] hover:text-white hover:bg-[var(--ink-elevated)] items-center justify-center transition-colors cursor-pointer"
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? <ChevronRight className="w-4 h-4" aria-hidden="true" /> : <ChevronLeft className="w-4 h-4" aria-hidden="true" />}
              </button>

              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="lg:hidden w-9 h-9 rounded-lg text-[var(--ink-muted)] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {role === "VENDOR" && shop && !collapsed && (
              <div className="mx-3 mt-3 p-2.5 rounded-xl bg-[var(--ink-surface)] border border-[var(--ink-border)] flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--commerce-green-deep)] text-[var(--commerce-glow)] flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{shop.shopName}</p>
                  <p className="text-xs text-[var(--ink-muted)] truncate">
                    ID: <span className="font-mono">{shop.shopId}</span>
                  </p>
                </div>
              </div>
            )}

            <nav aria-label="Portal" className="p-3 space-y-5 overflow-y-auto max-h-[calc(100dvh-180px)] scrollbar-none">
              {currentNav.map((grp, gIdx) => (
                <div key={gIdx} className="space-y-1">
                  {!collapsed && (
                    <p className="px-3 text-xs font-medium text-[var(--ink-muted)]">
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
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-[color,background-color] duration-150 group min-h-[40px] ${
                          isActive
                            ? "bg-[var(--ink-elevated)] text-white font-semibold"
                            : "text-[var(--ink-muted)] hover:text-white hover:bg-[var(--ink-surface)]"
                        } ${collapsed ? "justify-center px-2" : ""}`}
                        title={collapsed ? item.label : undefined}
                      >
                        <IconComp
                          aria-hidden="true"
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? "text-[var(--commerce-glow)]" : "text-[var(--ink-muted)] group-hover:text-white"
                          }`}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div className="p-3 border-t border-[var(--ink-border)]">
            {!collapsed ? (
              <div className="flex items-center justify-between p-2 rounded-xl bg-[var(--ink-surface)] border border-[var(--ink-border)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[var(--commerce-green)] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {user?.name ? user.name.charAt(0).toUpperCase() : role.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {user?.name || (role === "VENDOR" ? "Shop owner" : role === "ADMIN" ? "Admin" : "Customer")}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">{user?.mobile || role}</p>
                  </div>
                </div>
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    aria-label="Sign out"
                    className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-rose-400 hover:bg-[var(--ink-elevated)] transition-colors cursor-pointer"
                    title="Sign out"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Sign out"
                  className="w-10 h-10 rounded-xl bg-[var(--ink-surface)] hover:bg-[var(--ink-elevated)] text-[var(--ink-muted)] hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-16 bg-[var(--card)]/95 backdrop-blur-md border-b border-[var(--border)] px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-40">
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--secondary)] cursor-pointer"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>

              <form onSubmit={handleGlobalSearch} className="relative w-full">
                <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="portal-search-input"
                  type="text"
                  placeholder="Search products, orders, categories…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[var(--background)] border border-[var(--border)] rounded-full pl-10 pr-14 py-2 text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--commerce-green)] focus:bg-[var(--card)] transition-[background-color,border-color]"
                />
                <span className="hidden sm:inline-flex items-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-[var(--card)] border border-[var(--border)] text-[10px] font-mono text-[var(--muted-foreground)]">
                  ⌘K
                </span>
              </form>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 ml-4">
              {quickActionButtons}

              {role === "VENDOR" && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate("/vendor/products")}
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--commerce-green)] hover:bg-[var(--commerce-green-hover)] text-white font-semibold text-xs h-9 px-4 transition-colors cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add product</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate("/vendor/pos")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink-canvas)] hover:bg-[var(--ink-elevated)] text-white font-semibold text-xs h-9 px-4 transition-colors cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5 text-[var(--commerce-glow)]" aria-hidden="true" />
                    <span>POS</span>
                  </button>
                </>
              )}

              <div className="relative" ref={notifMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowNotifMenu(!showNotifMenu)}
                  aria-label="Notifications"
                  className="relative w-9 h-9 rounded-full border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] flex items-center justify-center transition-colors cursor-pointer"
                  title="Notifications"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[var(--destructive)] text-white font-bold text-[9px] rounded-full flex items-center justify-center">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifMenu && (
                  <div className="absolute right-0 mt-2 w-80 bg-[var(--card)] rounded-2xl shadow-lg border border-[var(--border)] py-2 z-50 animate-fade-in">
                    <div className="px-4 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between">
                      <span className="font-semibold text-xs text-[var(--foreground)]">Notifications</span>
                      {unreadCount > 0 && (
                        <Badge variant="secondary" className="text-[11px] bg-[var(--commerce-green-soft)] text-[var(--commerce-green-deep)]">
                          {unreadCount} new
                        </Badge>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                      {notifications.length === 0 ? (
                        <div className="py-6 text-center text-xs text-[var(--muted-foreground)]">
                          No notifications yet
                        </div>
                      ) : (
                        notifications.map((n, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              if (onNotificationClick) onNotificationClick(n);
                              setShowNotifMenu(false);
                            }}
                            className={`w-full text-left p-3 text-xs hover:bg-[var(--secondary)] cursor-pointer transition-colors flex items-start gap-2.5 ${
                              !n.isRead ? "bg-[var(--commerce-green-soft)]/50" : ""
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-[var(--commerce-green)] mt-1.5 shrink-0" aria-hidden="true" />
                            <div>
                              <p className="font-medium text-[var(--foreground)]">{n.title || n.message}</p>
                              {n.createdAt && (
                                <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                                  {new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </p>
                              )}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  aria-label="Account menu"
                  className="flex items-center p-0.5 rounded-full hover:bg-[var(--secondary)] transition-colors cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-full bg-[var(--ink-canvas)] text-white font-semibold text-xs flex items-center justify-center">
                    {user?.name ? user.name.charAt(0).toUpperCase() : role.charAt(0)}
                  </div>
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-[var(--card)] rounded-2xl shadow-lg border border-[var(--border)] py-1.5 z-50 animate-fade-in text-xs">
                    <div className="px-3.5 py-2 border-b border-[var(--border-subtle)]">
                      <p className="font-semibold text-[var(--foreground)] truncate">{user?.name || "Signed in"}</p>
                      <p className="text-[11px] text-[var(--muted-foreground)] truncate">{user?.email || user?.mobile || role}</p>
                    </div>
                    {role === "VENDOR" && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate("/vendor/dashboard");
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-[var(--secondary)] flex items-center gap-2 text-[var(--foreground)] font-medium cursor-pointer"
                      >
                        <Store className="w-4 h-4 text-[var(--muted-foreground)]" aria-hidden="true" />
                        <span>Shop profile</span>
                      </button>
                    )}
                    {role === "CUSTOMER" && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate("/customer/dashboard");
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-[var(--secondary)] flex items-center gap-2 text-[var(--foreground)] font-medium cursor-pointer"
                      >
                        <User className="w-4 h-4 text-[var(--muted-foreground)]" aria-hidden="true" />
                        <span>My account</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        navigate("/");
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-[var(--secondary)] flex items-center gap-2 text-[var(--foreground)] font-medium cursor-pointer"
                    >
                      <Store className="w-4 h-4 text-[var(--muted-foreground)]" aria-hidden="true" />
                      <span>Home page</span>
                    </button>
                    {onLogout && (
                      <div className="border-t border-[var(--border-subtle)] mt-1 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            onLogout();
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-rose-700 font-semibold flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" aria-hidden="true" />
                          <span>Sign out</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          <main id="portal-main" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6 outline-none">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
