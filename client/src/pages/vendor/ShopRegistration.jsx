import React, { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Store,
  Navigation,
  Pencil,
} from "lucide-react";
import { createShop, getMyShop, reverseGeocode } from "../../services/shopService";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Card } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Alert, AlertDescription } from "../../components/ui/alert";
import ShopFlowRoleLogo from "../../components/ShopFlowRoleLogo";

function ShopRegistration() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    shopName: "",
    contactNumber: "",
    address: "",
    shopNumber: "",
    latitude: "",
    longitude: "",
    upiId: "",
  });

  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [locSuccess, setLocSuccess] = useState(false);
  const [addressDetected, setAddressDetected] = useState(false);
  const [suggestedAddress, setSuggestedAddress] = useState("");
  const addressRef = useRef("");

  useEffect(() => {
    addressRef.current = formData.address;
  }, [formData.address]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    if (!token || role !== "VENDOR") {
      navigate("/vendor/login");
      return;
    }

    // If vendor already has shop, redirect to dashboard
    getMyShop()
      .then((res) => {
        if (res.hasShop && res.shop) {
          navigate("/vendor/dashboard");
        }
      })
      .catch(() => {});

    // Pre-fill contact number with vendor's registered mobile
    try {
      const cached = localStorage.getItem("user");
      if (cached) {
        const u = JSON.parse(cached);
        if (u.mobile) {
          setFormData((p) => ({ ...p, contactNumber: u.mobile }));
        }
      }
    } catch {
      // ignore
    }
  }, [navigate]);

  const handleChange = (e) => {
    setErrorMsg("");
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  // Detect GPS coordinates via browser Geolocation API & suggest/fill physical address safely
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg("Geolocation is not supported by your browser.");
      return;
    }

    setLocating(true);
    setErrorMsg("");
    setLocSuccess(false);
    setAddressDetected(false);
    setSuggestedAddress("");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);

        // Immediately save detected coordinates without overwriting an existing address
        setFormData((prev) => ({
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
        } finally {
          const currentAddress = (addressRef.current || "").trim();
          if (!currentAddress) {
            setFormData((prev) => ({
              ...prev,
              address: finalAddress,
            }));
            setAddressDetected(true);
            setSuggestedAddress("");
          } else if (currentAddress.toLowerCase() !== finalAddress.toLowerCase()) {
            setSuggestedAddress(finalAddress);
            setAddressDetected(false);
          } else {
            setAddressDetected(true);
            setSuggestedAddress("");
          }
          setLocSuccess(true);
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        setErrorMsg(
          "Could not detect location: " + (err.message || "Permission denied. You can enter coordinates and address manually.")
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleApplySuggestedAddress = () => {
    if (!suggestedAddress) return;
    setFormData((prev) => ({
      ...prev,
      address: suggestedAddress,
    }));
    setAddressDetected(true);
    setSuggestedAddress("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.shopName.trim()) {
      setErrorMsg("Please enter your Shop Name.");
      return;
    }
    if (!formData.contactNumber.trim()) {
      setErrorMsg("Please enter a shop contact number.");
      return;
    }
    if (!formData.address.trim()) {
      setErrorMsg("Please enter the physical shop address.");
      return;
    }
    if (!formData.upiId.trim()) {
      setErrorMsg("Please enter your Shop UPI ID. It is mandatory for receiving customer direct payments.");
      return;
    }
    if (!/^[\w.\-_]{2,256}@[a-zA-Z0-9.\-_]{2,64}$/.test(formData.upiId.trim())) {
      setErrorMsg("Please enter a valid UPI ID (e.g., yourshop@okhdfcbank or 9876543210@paytm).");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg("");

      const res = await createShop({
        shopName: formData.shopName.trim(),
        contactNumber: formData.contactNumber.trim(),
        address: formData.address.trim(),
        shopNumber: formData.shopNumber.trim() || undefined,
        latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
        longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
        upiId: formData.upiId.trim(),
      });

      localStorage.setItem("shop", JSON.stringify(res.shop));
      navigate("/vendor/dashboard");
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || err.message || "Failed to register shop."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 font-sans">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Navigation / Header */}
        <div className="flex items-center justify-between">
          <ShopFlowRoleLogo
            role="VENDOR"
            isDirty={Object.values(formData).some((v) => !!v)}
            customWarningMessage="You have entered shop registration details that are not yet submitted. Do you want to leave without saving? Click Cancel to stay."
          />
          <Link
            to="/vendor/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>

        {/* Registration Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="rounded-3xl border-slate-200/90 shadow-sm p-6 sm:p-10 bg-white">
          <div className="mb-6 space-y-2">
            <Badge variant="secondary" className="text-[10px] font-bold py-0.5 px-2 bg-blue-50 text-blue-700 border-blue-200">
              Merchant Onboarding
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <Store className="w-7 h-7 text-blue-600" />
              <span>Register Your Shop</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Provide your physical shop details to begin publishing products, setting up inventory, and receiving verified customer counter pickups.
            </p>
          </div>

          {errorMsg && (
            <Alert variant="destructive" className="mb-6 py-2.5 text-xs font-medium">
              <AlertDescription className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>{errorMsg}</span>
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                Shop Name <span className="text-rose-500">*</span>
              </label>
              <Input
                name="shopName"
                placeholder="e.g. Metro Supermarket, Sharma Sweets"
                value={formData.shopName}
                onChange={handleChange}
                className="text-xs h-10"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Shop Contact Number <span className="text-rose-500">*</span>
                </label>
                <Input
                  name="contactNumber"
                  type="tel"
                  placeholder="10-digit mobile number"
                  value={formData.contactNumber}
                  onChange={handleChange}
                  className="text-xs h-10"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Unit / Shop Number (Optional)
                </label>
                <Input
                  name="shopNumber"
                  placeholder="e.g. Shop #12, Ground Floor"
                  value={formData.shopNumber}
                  onChange={handleChange}
                  className="text-xs h-10"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">
                  Physical Shop Address <span className="text-rose-500">*</span>
                </label>
                {locating && (
                  <span className="text-[11px] font-bold text-blue-600 flex items-center gap-1.5 animate-pulse bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    <MapPin className="w-3.5 h-3.5 animate-bounce" />
                    <span>Detecting GPS & resolving address...</span>
                  </span>
                )}
                {addressDetected && !locating && (
                  <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Auto-filled from GPS (Editable)</span>
                  </span>
                )}
              </div>
              <textarea
                name="address"
                rows={3}
                placeholder="Street address, landmark, area, city, pincode (Auto-filled on GPS detect or enter manually)"
                value={formData.address}
                onChange={handleChange}
                className={`w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                  addressDetected ? "bg-emerald-50/20 border-emerald-300" : "bg-white border-slate-300"
                }`}
                required
              />
              <p className="text-xs text-slate-600 flex items-start gap-1.5">
                <Pencil className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
                <span><strong>Editable:</strong> GPS fills this address automatically. You can edit it to add your shop number, floor, or landmark.</span>
              </p>
            </div>

            {/* GPS Location Section */}
            <div className="p-4 bg-slate-50/70 border border-slate-200/90 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-blue-600" />
                    <span>GPS Location & Physical Address</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Click detect to automatically capture your GPS coordinates and fill in your physical shop address.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDetectLocation}
                  disabled={locating}
                  className="h-9 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 border-0 rounded-xl gap-2 shadow-sm cursor-pointer"
                >
                  <MapPin className="w-4 h-4" />
                  <span>{locating ? "Detecting Location & Address..." : "Detect Current GPS & Address"}</span>
                </Button>
              </div>

              {locSuccess && (
                <div className="flex items-start gap-2 text-xs text-emerald-800 font-semibold bg-emerald-50 border border-emerald-200 p-3 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-bold">
                      {suggestedAddress
                        ? "GPS coordinates updated — existing address kept."
                        : "GPS coordinates and address captured."}
                    </p>
                    <p className="text-[11px] text-emerald-700 font-normal">
                      Latitude: <strong className="font-mono">{formData.latitude}</strong>, Longitude: <strong className="font-mono">{formData.longitude}</strong>.
                    </p>
                    {!suggestedAddress && (
                      <p className="text-[11px] text-emerald-800 font-medium">
                        Your physical address is ready in the box above. You can edit or add landmark details anytime.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {suggestedAddress && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5 text-xs">
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-950">
                      Suggested address from GPS (your current address was kept):
                    </p>
                    <p className="text-amber-900 leading-relaxed break-words">
                      {suggestedAddress}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleApplySuggestedAddress}
                      className="h-8 px-3 rounded-full text-xs font-semibold bg-[var(--commerce-green)] hover:bg-[var(--commerce-green-hover)] text-white"
                    >
                      Use suggested address
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSuggestedAddress("")}
                      className="h-8 px-3 rounded-full text-xs font-semibold border-amber-300 text-amber-900 hover:bg-amber-100"
                    >
                      Keep current
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500">
                    Latitude
                  </label>
                  <Input
                    type="number"
                    step="any"
                    name="latitude"
                    placeholder="e.g. 28.6139"
                    value={formData.latitude}
                    onChange={handleChange}
                    className="text-xs bg-white h-9"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500">
                    Longitude
                  </label>
                  <Input
                    type="number"
                    step="any"
                    name="longitude"
                    placeholder="e.g. 77.2090"
                    value={formData.longitude}
                    onChange={handleChange}
                    className="text-xs bg-white h-9"
                  />
                </div>
              </div>
            </div>

            {/* UPI ID Section (Mandatory) */}
            <div className="p-4 bg-purple-50/60 border border-purple-200 rounded-2xl space-y-2">
              <label className="text-xs font-bold text-purple-950 flex items-center justify-between">
                <span>Shop UPI ID / Direct Payment Destination <span className="text-rose-500">*</span></span>
                <Badge variant="outline" className="text-[9px] font-bold text-purple-700 bg-purple-100/70 border-purple-300">
                  Mandatory
                </Badge>
              </label>
              <p className="text-[11px] text-purple-800/80 leading-relaxed">
                When customers pay online for counter pickup orders, 100% of the funds route directly to this UPI ID (e.g., <code>yourshop@okhdfcbank</code> or <code>9876543210@paytm</code>).
              </p>
              <Input
                type="text"
                name="upiId"
                required
                placeholder="e.g. yourshop@okhdfcbank or 9876543210@paytm"
                value={formData.upiId}
                onChange={handleChange}
                className="text-xs font-mono bg-white h-10 border-purple-300 focus-visible:ring-purple-500"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold h-11 rounded-2xl text-xs shadow-sm mt-2 btn-premium cursor-pointer"
            >
              {loading ? "Registering Shop..." : "Complete Shop Registration"}
            </Button>
          </form>
        </Card>
        </motion.div>
      </div>
    </div>
  );
}

export default ShopRegistration;
