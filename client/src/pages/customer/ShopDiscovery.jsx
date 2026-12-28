import React, { useEffect, useState, useCallback, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Search,
  MapPin,
  Store,
  ArrowRight,
  Phone,
  CheckCircle2,
  Navigation,
  AlertCircle,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { searchNearbyShops } from "../../services/shopService";
import { customerGetMe } from "../../services/authService";
import { useDebounce } from "../../hooks/useDebounce";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { LiveLoadingStatus, ShopCardSkeletonGrid } from "../../components/ui/skeleton";
import { Pagination } from "../../components/ui/pagination";
import { EmptyState } from "../../components/ui/empty-state";
import ShopFlowRoleLogo from "../../components/ShopFlowRoleLogo";

function ShopDiscovery() {
  const navigate = useNavigate();
  const [shops, setShops] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [userCoords, setUserCoords] = useState(null);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [customer, setCustomer] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => {
    customerGetMe()
      .then((res) => {
        if (res?.customer) {
          setCustomer(res.customer);
          localStorage.setItem("user", JSON.stringify(res.customer));
        }
      })
      .catch(() => {
        const cached = localStorage.getItem("user");
        if (cached && cached !== "undefined" && cached !== "null") {
          try { setCustomer(JSON.parse(cached)); } catch (e) {}
        }
      });
  }, []);

  const handleDetectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by your browser. Please allow location permissions.");
      return;
    }

    setDetectingGps(true);
    setGpsError("");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setDetectingGps(false);
      },
      (err) => {
        setDetectingGps(false);
        setGpsError(err.message || "Unable to acquire GPS location. Please ensure location services are enabled.");
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  }, []);

  // Automatically attempt location detection on page mount so nearby shops are shown directly
  useEffect(() => {
    if (navigator.geolocation && !userCoords) {
      handleDetectLocation();
    }
  }, [handleDetectLocation]);

  // Reset to page 1 when search term or GPS changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, userCoords]);

  const loadShops = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();

    // If no coordinates and no search query, do NOT load far-away shops!
    if (!userCoords && !debouncedSearch.trim()) {
      setShops([]);
      setPagination(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      setLoading(true);
      const params = { page, limit: 12 };
      if (debouncedSearch.trim()) params.query = debouncedSearch.trim();
      if (userCoords) {
        params.lat = userCoords.lat;
        params.lng = userCoords.lng;
        params.radius = 2; // Strict 2 km radius
      }

      const res = await searchNearbyShops(params, { signal: controller.signal });
      setShops(res.shops || []);
      setPagination(res.pagination || null);
    } catch (err) {
      if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
        console.error("Failed to load shops:", err);
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, userCoords, page]);

  const location = useLocation();

  useEffect(() => {
    loadShops();

    const handleFocus = () => loadShops();
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pageshow", handleFocus);
    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pageshow", handleFocus);
    };
  }, [loadShops, location.key]);

  return (
    <div className="min-h-dvh bg-[var(--background)] flex flex-col font-sans text-[var(--foreground)] overflow-x-clip">
      {/* Obsidian Top Navbar */}
      <nav aria-label="Primary" className="bg-[var(--ink-canvas)]/95 backdrop-blur-md border-b border-[var(--ink-border)] px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center space-x-3">
          <Link
            to="/customer/dashboard"
            className="text-[var(--ink-muted)] hover:text-white transition-colors flex items-center gap-1.5 text-xs sm:text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Dashboard</span>
          </Link>
          <span className="text-[var(--ink-border)]" aria-hidden="true">/</span>
          <span className="font-semibold text-[var(--ink-text)] text-xs sm:text-sm">Nearby shops</span>
        </div>

        <ShopFlowRoleLogo
          role="CUSTOMER"
          variant="dark"
          isDirty={false}
        />
      </nav>

      {/* Editorial Obsidian Discovery Band */}
      <section className="commerce-hero-surface border-b border-[var(--ink-border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-6">
          <div className="space-y-2 max-w-2xl">
            <h1 className="fluid-h2 font-bold text-white">
              Find nearby shops within 2 km.
            </h1>
            <p className="text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed">
              Search by shop name, address, or shop ID, or share your GPS location to see registered stores nearby.
            </p>
          </div>

          <div className="p-2.5 sm:p-3 rounded-2xl bg-[var(--ink-surface)] border border-[var(--ink-border)] flex flex-col md:flex-row gap-2.5">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <Input
                type="text"
                placeholder="Search by shop name, address, or shop ID…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-11 text-sm rounded-xl bg-[var(--card)] border-transparent text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]"
              />
            </div>

            <Button
              type="button"
              variant={userCoords ? "outline" : "default"}
              onClick={handleDetectLocation}
              disabled={detectingGps}
              className={`h-11 px-6 rounded-full text-sm font-semibold gap-2 whitespace-nowrap ${
                userCoords
                  ? "border-[var(--commerce-glow)] bg-[var(--commerce-green-deep)] text-white hover:bg-[var(--commerce-green)]"
                  : ""
              }`}
            >
              <Navigation className={`w-4 h-4 ${detectingGps ? "animate-spin" : ""}`} aria-hidden="true" />
              {detectingGps
                ? "Finding location…"
                : userCoords
                ? "GPS active (2 km)"
                : "Use my location"}
            </Button>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
        {/* Customer Suspended Notice */}
        {customer?.isActive === false && (
          <div className="bg-rose-50 border-2 border-rose-300 text-rose-950 rounded-2xl p-5 sm:p-6 shadow-xs space-y-2">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <Badge variant="destructive" className="text-xs font-semibold mb-1">
                  Account suspended
                </Badge>
                <h2 className="text-base sm:text-lg font-bold text-rose-950">
                  You are not allowed to browse shops or place orders
                </h2>
                <p className="text-xs sm:text-sm text-rose-800 leading-relaxed mt-1">
                  Your customer account has been suspended by administration until further action is taken. Store discovery, ordering, and cart actions are currently blocked.
                </p>
              </div>
            </div>
          </div>
        )}

        {gpsError && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{gpsError}</span>
          </div>
        )}

        {userCoords && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col sm:flex-row sm:items-center justify-between bg-white border border-emerald-200/90 text-slate-800 text-xs px-4 py-3 rounded-2xl shadow-2xs gap-3 relative overflow-hidden"
          >
            <div className="absolute right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-emerald-500/5 to-transparent pointer-events-none" />
            <span className="flex items-center gap-2.5 font-medium">
              <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span>
                <strong className="text-emerald-950 font-bold">Radar Filter Active:</strong> Showing verified stores strictly within <strong className="text-emerald-700 font-mono font-bold">2.0 km</strong> of your coordinates.
              </span>
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={handleDetectLocation}
              disabled={detectingGps}
              className="text-emerald-800 border-emerald-300 hover:bg-emerald-50 font-bold text-xs h-8 px-3 rounded-xl gap-1.5 shrink-0 self-end sm:self-auto cursor-pointer"
            >
              <Navigation className={`w-3.5 h-3.5 ${detectingGps ? "animate-spin text-emerald-600" : ""}`} />
              <span>{detectingGps ? "Pinging..." : "Refresh GPS"}</span>
            </Button>
          </motion.div>
        )}

        {/* Live accessible loading announcement + Skeleton Grid */}
        <LiveLoadingStatus loading={loading || detectingGps} message="Searching nearby stores..." />
        {loading || detectingGps ? (
          <ShopCardSkeletonGrid count={6} />
        ) : !userCoords && !debouncedSearch.trim() ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="py-14 text-center rounded-3xl border-slate-200/90 shadow-sm bg-white overflow-hidden relative">
              <div className="absolute inset-0 bg-dot-subtle pointer-events-none opacity-50" />
              <CardContent className="space-y-4 max-w-lg mx-auto px-6 relative z-10">
                <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                  <div className="radar-ring w-20 h-20" />
                  <div className="radar-ring-2 w-20 h-20" />
                  <div className="w-14 h-14 bg-gradient-to-tr from-emerald-600 to-teal-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25 relative z-10">
                    <Navigation className="w-7 h-7" />
                  </div>
                </div>
                <Badge variant="outline" className="text-xs px-3 py-1 font-semibold bg-emerald-50 text-emerald-800 border-emerald-300 inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>2.0 km radius</span>
                </Badge>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Share your location to find nearby shops
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  ShopFlow only shows registered shops within 2 km so you can pick up orders in person. Use GPS below, or search by shop name or shop ID.
                </p>
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Button
                    onClick={handleDetectLocation}
                    disabled={detectingGps}
                    className="commerce-pill-green h-11 px-6 text-sm w-full sm:w-auto"
                  >
                    <Navigation className={`w-4 h-4 ${detectingGps ? "animate-spin" : ""}`} aria-hidden="true" />
                    <span>{detectingGps ? "Detecting coordinates…" : "Detect nearby shops (GPS)"}</span>
                  </Button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Or type a specific Shop ID or store name in the search bar above.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        ) : shops.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card className="py-14 text-center text-slate-500 rounded-3xl border-slate-200/90 shadow-xs bg-white relative overflow-hidden">
              <div className="absolute inset-0 bg-dot-subtle pointer-events-none opacity-40" />
              <CardContent className="space-y-4 px-6 relative z-10">
                <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto text-2xl">
                  <Store className="w-8 h-8 text-slate-400" />
                </div>
                {userCoords ? (
                  <>
                    <Badge variant="warning" className="text-xs px-3 py-1 font-bold">
                      Nearby Range: 2 km
                    </Badge>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                      No nearby shop found in range of 2 km.
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                      We could not find any active verified store within 2 km of your current coordinates. If any shop is near lesser than 2 km, it will be displayed here automatically.
                    </p>
                    <div className="pt-2 flex justify-center">
                      <Button
                        variant="success"
                        onClick={handleDetectLocation}
                        disabled={detectingGps}
                        className="rounded-xl text-xs font-bold h-9 px-4 gap-1.5 cursor-pointer btn-premium"
                      >
                        <Navigation className={`w-3.5 h-3.5 ${detectingGps ? "animate-spin" : ""}`} />
                        <span>{detectingGps ? "Detecting..." : "Refresh GPS Location"}</span>
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <h3 className="text-lg font-bold text-slate-900">No Stores Matching Search</h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      No shops match "{searchQuery}". Please check the shop name or Shop ID.
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => setSearchQuery("")}
                      className="rounded-xl text-xs font-bold h-9 mt-2 cursor-pointer"
                    >
                      Clear Search
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </motion.div>
        ) : (
          <motion.div
            layout
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            <AnimatePresence>
              {shops.map((shop) => {
                const isShopSuspended = shop.isActive === false;
                return (
                  <motion.div
                    key={shop.id}
                    layout
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.25 }}
                    whileHover={{ y: -6 }}
                    className="h-full"
                  >
                    <Card
                      className={`h-full rounded-2xl flex flex-col justify-between overflow-hidden ${
                        isShopSuspended
                          ? "border-rose-300 bg-rose-50/20 shadow-none opacity-90"
                          : "surface-card-interactive group"
                      }`}
                    >
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[var(--foreground)] bg-[var(--secondary)] px-2.5 py-1 rounded-lg border border-[var(--border)]">
                            {shop.shopId}
                          </span>

                          {isShopSuspended ? (
                            <Badge variant="destructive" className="font-semibold text-xs gap-1 px-2.5 py-0.5 bg-rose-600 text-white inline-flex items-center">
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              <span>Suspended</span>
                            </Badge>
                          ) : shop.distanceKm !== null && shop.distanceKm !== undefined ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-xs py-1 px-2.5 bg-[var(--commerce-green-soft)] text-[var(--commerce-green-deep)] border border-[var(--commerce-green-border)] rounded-full">
                              <span className="num-tabular">{shop.distanceKm} km away</span>
                            </span>
                          ) : (
                            <Badge variant="secondary" className="text-xs font-medium">
                              Registered shop
                            </Badge>
                          )}
                        </div>

                        <div>
                          <h3
                            className={`font-display text-xl font-bold tracking-tight ${
                              isShopSuspended
                                ? "text-slate-700"
                                : "text-[var(--foreground)] group-hover:text-[var(--commerce-green-deep)] transition-colors"
                            }`}
                          >
                            {shop.shopName}
                          </h3>
                          <p className="text-xs text-[var(--muted-foreground)] mt-1 line-clamp-2 leading-relaxed">
                            {shop.address || "Local shop"}
                          </p>
                          {isShopSuspended && (
                            <p className="text-xs font-semibold text-rose-800 mt-2 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Suspended by administration until further notice.</span>
                            </p>
                          )}
                        </div>

                        <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                          <span className="flex items-center gap-1.5 text-[var(--foreground)] num-tabular">
                            <Phone className="w-3.5 h-3.5 text-[var(--muted-foreground)]" aria-hidden="true" />
                            <span>{shop.contactNumber || "N/A"}</span>
                          </span>
                          <span className="font-semibold text-xs bg-[var(--secondary)] text-[var(--foreground)] px-2 py-0.5 rounded-md num-tabular">
                            {shop._count?.products || 0} items
                          </span>
                        </div>
                      </div>

                      <div className="p-4 bg-[var(--muted)] border-t border-[var(--border)]">
                        <button
                          type="button"
                          onClick={() => navigate(`/shops/${shop.shopId}`)}
                          disabled={isShopSuspended || customer?.isActive === false}
                          className={`w-full font-semibold h-10 rounded-full gap-2 inline-flex items-center justify-center text-sm transition-[background-color,box-shadow,transform] duration-150 ${
                            isShopSuspended
                              ? "bg-rose-100 text-rose-800 border border-rose-300 cursor-not-allowed"
                              : customer?.isActive === false
                              ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                              : "commerce-pill-dark hover:bg-[var(--commerce-green)]"
                          }`}
                        >
                          <span>
                            {isShopSuspended
                              ? "Suspended (action pending)"
                              : customer?.isActive === false
                              ? "Browsing disabled"
                              : "Visit storefront"}
                          </span>
                          {!isShopSuspended && customer?.isActive !== false && (
                            <ArrowRight className="w-4 h-4 commerce-arrow" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
        {!loading && !detectingGps && shops.length > 0 && (
          <Pagination pagination={pagination} onPageChange={setPage} disabled={loading} />
        )}
      </main>
    </div>
  );
}

export default ShopDiscovery;
