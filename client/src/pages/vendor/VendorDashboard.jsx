import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  LogOut,
  Briefcase,
  Box,
  List,
  TrendingUp,
  ShoppingBag,
  Plus,
  Copy,
  Check,
  Edit2,
  MapPin,
  Phone,
  CreditCard,
  Bell,
  ArrowRight,
  AlertTriangle,
  DollarSign,
  Calendar,
  Printer,
  CheckCircle2,
  Clock,
  Trash2,
  User,
  X,
  Zap,
  FileText,
  Repeat,
  Gift,
  ShieldCheck,
  ChevronRight,
  TrendingDown,
  Layers,
  Store,
  Sparkles,
} from "lucide-react";
import PortalLayout from "../../components/PortalLayout";
import {
  vendorGetMe,
  vendorUpdateProfile,
  vendorDeleteAccount,
  vendorChangePassword,
  vendorSendEmailOtp,
  vendorVerifyEmailOtp,
  vendorSendPhoneOtp,
  vendorVerifyPhoneOtp,
  logout,
} from "../../services/authService";
import { deleteMyShop, reverseGeocode } from "../../services/shopService";
import { getNotifications, markAsRead, markAllAsRead } from "../../services/notificationService";
import { getVendorDashboardSummary } from "../../services/dashboardService";
import BillModal from "../../components/BillModal";
import ReportIssueModal from "../../components/ReportIssueModal";
import ShopFlowRoleLogo from "../../components/ShopFlowRoleLogo";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "../../components/ui/table";

function VendorDashboard() {
  const [vendorData, setVendorData] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Summary Metrics from Backend
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [dismissedWarning, setDismissedWarning] = useState(false);
  const [chartTimeframe, setChartTimeframe] = useState("1M");

  // Notification state
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const notifRef = useRef(null);

  // Close notification dropdown when clicking anywhere in the background / outside
  useEffect(() => {
    if (!showNotifDropdown) return;

    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifDropdown(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setShowNotifDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside, true);
    document.addEventListener("touchstart", handleClickOutside, true);
    document.addEventListener("keydown", handleEscape, true);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside, true);
      document.removeEventListener("touchstart", handleClickOutside, true);
      document.removeEventListener("keydown", handleEscape, true);
    };
  }, [showNotifDropdown]);

  // Active Bill Modal state
  const [activeBill, setActiveBill] = useState(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // Profile & Shop Edit state
  const [isEditing, setIsEditing] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [editForm, setEditForm] = useState({
    ownerName: "",
    email: "",
    shopName: "",
    shopNumber: "",
    address: "",
    contactNumber: "",
    upiId: "",
    latitude: "",
    longitude: "",
  });
  const [editError, setEditError] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailOtpDevCode, setEmailOtpDevCode] = useState("");
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false);
  const [emailVerificationMsg, setEmailVerificationMsg] = useState({ type: "", text: "" });
  const [editingPhone, setEditingPhone] = useState(false);
  const [newMobile, setNewMobile] = useState("");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtpCode, setPhoneOtpCode] = useState("");
  const [phoneOtpDevCode, setPhoneOtpDevCode] = useState("");
  const [sendingPhoneOtp, setSendingPhoneOtp] = useState(false);
  const [verifyingPhoneOtp, setVerifyingPhoneOtp] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsSuccessMsg, setGpsSuccessMsg] = useState("");
  const [suggestedShopAddress, setSuggestedShopAddress] = useState("");
  const editAddressRef = React.useRef("");

  useEffect(() => {
    editAddressRef.current = editForm.address;
  }, [editForm.address]);

  const handleDetectShopLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    setDetectingGps(true);
    setGpsSuccessMsg("");
    setSuggestedShopAddress("");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);

        // Save coordinates without overwriting an existing address
        setEditForm((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
        }));

        let finalAddress = `Location near GPS (${lat}, ${lng})`;
        try {
          const detectedAddress = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          if (detectedAddress && detectedAddress.trim()) {
            finalAddress = detectedAddress.trim();
          }
        } catch (e) {
          console.warn("Reverse geocode failed:", e);
        }

        const currentAddress = (editAddressRef.current || "").trim();
        if (!currentAddress) {
          setEditForm((prev) => ({
            ...prev,
            address: finalAddress,
          }));
          setSuggestedShopAddress("");
          setGpsSuccessMsg("GPS coordinates and address detected. Address is fully editable.");
        } else if (currentAddress.toLowerCase() !== finalAddress.toLowerCase()) {
          setSuggestedShopAddress(finalAddress);
          setGpsSuccessMsg("GPS coordinates updated. Your existing address was kept.");
        } else {
          setSuggestedShopAddress("");
          setGpsSuccessMsg("GPS coordinates updated. Existing address matches.");
        }
        setDetectingGps(false);
      },
      (err) => {
        setDetectingGps(false);
        alert("Could not detect location: " + (err.message || "Permission denied."));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleApplySuggestedShopAddress = () => {
    if (!suggestedShopAddress) return;
    setEditForm((prev) => ({
      ...prev,
      address: suggestedShopAddress,
    }));
    setSuggestedShopAddress("");
    setGpsSuccessMsg("Suggested GPS address applied. You can edit it anytime.");
  };

  // Vendor Password Change State
  const [showVendorPassword, setShowVendorPassword] = useState(false);
  const [vendorPasswords, setVendorPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [vendorPasswordMsg, setVendorPasswordMsg] = useState({ type: "", text: "" });
  const [changingVendorPassword, setChangingVendorPassword] = useState(false);

  const handleChangeVendorPassword = async (e) => {
    e.preventDefault();
    setVendorPasswordMsg({ type: "", text: "" });

    if (!vendorPasswords.currentPassword || !vendorPasswords.newPassword) {
      setVendorPasswordMsg({ type: "error", text: "Please enter both current and new password." });
      return;
    }
    if (vendorPasswords.newPassword.length < 6) {
      setVendorPasswordMsg({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }
    if (vendorPasswords.newPassword !== vendorPasswords.confirmPassword) {
      setVendorPasswordMsg({ type: "error", text: "New passwords do not match." });
      return;
    }

    try {
      setChangingVendorPassword(true);
      const res = await vendorChangePassword({
        currentPassword: vendorPasswords.currentPassword,
        newPassword: vendorPasswords.newPassword,
      });
      setVendorPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowVendorPassword(false);
      setVendorPasswordMsg({ type: "", text: "" });
    } catch (err) {
      setVendorPasswordMsg({
        type: "error",
        text: err.response?.data?.message || err.message || "Failed to change password",
      });
    } finally {
      setChangingVendorPassword(false);
    }
  };

  const navigate = useNavigate();
  const location = useLocation();

  const fetchAllData = useCallback(async () => {
    try {
      const [profRes, notifRes, summaryRes] = await Promise.all([
        vendorGetMe(),
        getNotifications().catch(() => ({ notifications: [], unreadCount: 0 })),
        getVendorDashboardSummary().catch(() => ({ summary: null })),
      ]);

      setVendorData(profRes.vendor);
      setShop(profRes.shop);
      setNotifications(notifRes.notifications || []);
      setUnreadCount(notifRes.unreadCount || 0);
      setDashboardSummary(summaryRes?.summary || null);

      setEditForm({
        ownerName: profRes.vendor?.ownerName || "",
        email: profRes.vendor?.email || "",
        shopName: profRes.shop?.shopName || "",
        shopNumber: profRes.shop?.shopNumber || "",
        address: profRes.shop?.address || "",
        contactNumber: profRes.shop?.contactNumber || "",
        upiId: profRes.shop?.upiId || "",
        latitude:
          profRes.shop?.latitude !== null && profRes.shop?.latitude !== undefined
            ? profRes.shop.latitude.toString()
            : "",
        longitude:
          profRes.shop?.longitude !== null && profRes.shop?.longitude !== undefined
            ? profRes.shop.longitude.toString()
            : "",
      });
    } catch (err) {
      if (err?.response?.status === 401) {
        logout();
        navigate("/vendor/login");
        return;
      }
      try {
        const cachedUser = localStorage.getItem("user");
        const cachedShop = localStorage.getItem("shop");
        if (cachedUser && cachedUser !== "undefined" && cachedUser !== "null") {
          setVendorData(JSON.parse(cachedUser));
        }
        if (cachedShop && cachedShop !== "undefined" && cachedShop !== "null") {
          setShop(JSON.parse(cachedShop));
        }
      } catch (parseErr) {
        console.warn("Cached data parse error:", parseErr);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    if (!token || role !== "VENDOR") {
      navigate("/vendor/login");
      return;
    }

    fetchAllData();

    const handleFocus = () => fetchAllData();
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pageshow", handleFocus);
    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pageshow", handleFocus);
    };
  }, [navigate, fetchAllData, location.key]);

  const handleLogout = () => {
    logout();
    navigate("/vendor/login");
  };

  const handleCopyShopId = () => {
    if (shop?.shopId) {
      navigator.clipboard.writeText(shop.shopId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveShop = async (e) => {
    e.preventDefault();
    try {
      setSavingShop(true);
      setEditError("");

      const payload = {
        ownerName: editForm.ownerName,
        email: editForm.email || undefined,
        shopName: editForm.shopName,
        shopNumber: editForm.shopNumber || undefined,
        address: editForm.address,
        contactNumber: editForm.contactNumber,
        upiId: editForm.upiId || null,
        latitude: editForm.latitude ? parseFloat(editForm.latitude) : null,
        longitude: editForm.longitude ? parseFloat(editForm.longitude) : null,
      };

      const res = await vendorUpdateProfile(payload);
      if (res?.vendor) {
        setVendorData(res.vendor);
        localStorage.setItem("user", JSON.stringify(res.vendor));
      }
      if (res?.shop) {
        setShop(res.shop);
        localStorage.setItem("shop", JSON.stringify(res.shop));
      }
      setIsEditing(false);
    } catch (err) {
      setEditError(err.response?.data?.message || err.message || "Failed to update profile & shop.");
    } finally {
      setSavingShop(false);
    }
  };

  const handleSendVendorEmailOtp = async () => {
    const targetEmail = (editForm.email || vendorData?.email || "").trim();
    if (!targetEmail || !targetEmail.includes("@")) {
      setEditError("Please enter a valid email address first.");
      return;
    }
    try {
      setSendingEmailOtp(true);
      setEditError("");
      setEmailVerificationMsg({ type: "", text: "" });
      const res = await vendorSendEmailOtp({ email: targetEmail });
      setEmailOtpSent(true);
      setEmailOtpDevCode(res.devCode || "");
      setEmailVerificationMsg({
        type: "success",
        text: res.message || `Verification code sent to ${targetEmail}`,
      });
    } catch (err) {
      setEditError(err.response?.data?.message || err.message || "Failed to send verification code.");
    } finally {
      setSendingEmailOtp(false);
    }
  };

  const handleVerifyVendorEmailOtp = async () => {
    const targetEmail = (editForm.email || vendorData?.email || "").trim();
    if (!emailOtpCode.trim()) {
      setEditError("Please enter the 6-digit verification code.");
      return;
    }
    try {
      setVerifyingEmailOtp(true);
      setEditError("");
      const res = await vendorVerifyEmailOtp({
        email: targetEmail,
        code: emailOtpCode.trim(),
      });
      if (res?.vendor) {
        setVendorData(res.vendor);
        localStorage.setItem("user", JSON.stringify(res.vendor));
      }
      setEditForm((prev) => ({
        ...prev,
        email: res?.vendor?.email || "",
      }));
      setEmailOtpSent(false);
      setEmailOtpCode("");
      setEmailOtpDevCode("");
      setEmailVerificationMsg({
        type: "success",
        text: "Email verified successfully! You can now log in using either your mobile number or this verified email.",
      });
    } catch (err) {
      setEditError(err.response?.data?.message || err.message || "Failed to verify email code.");
    } finally {
      setVerifyingEmailOtp(false);
    }
  };

  const handleSendVendorPhoneOtp = async () => {
    if (!newMobile || !/^\d{10}$/.test(newMobile.trim())) {
      setEditError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (newMobile.trim() === vendorData?.mobile) {
      setEditError("New mobile number must be different from your current registered number.");
      return;
    }
    try {
      setSendingPhoneOtp(true);
      setEditError("");
      const res = await vendorSendPhoneOtp({ newMobile: newMobile.trim() });
      setPhoneOtpSent(true);
      setPhoneOtpDevCode(res.devCode || "");
      alert(`Verification code sent to ${newMobile.trim()}`);
    } catch (err) {
      setEditError(err.response?.data?.message || err.message || "Failed to send verification code.");
    } finally {
      setSendingPhoneOtp(false);
    }
  };

  const handleVerifyVendorPhoneOtp = async () => {
    if (!phoneOtpCode.trim()) {
      setEditError("Please enter the 6-digit verification code.");
      return;
    }
    try {
      setVerifyingPhoneOtp(true);
      setEditError("");
      const res = await vendorVerifyPhoneOtp({
        newMobile: newMobile.trim(),
        code: phoneOtpCode.trim(),
      });
      if (res?.vendor) {
        setVendorData(res.vendor);
        localStorage.setItem("user", JSON.stringify(res.vendor));
      }
      setEditForm((prev) => ({
        ...prev,
        contactNumber: prev.contactNumber === vendorData?.mobile || !prev.contactNumber ? res?.vendor?.mobile : prev.contactNumber,
      }));
      setEditingPhone(false);
      setPhoneOtpSent(false);
      setPhoneOtpCode("");
      setPhoneOtpDevCode("");
      setNewMobile("");
      alert("Phone number updated and verified successfully! You can now use your new phone number to sign in.");
    } catch (err) {
      setEditError(err.response?.data?.message || err.message || "Failed to verify phone number.");
    } finally {
      setVerifyingPhoneOtp(false);
    }
  };

  const handleDeleteShop = async () => {
    const confirmation = window.prompt(
      'Type "DELETE SHOP" to permanently delete your registered shop and all its products/orders:'
    );
    if (confirmation !== "DELETE SHOP") {
      if (confirmation !== null) alert("Confirmation mismatch. Shop was not deleted.");
      return;
    }

    try {
      setSavingShop(true);
      await deleteMyShop();
      localStorage.removeItem("shop");
      setShop(null);
      setIsEditing(false);
      alert("Your registered shop has been deleted. You can register a new shop anytime.");
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete shop.");
    } finally {
      setSavingShop(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmation = window.prompt(
      'Type "DELETE ACCOUNT" to permanently delete your Vendor Account, registered shop, and all records. This cannot be undone:'
    );
    if (confirmation !== "DELETE ACCOUNT") {
      if (confirmation !== null) alert("Confirmation mismatch. Account was not deleted.");
      return;
    }

    try {
      setSavingShop(true);
      await vendorDeleteAccount();
      logout();
      alert("Your vendor account has been permanently deleted.");
      navigate("/vendor/register");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete vendor account.");
    } finally {
      setSavingShop(false);
    }
  };

  const handleMarkAsRead = async (id) => {
    try {
      await markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error("Failed to mark notification as read", err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all as read", err);
    }
  };

  const handleNotificationClick = (n) => {
    if (!n.isRead) {
      handleMarkAsRead(n.id);
    }
    setShowNotifDropdown(false);

    if (n.type === "NEW_ORDER" || n.orderId) {
      navigate("/vendor/orders");
    } else if (n.type === "OUT_OF_STOCK" || n.productId) {
      navigate("/vendor/products");
    } else if (n.title?.toLowerCase().includes("suspend") || n.message?.toLowerCase().includes("suspend")) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-slate-600 font-semibold text-sm">Loading vendor control panel...</p>
        </div>
      </div>
    );
  }

  const sales = dashboardSummary?.sales || {
    today: 0,
    todayOrdersCount: 0,
    todayProfit: 0,
    weekly: 0,
    weeklyProfit: 0,
    monthly: 0,
    monthlyProfit: 0,
    total: 0,
    totalProfit: 0,
  };
  const channels = dashboardSummary?.channels || { onlineCount: 0, onlineAmount: 0, walkInCount: 0, walkInAmount: 0 };
  const orderStatus = dashboardSummary?.orderStatus || { pendingPaymentCount: 0, awaitingPickupCount: 0, completedOrdersCount: 0, totalVerifiedOrders: 0 };
  const inventory = dashboardSummary?.inventory || { totalProducts: 0, outOfStockProducts: 0, lowStockProducts: 0, totalCategories: 0 };
  const recentSales = dashboardSummary?.recentSales || [];

  return (
    <PortalLayout
      role="VENDOR"
      user={vendorData}
      shop={shop}
      activeItem="dashboard"
      notifications={notifications}
      unreadCount={unreadCount}
      onNotificationClick={handleNotificationClick}
      onLogout={handleLogout}
      quickActionButtons={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsReportModalOpen(true)}
            className="h-8 text-rose-700 bg-rose-50/70 hover:bg-rose-100 border-rose-200 text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
            <span className="hidden sm:inline">Report Issue</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditing(!isEditing)}
            className="h-8 text-slate-700 hover:bg-slate-100 border-slate-200 text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">{isEditing ? "Close Editor" : "Profile & Shop"}</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* ================= EDITORIAL WELCOME HEADER ================= */}
        <div className="commerce-hero-surface rounded-3xl border border-[var(--ink-border)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-sm hero-fade-up">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Welcome, {vendorData?.ownerName || (shop?.shopName ? "Merchant" : "Admin")}
            </h1>
            <p className="text-sm text-[var(--ink-muted)] flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                <strong className="text-[var(--commerce-glow)] font-semibold num-tabular">
                  {sales.todayOrdersCount > 0
                    ? `${sales.todayOrdersCount}`
                    : orderStatus.awaitingPickupCount > 0
                    ? `${orderStatus.awaitingPickupCount}`
                    : "0"} orders
                </strong>{" "}
                today
              </span>
              {shop?.shopName && (
                <span className="font-medium text-slate-200">{shop.shopName}</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div className="px-4 py-2 bg-[var(--ink-elevated)] border border-[var(--ink-border)] rounded-full text-xs font-medium text-[var(--ink-text)] flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[var(--commerce-glow)]" aria-hidden="true" />
              <span className="num-tabular">
                {new Date().toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Account & Shop Suspended Notice */}
        {(shop?.isActive === false || vendorData?.isActive === false) && (
          <div className="bg-rose-50 border-2 border-rose-300 text-rose-950 rounded-3xl p-5 sm:p-6 shadow-sm space-y-2 animate-fade-in">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <Badge variant="destructive" className="text-xs font-semibold mb-1">
                  Account action
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-rose-950">
                  Shop and vendor account suspended
                </h3>
                <p className="text-xs sm:text-sm text-rose-800 leading-relaxed mt-1">
                  Platform admin suspended your shop until further notice. Ordering is paused and customers see the shop as suspended. Contact support to review your status.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Dismissible Low-Stock Alert Banner */}
        {inventory.outOfStockProducts > 0 && !dismissedWarning && (
          <div className="p-3.5 px-4 rounded-2xl bg-orange-50/90 border border-orange-200/90 text-orange-950 flex items-center justify-between gap-3 shadow-xs animate-fade-in">
            <div className="flex items-center gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
              <span>
                <strong>{inventory.outOfStockProducts} product{inventory.outOfStockProducts > 1 ? "s" : ""}</strong> {inventory.outOfStockProducts > 1 ? "are" : "is"} low or out of stock.{" "}
                <Link to="/vendor/products" className="font-semibold underline text-orange-800 hover:text-orange-950 ml-1">
                  Update stock
                </Link>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDismissedWarning(true)}
              aria-label="Dismiss stock warning"
              className="text-orange-600 hover:text-orange-900 p-1.5 rounded-lg cursor-pointer"
              title="Dismiss warning"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Shop Status Banner or Active Shop Card */}
        {!shop ? (
          <div className="space-y-6">
            <Card className="rounded-2xl border-amber-200/90 bg-amber-50/40 p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div>
                  <Badge variant="warning" className="text-xs font-semibold py-0.5 px-2.5">
                    Action required
                  </Badge>
                  <h2 className="text-2xl font-bold text-amber-950 mt-2 flex items-center gap-2">
                    <Briefcase className="w-6 h-6 text-amber-700" aria-hidden="true" />
                    <span>Register your shop</span>
                  </h2>
                  <p className="text-sm text-amber-900/85 mt-1 max-w-xl leading-relaxed">
                    Your vendor account is ready. Add your shop name, address, GPS location, and UPI ID to start managing products, stock, and orders.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setIsEditing(!isEditing)}
                    className="border-amber-300 text-amber-900 hover:bg-amber-100 font-bold text-xs h-10 rounded-xl"
                  >
                    {isEditing ? "Close Profile Editor" : "Manage Profile"}
                  </Button>
                  <Button
                    onClick={() => navigate("/vendor/register-shop")}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-bold h-10 px-5 rounded-xl gap-2 text-xs shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Register Shop Now</span>
                  </Button>
                </div>
              </div>
            </Card>

            {/* Profile editor when no shop is registered */}
            {isEditing && (
              <Card className="rounded-3xl border-slate-200/90 p-6 sm:p-8 shadow-sm bg-white">
                <form onSubmit={handleSaveShop} className="space-y-6">
                  <div>
                    <h3 className="text-base font-black text-slate-900">Edit Vendor Profile</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Manage your personal credentials.</p>
                  </div>

                  {editError && (
                    <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl font-medium border border-rose-200">{editError}</div>
                  )}

                  <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">Owner Full Name</label>
                        <Input
                          type="text"
                          value={editForm.ownerName}
                          onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })}
                          className="text-xs bg-white"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-700">Account Email</label>
                          {vendorData?.email && vendorData?.emailVerified && vendorData?.email.toLowerCase() === editForm.email.toLowerCase() ? (
                            <Badge variant="success" className="text-[10px] font-bold gap-1 py-0 px-2">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200">
                              Unverified
                            </Badge>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Input
                            type="email"
                            value={editForm.email}
                            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                            placeholder="vendor@example.com"
                            className="text-xs bg-white flex-1"
                          />
                          {(!vendorData?.emailVerified || vendorData?.email !== editForm.email) && editForm.email && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={handleSendVendorEmailOtp}
                              disabled={sendingEmailOtp}
                              className="text-xs font-bold h-9 px-3 rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50 shrink-0"
                            >
                              {sendingEmailOtp ? "Sending..." : "Verify (Optional)"}
                            </Button>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {vendorData?.emailVerified && vendorData?.email.toLowerCase() === editForm.email.toLowerCase()
                            ? "✓ Verified email can be used alongside your mobile number to sign in."
                            : "Optional: Verify your email to enable dual sign-in with email and password."}
                        </p>

                        {/* Email OTP Input if sent */}
                        {emailOtpSent && (
                          <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-2xl space-y-2 mt-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-blue-950">Enter 6-Digit Email Code</span>
                              {emailOtpDevCode && (
                                <span className="text-[10px] font-mono font-bold bg-blue-200 text-blue-900 px-1.5 py-0.5 rounded">
                                  Dev OTP: {emailOtpDevCode}
                                </span>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Input
                                type="text"
                                maxLength={6}
                                placeholder="e.g. 123456"
                                value={emailOtpCode}
                                onChange={(e) => setEmailOtpCode(e.target.value)}
                                className="text-xs bg-white border-blue-200 h-8 font-mono text-center"
                              />
                              <Button
                                type="button"
                                size="sm"
                                onClick={handleVerifyVendorEmailOtp}
                                disabled={verifyingEmailOtp || !emailOtpCode.trim()}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-8 px-3 rounded-xl shrink-0"
                              >
                                {verifyingEmailOtp ? "Verifying..." : "Confirm OTP"}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1 sm:col-span-2 pt-2 border-t border-slate-200/60">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-700">Registered Mobile Number</label>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={vendorData?.mobileVerified ? "success" : "warning"} className="text-[10px] font-bold gap-1 py-0 px-2">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {vendorData?.mobileVerified ? "Verified" : "Unverified"}
                            </Badge>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingPhone(!editingPhone);
                                setPhoneOtpSent(false);
                                setNewMobile("");
                                setPhoneOtpCode("");
                              }}
                              className="h-6 px-2 text-[11px] font-bold text-blue-700 hover:text-blue-800 hover:bg-blue-50"
                            >
                              {editingPhone ? "Cancel Change" : "Change Number"}
                            </Button>
                          </div>
                        </div>

                        {!editingPhone ? (
                          <Input
                            type="text"
                            disabled
                            value={vendorData?.mobile || ""}
                            className="text-xs bg-slate-100 border-slate-200 font-mono text-slate-600 cursor-not-allowed"
                          />
                        ) : (
                          <div className="space-y-2 p-3 bg-white border border-slate-200 rounded-2xl">
                            <div className="flex gap-2">
                              <Input
                                type="tel"
                                maxLength={10}
                                placeholder="Enter new 10-digit number"
                                value={newMobile}
                                onChange={(e) => setNewMobile(e.target.value)}
                                className="text-xs bg-white border-slate-300 flex-1 font-mono"
                              />
                              {!phoneOtpSent ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={handleSendVendorPhoneOtp}
                                  disabled={sendingPhoneOtp || newMobile.length !== 10}
                                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-9 px-3 rounded-xl shrink-0"
                                >
                                  {sendingPhoneOtp ? "Sending..." : "Send OTP"}
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={handleSendVendorPhoneOtp}
                                  disabled={sendingPhoneOtp}
                                  className="text-xs h-9 px-2 text-slate-600"
                                >
                                  Resend
                                </Button>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500">
                              A 6-digit OTP will be sent to verify your new mobile number. After change, you must use this verified number to log in.
                            </p>

                            {phoneOtpSent && (
                              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-blue-950">Enter Verification Code</span>
                                  {phoneOtpDevCode && (
                                    <span className="text-[10px] font-mono font-bold bg-blue-200 text-blue-900 px-1.5 py-0.5 rounded">
                                      Dev OTP: {phoneOtpDevCode}
                                    </span>
                                  )}
                                </div>
                                <div className="flex gap-2">
                                  <Input
                                    type="text"
                                    maxLength={6}
                                    placeholder="e.g. 123456"
                                    value={phoneOtpCode}
                                    onChange={(e) => setPhoneOtpCode(e.target.value)}
                                    className="text-xs bg-white border-blue-300 h-8 font-mono text-center"
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleVerifyVendorPhoneOtp}
                                    disabled={verifyingPhoneOtp || !phoneOtpCode.trim()}
                                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-8 px-3 rounded-xl shrink-0"
                                  >
                                    {verifyingPhoneOtp ? "Verifying..." : "Verify & Save"}
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Security & Password Section */}
                  <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-bold text-slate-500">Security & Password</p>
                        <h4 className="text-xs font-bold text-slate-800">Change Account Password</h4>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setShowVendorPassword(!showVendorPassword);
                          setVendorPasswordMsg({ type: "", text: "" });
                        }}
                        className="h-7 text-xs font-bold text-blue-700 hover:text-blue-800 hover:bg-blue-50 px-2.5"
                      >
                        {showVendorPassword ? "Hide" : "Change Password"}
                      </Button>
                    </div>

                    {showVendorPassword && (
                      <div className="space-y-3 pt-2">
                        {vendorPasswordMsg.text && (
                          <div
                            className={`p-2.5 rounded-xl text-xs font-semibold ${
                              vendorPasswordMsg.type === "error"
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            }`}
                          >
                            {vendorPasswordMsg.text}
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-600">Current Password</label>
                          <Input
                            type="password"
                            placeholder="••••••••"
                            value={vendorPasswords.currentPassword}
                            onChange={(e) => setVendorPasswords({ ...vendorPasswords, currentPassword: e.target.value })}
                            className="text-xs bg-white h-9"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-600">New Password</label>
                            <Input
                              type="password"
                              placeholder="At least 6 characters"
                              value={vendorPasswords.newPassword}
                              onChange={(e) => setVendorPasswords({ ...vendorPasswords, newPassword: e.target.value })}
                              className="text-xs bg-white h-9"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-600">Confirm New Password</label>
                            <Input
                              type="password"
                              placeholder="Re-enter new password"
                              value={vendorPasswords.confirmPassword}
                              onChange={(e) => setVendorPasswords({ ...vendorPasswords, confirmPassword: e.target.value })}
                              className="text-xs bg-white h-9"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleChangeVendorPassword}
                            disabled={changingVendorPassword}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-8 px-4 rounded-xl"
                          >
                            {changingVendorPassword ? "Updating..." : "Update Password"}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsEditing(false)}
                      className="text-xs font-bold h-9"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={savingShop}
                      className="bg-slate-900 text-white font-bold px-5 h-9 rounded-xl text-xs hover:bg-emerald-600 shadow-xs"
                    >
                      {savingShop ? "Saving Changes..." : "Save Profile Changes"}
                    </Button>
                  </div>

                  {/* Danger Zone: Delete Account */}
                  <div className="pt-6 border-t border-rose-200 space-y-3">
                    <p className="text-[10px] font-bold text-rose-600">Danger Zone</p>
                    <div className="p-4 bg-rose-50/60 border border-rose-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold text-rose-950">Delete Entire Vendor Account</p>
                        <p className="text-[10px] text-rose-700 mt-0.5">
                          Permanently purge your vendor credentials and records.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={handleDeleteAccount}
                        disabled={savingShop}
                        className="h-8 text-xs font-bold px-3 rounded-xl gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Entire Account</span>
                      </Button>
                    </div>
                  </div>
                </form>
              </Card>
            )}
          </div>
        ) : (
          <Card className="rounded-3xl border-slate-200/90 p-6 sm:p-8 shadow-sm bg-white">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 pb-6 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-700 font-mono font-bold text-xs px-3 py-1.5 rounded-lg">
                    Shop ID: {shop.shopId}
                    <button
                      onClick={handleCopyShopId}
                      title="Copy Shop ID"
                      className="text-blue-600 hover:text-blue-800 ml-1 cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 inline" /> : <Copy className="w-3.5 h-3.5 inline" />}
                    </button>
                  </span>
                  {copied && <span className="text-xs text-emerald-600 font-bold">Copied!</span>}
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tracking-tight">
                  {shop.shopName}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{shop.address}</span>
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => setIsEditing(!isEditing)}
                  className="gap-1.5 h-9 text-xs font-bold text-slate-700 hover:bg-slate-100 border-slate-200 rounded-xl"
                >
                  <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>{isEditing ? "Close Editor" : "Edit Shop Details"}</span>
                </Button>
              </div>
            </div>

            {/* Quick Details Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
              <div className="flex items-center gap-3 text-sm text-slate-700 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold">Contact</p>
                  <p className="font-semibold text-xs text-slate-800 font-mono">{shop.contactNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm text-slate-700 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold">Direct UPI Destination</p>
                  <p className="font-bold font-mono text-xs text-purple-900">{shop.upiId || "Not Configured"}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm text-slate-700 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold">GPS Coordinates</p>
                  <p className="font-semibold text-xs text-slate-800 font-mono">
                    {shop.latitude && shop.longitude
                      ? `${parseFloat(shop.latitude).toFixed(4)}, ${parseFloat(shop.longitude).toFixed(4)}`
                      : "Not set"}
                  </p>
                </div>
              </div>
            </div>

            {/* Inline Profile & Shop Editor */}
            {isEditing && (
              <form onSubmit={handleSaveShop} className="mt-6 pt-6 border-t border-slate-200 space-y-6">
                <div>
                  <h3 className="text-base font-black text-slate-900">Edit Vendor Profile & Shop Information</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Manage your personal credentials and public store settings.</p>
                </div>

                {editError && (
                  <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl font-medium border border-rose-200">{editError}</div>
                )}

                {/* Section A: Vendor Personal Info */}
                <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <p className="text-[10px] font-bold text-slate-500">1. Vendor Profile</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Owner Full Name</label>
                      <Input
                        type="text"
                        value={editForm.ownerName}
                        onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })}
                        className="text-xs bg-white"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">Account Email</label>
                        {vendorData?.email && vendorData?.emailVerified && vendorData?.email.toLowerCase() === editForm.email.toLowerCase() ? (
                          <Badge variant="success" className="text-[10px] font-bold gap-1 py-0 px-2">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200">
                            Unverified
                          </Badge>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Input
                          type="email"
                          value={editForm.email}
                          onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                          placeholder="vendor@example.com"
                          className="text-xs bg-white flex-1"
                        />
                        {(!vendorData?.emailVerified || vendorData?.email !== editForm.email) && editForm.email && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleSendVendorEmailOtp}
                            disabled={sendingEmailOtp}
                            className="text-xs font-bold h-9 px-3 rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50 shrink-0"
                          >
                            {sendingEmailOtp ? "Sending..." : "Verify (Optional)"}
                          </Button>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {vendorData?.emailVerified && vendorData?.email.toLowerCase() === editForm.email.toLowerCase()
                          ? "✓ Verified email can be used alongside your mobile number to sign in."
                          : "Optional: Verify your email to enable dual sign-in with email and password."}
                      </p>

                      {/* Email OTP Input if sent */}
                      {emailOtpSent && (
                        <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-2xl space-y-2 mt-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-blue-950">Enter 6-Digit Email Code</span>
                            {emailOtpDevCode && (
                              <span className="text-[10px] font-mono font-bold bg-blue-200 text-blue-900 px-1.5 py-0.5 rounded">
                                Dev OTP: {emailOtpDevCode}
                              </span>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <Input
                              type="text"
                              maxLength={6}
                              placeholder="e.g. 123456"
                              value={emailOtpCode}
                              onChange={(e) => setEmailOtpCode(e.target.value)}
                              className="text-xs bg-white border-blue-200 h-8 font-mono text-center"
                            />
                            <Button
                              type="button"
                              size="sm"
                              onClick={handleVerifyVendorEmailOtp}
                              disabled={verifyingEmailOtp || !emailOtpCode.trim()}
                              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-8 px-3 rounded-xl shrink-0"
                            >
                              {verifyingEmailOtp ? "Verifying..." : "Confirm OTP"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 sm:col-span-2 pt-2 border-t border-slate-200/60">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">Registered Mobile Number</label>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={vendorData?.mobileVerified ? "success" : "warning"} className="text-[10px] font-bold gap-1 py-0 px-2">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {vendorData?.mobileVerified ? "Verified" : "Unverified"}
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingPhone(!editingPhone);
                              setPhoneOtpSent(false);
                              setNewMobile("");
                              setPhoneOtpCode("");
                            }}
                            className="h-6 px-2 text-[11px] font-bold text-blue-700 hover:text-blue-800 hover:bg-blue-50"
                          >
                            {editingPhone ? "Cancel Change" : "Change Number"}
                          </Button>
                        </div>
                      </div>

                      {!editingPhone ? (
                        <Input
                          type="text"
                          disabled
                          value={vendorData?.mobile || ""}
                          className="text-xs bg-slate-100 border-slate-200 font-mono text-slate-600 cursor-not-allowed"
                        />
                      ) : (
                        <div className="space-y-2 p-3 bg-white border border-slate-200 rounded-2xl">
                          <div className="flex gap-2">
                            <Input
                              type="tel"
                              maxLength={10}
                              placeholder="Enter new 10-digit number"
                              value={newMobile}
                              onChange={(e) => setNewMobile(e.target.value)}
                              className="text-xs bg-white border-slate-300 flex-1 font-mono"
                            />
                            {!phoneOtpSent ? (
                              <Button
                                type="button"
                                size="sm"
                                onClick={handleSendVendorPhoneOtp}
                                disabled={sendingPhoneOtp || newMobile.length !== 10}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-9 px-3 rounded-xl shrink-0"
                              >
                                {sendingPhoneOtp ? "Sending..." : "Send OTP"}
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={handleSendVendorPhoneOtp}
                                disabled={sendingPhoneOtp}
                                className="text-xs h-9 px-2 text-slate-600"
                              >
                                Resend
                              </Button>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500">
                            A 6-digit OTP will be sent to verify your new mobile number. After change, you must use this verified number to log in.
                          </p>

                          {phoneOtpSent && (
                            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-blue-950">Enter Verification Code</span>
                                {phoneOtpDevCode && (
                                  <span className="text-[10px] font-mono font-bold bg-blue-200 text-blue-900 px-1.5 py-0.5 rounded">
                                    Dev OTP: {phoneOtpDevCode}
                                  </span>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Input
                                  type="text"
                                  maxLength={6}
                                  placeholder="e.g. 123456"
                                  value={phoneOtpCode}
                                  onChange={(e) => setPhoneOtpCode(e.target.value)}
                                  className="text-xs bg-white border-blue-300 h-8 font-mono text-center"
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={handleVerifyVendorPhoneOtp}
                                  disabled={verifyingPhoneOtp || !phoneOtpCode.trim()}
                                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-8 px-3 rounded-xl shrink-0"
                                >
                                  {verifyingPhoneOtp ? "Verifying..." : "Verify & Save"}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Section B: Shop Details */}
                <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <p className="text-[10px] font-bold text-slate-500">2. Registered Shop Profile</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-xs font-bold text-slate-700">Store / Shop Name</label>
                      <Input
                        type="text"
                        value={editForm.shopName}
                        onChange={(e) => setEditForm({ ...editForm, shopName: e.target.value })}
                        className="text-xs bg-white"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Shop Reg / Number (Optional)</label>
                      <Input
                        type="text"
                        value={editForm.shopNumber}
                        onChange={(e) => setEditForm({ ...editForm, shopNumber: e.target.value })}
                        placeholder="e.g. SHOP-123"
                        className="text-xs bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Public Contact Number</label>
                      <Input
                        type="text"
                        value={editForm.contactNumber}
                        onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })}
                        className="text-xs bg-white"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Direct Merchant UPI ID</label>
                      <Input
                        type="text"
                        value={editForm.upiId}
                        onChange={(e) => setEditForm({ ...editForm, upiId: e.target.value })}
                        placeholder="merchant@okhdfcbank"
                        className="text-xs font-mono bg-white"
                        required
                      />
                      <p className="text-[10px] text-slate-400">Where customer UPI payments are directly transferred.</p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700">Store Address & Neighborhood</label>
                      <button
                        type="button"
                        onClick={handleDetectShopLocation}
                        disabled={detectingGps}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{detectingGps ? "Detecting GPS & Address..." : "Detect GPS & Auto-Fill Address"}</span>
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      placeholder="Street address, landmark, area, city, pincode"
                      required
                    />
                    <p className="text-[10px] text-slate-400">
                      Physical address is auto-filled when GPS is detected, and remains fully editable.
                    </p>
                    {gpsSuccessMsg && (
                      <p className="text-[11px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                        {gpsSuccessMsg}
                      </p>
                    )}
                    {suggestedShopAddress && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-amber-950">
                            Suggested address from GPS (current address kept):
                          </p>
                          <p className="text-amber-900 leading-relaxed break-words">
                            {suggestedShopAddress}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleApplySuggestedShopAddress}
                            className="h-8 px-3 rounded-full text-xs font-semibold bg-[var(--commerce-green)] hover:bg-[var(--commerce-green-hover)] text-white"
                          >
                            Use suggested address
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setSuggestedShopAddress("")}
                            className="h-8 px-3 rounded-full text-xs font-semibold border-amber-300 text-amber-900 hover:bg-amber-100"
                          >
                            Keep current
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">GPS Latitude</label>
                      <Input
                        type="number"
                        step="any"
                        value={editForm.latitude}
                        onChange={(e) => setEditForm({ ...editForm, latitude: e.target.value })}
                        className="text-xs bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">GPS Longitude</label>
                      <Input
                        type="number"
                        step="any"
                        value={editForm.longitude}
                        onChange={(e) => setEditForm({ ...editForm, longitude: e.target.value })}
                        className="text-xs bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Section C: Security & Password */}
                <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold text-slate-500">3. Security & Password</p>
                      <h4 className="text-xs font-bold text-slate-800">Change Account Password</h4>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setShowVendorPassword(!showVendorPassword);
                        setVendorPasswordMsg({ type: "", text: "" });
                      }}
                      className="h-7 text-xs font-bold text-blue-700 hover:text-blue-800 hover:bg-blue-50 px-2.5"
                    >
                      {showVendorPassword ? "Hide" : "Change Password"}
                    </Button>
                  </div>

                  {showVendorPassword && (
                    <div className="space-y-3 pt-2">
                      {vendorPasswordMsg.text && (
                        <div
                          className={`p-2.5 rounded-xl text-xs font-semibold ${
                            vendorPasswordMsg.type === "error"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {vendorPasswordMsg.text}
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-600">Current Password</label>
                        <Input
                          type="password"
                          placeholder="••••••••"
                          value={vendorPasswords.currentPassword}
                          onChange={(e) => setVendorPasswords({ ...vendorPasswords, currentPassword: e.target.value })}
                          className="text-xs bg-white h-9"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-600">New Password</label>
                          <Input
                            type="password"
                            placeholder="At least 6 characters"
                            value={vendorPasswords.newPassword}
                            onChange={(e) => setVendorPasswords({ ...vendorPasswords, newPassword: e.target.value })}
                            className="text-xs bg-white h-9"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-600">Confirm New Password</label>
                          <Input
                            type="password"
                            placeholder="Re-enter new password"
                            value={vendorPasswords.confirmPassword}
                            onChange={(e) => setVendorPasswords({ ...vendorPasswords, confirmPassword: e.target.value })}
                            className="text-xs bg-white h-9"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleChangeVendorPassword}
                          disabled={changingVendorPassword}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-8 px-4 rounded-xl"
                        >
                          {changingVendorPassword ? "Updating..." : "Update Password"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditing(false)}
                    className="text-xs font-bold h-9"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={savingShop}
                    className="bg-slate-900 text-white font-bold px-5 h-9 rounded-xl text-xs hover:bg-emerald-600 shadow-xs"
                  >
                    {savingShop ? "Saving Changes..." : "Save Profile & Shop Changes"}
                  </Button>
                </div>

                {/* Section C: Danger Zone */}
                <div className="pt-6 border-t border-rose-200 space-y-3">
                  <p className="text-[10px] font-bold text-rose-600">Danger Zone</p>
                  <div className="p-4 bg-rose-50/60 border border-rose-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold text-rose-950">Delete Registered Shop</p>
                      <p className="text-[10px] text-rose-700 mt-0.5">
                        Permanently delete this shop and all its catalog products, categories, and past orders.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleDeleteShop}
                      disabled={savingShop}
                      className="border-rose-300 text-rose-700 hover:bg-rose-100 text-xs font-bold h-8 px-3 rounded-xl gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Shop</span>
                    </Button>
                  </div>

                  <div className="p-4 bg-rose-50/60 border border-rose-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold text-rose-950">Delete Entire Vendor Account</p>
                      <p className="text-[10px] text-rose-700 mt-0.5">
                        Permanently purge your vendor credentials, registered shop, and all records.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={handleDeleteAccount}
                      disabled={savingShop}
                      className="text-xs font-bold h-8 px-3 rounded-xl gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Entire Account</span>
                    </Button>
                  </div>
                </div>
              </form>
            )}
          </Card>
        )}

        {/* ================= SECTION 1: RETAILLET HERO METRIC CARDS ================= */}
        {shop && (
          <div className="space-y-6">
            {/* Top 4 Editorial Hero Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* Card 1: Obsidian (Today's Sales) */}
              <div className="retaillet-card-orange dashboard-kpi rounded-2xl p-5 sm:p-6 text-white flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="inline-flex items-center text-xs font-medium bg-white/15 px-2.5 py-0.5 rounded-full text-white">
                    Today
                  </span>
                </div>
                <div className="mt-5">
                  <p className="text-xs font-medium text-white/80">Today's sales</p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1 num-tabular">
                    ₹{parseFloat(sales.today || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </h3>
                  <p className="text-xs text-white/75 mt-1">
                    {sales.todayOrdersCount} verified order{sales.todayOrdersCount === 1 ? "" : "s"} today
                  </p>
                </div>
              </div>

              {/* Card 2: Slate (Active Counter Pickups) */}
              <div className="retaillet-card-navy dashboard-kpi rounded-2xl p-5 sm:p-6 text-white flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-slate-100 shrink-0 border border-white/10">
                    <Repeat className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="inline-flex items-center text-xs font-medium bg-amber-500/25 text-amber-100 px-2.5 py-0.5 rounded-full border border-amber-400/25">
                    Pending
                  </span>
                </div>
                <div className="mt-5">
                  <p className="text-xs font-medium text-slate-300">Active counter pickups</p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1 num-tabular">
                    {orderStatus.awaitingPickupCount || 0}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    {orderStatus.pendingPaymentCount > 0
                      ? `${orderStatus.pendingPaymentCount} UPI verification pending`
                      : "Ready at counter for pickup"}
                  </p>
                </div>
              </div>

              {/* Card 3: Deep Forest (Monthly Revenue) */}
              <div className="retaillet-card-teal dashboard-kpi rounded-2xl p-5 sm:p-6 text-white flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
                    <Gift className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="inline-flex items-center text-xs font-medium bg-white/15 px-2.5 py-0.5 rounded-full text-white">
                    30 days
                  </span>
                </div>
                <div className="mt-5">
                  <p className="text-xs font-medium text-white/80">Monthly revenue</p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1 num-tabular">
                    ₹{parseFloat(sales.monthly || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </h3>
                  <p className="text-xs text-white/75 mt-1">
                    Rolling 30 days verified turnover
                  </p>
                </div>
              </div>

              {/* Card 4: Forest Emerald (Verified Settlements) */}
              <div className="retaillet-card-blue dashboard-kpi rounded-2xl p-5 sm:p-6 text-white flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="inline-flex items-center text-xs font-medium bg-white/15 px-2.5 py-0.5 rounded-full text-white">
                    Lifetime
                  </span>
                </div>
                <div className="mt-5">
                  <p className="text-xs font-medium text-white/80">Verified settlements</p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1 num-tabular">
                    ₹{parseFloat(sales.total || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </h3>
                  <p className="text-xs text-white/75 mt-1">
                    {orderStatus.totalVerifiedOrders || 0} lifetime completed sales
                  </p>
                </div>
              </div>
            </div>

            {/* ================= SECONDARY CLEAN METRIC CARDS (honest captions) ================= */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* Sub-Card 1: Profit */}
              <div className="surface-card-interactive rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-display text-xl font-bold text-[var(--foreground)] num-tabular">
                      ₹{parseFloat(sales.todayProfit || 0).toFixed(2)}
                    </h4>
                    <p className="text-xs font-medium text-[var(--muted-foreground)] mt-0.5">Today profit</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[var(--commerce-green-soft)] text-[var(--commerce-green-deep)] flex items-center justify-center">
                    <Layers className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                  <span className="text-[var(--muted-foreground)] font-medium">
                    Verified today
                  </span>
                  <Link to="/vendor/orders" className="text-[var(--commerce-green-deep)] hover:underline font-semibold">
                    View orders
                  </Link>
                </div>
              </div>

              {/* Sub-Card 2: Pending Invoices / UPI Due */}
              <div className="surface-card-interactive rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-display text-xl font-bold text-[var(--foreground)] num-tabular">
                      {orderStatus.pendingPaymentCount} Pending
                    </h4>
                    <p className="text-xs font-medium text-[var(--muted-foreground)] mt-0.5">Awaiting UPI verification</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                    <Clock className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                  <span className="text-[var(--muted-foreground)] font-medium">
                    Manual check required
                  </span>
                  <Link to="/vendor/orders" className="text-[var(--commerce-green-deep)] hover:underline font-semibold">
                    Review
                  </Link>
                </div>
              </div>

              {/* Sub-Card 3: Total Expenses / Inventory Cost */}
              <div className="surface-card-interactive rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-display text-xl font-bold text-[var(--foreground)] num-tabular">
                      ₹{Math.max(0, parseFloat(sales.today || 0) - parseFloat(sales.todayProfit || 0)).toFixed(2)}
                    </h4>
                    <p className="text-xs font-medium text-[var(--muted-foreground)] mt-0.5">Estimated goods cost</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[var(--secondary)] text-[var(--foreground)] flex items-center justify-center">
                    <DollarSign className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                  <span className="text-[var(--muted-foreground)] font-medium">
                    Estimated cost basis
                  </span>
                  <Link to="/vendor/products" className="text-[var(--commerce-green-deep)] hover:underline font-semibold">
                    Products
                  </Link>
                </div>
              </div>

              {/* Sub-Card 4: Walk-in Counter Sales */}
              <div className="surface-card-interactive rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-display text-xl font-bold text-[var(--foreground)] num-tabular">
                      ₹{parseFloat(channels.walkInAmount || 0).toFixed(2)}
                    </h4>
                    <p className="text-xs font-medium text-[var(--muted-foreground)] mt-0.5">Walk-in counter ({channels.walkInCount})</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[var(--secondary)] text-[var(--foreground)] flex items-center justify-center">
                    <Store className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                  <span className="text-[var(--muted-foreground)] font-medium num-tabular">
                    Online: ₹{parseFloat(channels.onlineAmount || 0).toFixed(2)}
                  </span>
                  <Link to="/vendor/pos" className="text-[var(--commerce-green-deep)] hover:underline font-semibold">
                    POS
                  </Link>
                </div>
              </div>
            </div>

            {/* ================= ANALYTICS & OVERVIEW ================= */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Left 2 Cols: Sales & Purchase Chart */}
              <div className="lg:col-span-2 bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-xs flex flex-col justify-between">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[var(--commerce-green-soft)] text-[var(--commerce-green-deep)] flex items-center justify-center">
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="font-display font-bold text-[var(--foreground)] text-sm tracking-tight">Sales & turnover</h4>
                      <p className="text-xs text-[var(--muted-foreground)]">Comparing store sales across cycles</p>
                    </div>
                  </div>

                  {/* Timeframe Chips: 1D, 1W, 1M, 3M, 6M, 1Y */}
                  <div className="flex items-center gap-1 bg-[var(--secondary)] p-1 rounded-full border border-[var(--border)] text-xs font-semibold">
                    {["1D", "1W", "1M", "3M", "6M", "1Y"].map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setChartTimeframe(tf)}
                        className={`px-2.5 py-1 rounded-full text-xs transition-colors cursor-pointer font-semibold ${
                          chartTimeframe === tf
                            ? "bg-[var(--commerce-green)] text-white shadow-xs"
                            : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                        }`}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Honest real-data summary (replaces fabricated 12-month placeholder bars) */}
                <div className="mt-6 pt-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-semibold">
                    <span className="text-slate-700">Gross sales: <strong className="num-tabular text-slate-900">₹{parseFloat(sales.total || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong></span>
                    <span className="text-slate-600">Gross profit: <strong className="num-tabular text-emerald-700">₹{parseFloat(sales.totalProfit || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong></span>
                  </div>
                  {parseFloat(sales.total || 0) > 0 ? (
                    <div className="space-y-3" aria-label="Sales and profit comparison">
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-slate-600">
                          <span>Gross sales</span>
                          <span className="num-tabular font-medium">100%</span>
                        </div>
                        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full w-full rounded-full bg-orange-600 origin-left transition-transform duration-300" style={{ transform: "scaleX(1)" }} />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-slate-600">
                          <span>Gross profit margin</span>
                          <span className="num-tabular font-medium">
                            {Math.max(0, Math.min(100, Math.round((parseFloat(sales.totalProfit || 0) / parseFloat(sales.total || 1)) * 100)))}%
                          </span>
                        </div>
                        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full w-full rounded-full bg-emerald-600 origin-left transition-transform duration-300"
                            style={{
                              transform: `scaleX(${Math.max(0, Math.min(1, parseFloat(sales.totalProfit || 0) / parseFloat(sales.total || 1)))})`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-6 text-center text-xs text-slate-600">
                      No verified sales in this period yet. Confirmed UPI orders and walk-in counter bills will show up here.
                    </div>
                  )}
                </div>
              </div>

              {/* Right 1 Col: Overall Information */}
              <div className="bg-[var(--card)] rounded-2xl p-6 border border-[var(--border)] shadow-xs flex flex-col justify-between space-y-6">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm tracking-tight flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-orange-600" aria-hidden="true" /> Shop totals
                  </h4>
                  <div className="grid grid-cols-3 gap-2.5 mt-4 text-center">
                    <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-xs font-medium text-slate-600">Categories</p>
                      <p className="text-base font-bold text-slate-900 mt-1 num-tabular">{inventory.totalCategories}</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-xs font-medium text-slate-600">Products</p>
                      <p className="text-base font-bold text-slate-900 mt-1 num-tabular">{inventory.totalProducts}</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-xs font-medium text-slate-600">Orders</p>
                      <p className="text-base font-bold text-slate-900 mt-1 num-tabular">{orderStatus.totalVerifiedOrders}</p>
                    </div>
                  </div>
                </div>

                {/* Honest Order Queue Breakdown (replaces fake 75% / 25% donut) */}
                {(() => {
                  const verifiedCount = Number(orderStatus.totalVerifiedOrders || 0);
                  const pickupCount = Number(orderStatus.awaitingPickupCount || 0);
                  const pendingUpiCount = Number(orderStatus.pendingPaymentCount || 0);
                  const totalTracked = verifiedCount + pickupCount + pendingUpiCount;
                  const verifiedPct = totalTracked > 0 ? Math.round((verifiedCount / totalTracked) * 100) : 0;
                  const openPct = totalTracked > 0 ? 100 - verifiedPct : 0;
                  return (
                    <div className="pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-3">
                        <h5 className="font-bold text-slate-800 text-xs">Order status split</h5>
                        <Badge variant="outline" className="text-[11px] font-medium">Live</Badge>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="relative w-20 h-20 shrink-0">
                          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                            <path
                              className="text-slate-100"
                              strokeWidth="4"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                            <path
                              className="text-orange-500"
                              strokeDasharray={`${verifiedPct}, 100`}
                              strokeWidth="4"
                              strokeLinecap="round"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                            <path
                              className="text-teal-500"
                              strokeDasharray={`${openPct}, 100`}
                              strokeDashoffset={`-${verifiedPct}`}
                              strokeWidth="4"
                              strokeLinecap="round"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-[11px] font-bold text-slate-800 num-tabular">{totalTracked}</span>
                          </div>
                        </div>

                        <div className="space-y-2 text-xs flex-1">
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-slate-600">
                              <span className="w-2 h-2 rounded-full bg-orange-500" aria-hidden="true" />
                              <span>Verified</span>
                            </span>
                            <span className="font-semibold text-slate-900 num-tabular">{verifiedCount}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-slate-600">
                              <span className="w-2 h-2 rounded-full bg-teal-500" aria-hidden="true" />
                              <span>Open / pending</span>
                            </span>
                            <span className="font-semibold text-slate-900 num-tabular">{pickupCount + pendingUpiCount}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* Section 2: Action Control Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Products & Inventory Card */}
          <Link
            to="/vendor/products"
            className="group"
          >
            <motion.div whileHover={{ y: -5 }} transition={{ duration: 0.2 }} className="h-full">
              <Card className="h-full rounded-2xl border-slate-200/90 hover:border-blue-400 hover:shadow-lg transition flex flex-col justify-between p-5 bg-white">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                      <Box className="w-5 h-5" />
                    </div>
                    <Badge variant="secondary" className="font-bold text-[11px] bg-blue-50 text-blue-700">
                      {inventory.totalProducts} items
                    </Badge>
                  </div>
                  <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition text-sm">
                    Products & Inventory
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Add products, set cost/selling prices, and update stock counts.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-blue-600">
                  <span>Manage Products</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </div>
              </Card>
            </motion.div>
          </Link>

          {/* Categories Card */}
          <Link
            to="/vendor/categories"
            className="group"
          >
            <motion.div whileHover={{ y: -5 }} transition={{ duration: 0.2 }} className="h-full">
              <Card className="h-full rounded-2xl border-slate-200/90 hover:border-indigo-400 hover:shadow-lg transition flex flex-col justify-between p-5 bg-white">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <List className="w-5 h-5" />
                    </div>
                    <Badge variant="secondary" className="font-bold text-[11px] bg-indigo-50 text-indigo-700">
                      {inventory.totalCategories} categories
                    </Badge>
                  </div>
                  <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition text-sm">
                    Categories
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Organize products into shop-specific categories.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-indigo-600">
                  <span>Manage Categories</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </div>
              </Card>
            </motion.div>
          </Link>

          {/* Incoming Orders Card */}
          <Link
            to="/vendor/orders"
            className="group"
          >
            <motion.div whileHover={{ y: -5 }} transition={{ duration: 0.2 }} className="h-full">
              <Card className="h-full rounded-2xl border-slate-200/90 hover:border-emerald-400 hover:shadow-lg transition flex flex-col justify-between p-5 bg-white">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <Badge
                      variant={orderStatus.awaitingPickupCount > 0 ? "warning" : "success"}
                      className="font-bold text-[11px]"
                    >
                      {orderStatus.awaitingPickupCount} ready for pickup
                    </Badge>
                  </div>
                  <h4 className="font-bold text-slate-900 group-hover:text-emerald-600 transition text-sm">
                    Incoming Orders & Pickups
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Verify customer direct UPI payments and match pickup IDs.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-600">
                  <span>View Order Queue</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </div>
              </Card>
            </motion.div>
          </Link>

          {/* Walk-in POS Billing Card */}
          <Link
            to="/vendor/pos"
            className="group"
          >
            <motion.div whileHover={{ y: -5 }} transition={{ duration: 0.2 }} className="h-full">
              <Card className="h-full rounded-2xl border-slate-200/90 hover:border-purple-400 hover:shadow-lg transition flex flex-col justify-between p-5 bg-white">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                      <DollarSign className="w-5 h-5" />
                    </div>
                    <Badge variant="purple" className="font-bold text-[11px]">
                      Quick POS
                    </Badge>
                  </div>
                  <h4 className="font-bold text-slate-900 group-hover:text-purple-600 transition text-sm">
                    Walk-in POS Billing
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Point of sale counter terminal with instant receipt printing.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-purple-600">
                  <span>Open POS Counter</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </div>
              </Card>
            </motion.div>
          </Link>
        </div>

        {/* Section 3: Recent Verified Sales Activity */}
        {recentSales.length > 0 && (
          <Card className="rounded-3xl border-slate-200/90 shadow-sm bg-white overflow-hidden">
            <CardHeader className="border-b border-slate-100 p-5 sm:p-6 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-600" />
                  <span>Recent Sales Transactions</span>
                </CardTitle>
                <CardDescription className="text-xs text-slate-400 mt-0.5">
                  Latest verified purchases and in-store walk-in orders
                </CardDescription>
              </div>
              <Button
                variant="link"
                size="sm"
                onClick={() => navigate("/vendor/orders")}
                className="text-xs font-bold text-blue-600 hover:text-blue-700"
              >
                View all orders
              </Button>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-slate-100 text-[10px] text-slate-400">
                      <TableHead className="py-3 px-6 font-bold">Order / Pickup ID</TableHead>
                      <TableHead className="py-3 px-4 font-bold">Channel</TableHead>
                      <TableHead className="py-3 px-4 font-bold">Customer</TableHead>
                      <TableHead className="py-3 px-4 font-bold">Items</TableHead>
                      <TableHead className="py-3 px-4 text-right font-bold">Amount</TableHead>
                      <TableHead className="py-3 px-6 text-right font-bold">Bill</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-slate-100 text-xs">
                    {recentSales.map((s) => (
                      <TableRow key={s.id} className="hover:bg-slate-50/70 transition">
                        <TableCell className="py-3.5 px-6 font-medium">
                          <span className="font-bold text-slate-900">{s.orderNumber}</span>
                          {s.pickupId && (
                            <span className="ml-2 text-[10px] font-mono bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded font-bold border border-emerald-200/60 inline-block">
                              {s.pickupId}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 px-4">
                          <Badge
                            variant={s.orderType === "ONLINE" ? "secondary" : "purple"}
                            className="text-[10px] font-bold py-0.5 px-2"
                          >
                            {s.orderType === "ONLINE" ? "Online" : "Walk-in"}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-slate-600 font-mono text-[11px]">
                          {s.customerMobile}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-slate-600">
                          <span className="bg-slate-100 px-2 py-0.5 rounded text-[11px] font-medium">
                            {s.itemCount} items
                          </span>
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-right font-black text-slate-900">
                          ₹{parseFloat(s.totalAmount || 0).toFixed(2)}
                        </TableCell>
                        <TableCell className="py-3.5 px-6 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate("/vendor/orders")}
                            className="h-8 px-2.5 text-xs font-bold text-slate-700 hover:text-slate-900 border-slate-200 rounded-lg gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5 text-slate-500" />
                            <span>Receipt</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
        {/* Bill Receipt Modal if opened */}
        {activeBill && (
          <BillModal bill={activeBill} onClose={() => setActiveBill(null)} />
        )}

        {/* Report Issue Modal */}
        <ReportIssueModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          shopId={shop?.id}
          shopName={shop?.shopName}
        />
      </div>
    </PortalLayout>
  );
}

export default VendorDashboard;
