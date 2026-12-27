import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { PageFallbackSkeleton } from "./components/ui/skeleton";
import PageTransition from "./components/PageTransition";

// Route-level code splitting for faster initial load (LCP / TBT)
const Home = lazy(() => import("./pages/Home"));

// Vendor Pages
const VendorLogin = lazy(() => import("./pages/vendor/VendorLogin"));
const VendorRegister = lazy(() => import("./pages/vendor/VendorRegister"));
const VendorForgotPassword = lazy(() => import("./pages/vendor/VendorForgotPassword"));
const VendorDashboard = lazy(() => import("./pages/vendor/VendorDashboard"));
const ShopRegistration = lazy(() => import("./pages/vendor/ShopRegistration"));
const Products = lazy(() => import("./pages/vendor/Products"));
const Categories = lazy(() => import("./pages/vendor/Categories"));
const VendorOrders = lazy(() => import("./pages/vendor/VendorOrders"));
const WalkInPos = lazy(() => import("./pages/vendor/WalkInPos"));

// Customer Pages
const CustomerLogin = lazy(() => import("./pages/customer/CustomerLogin"));
const CustomerRegister = lazy(() => import("./pages/customer/CustomerRegister"));
const CustomerForgotPassword = lazy(() => import("./pages/customer/CustomerForgotPassword"));
const CustomerDashboard = lazy(() => import("./pages/customer/CustomerDashboard"));
const ShopDiscovery = lazy(() => import("./pages/customer/ShopDiscovery"));
const ShopStorefront = lazy(() => import("./pages/customer/ShopStorefront"));

// Admin Pages
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));

function App() {
  return (
    <Suspense fallback={<PageFallbackSkeleton />}>
      <PageTransition>
        <Routes>
          {/* Landing Page */}
          <Route path="/" element={<Home />} />

          {/* Vendor Routes */}
          <Route path="/vendor/login" element={<VendorLogin />} />
          <Route path="/vendor/register" element={<VendorRegister />} />
          <Route path="/vendor/forgot-password" element={<VendorForgotPassword />} />
          <Route path="/vendor/register-shop" element={<ShopRegistration />} />
          <Route path="/vendor/dashboard" element={<VendorDashboard />} />
          <Route path="/vendor/products" element={<Products />} />
          <Route path="/vendor/categories" element={<Categories />} />
          <Route path="/vendor/orders" element={<VendorOrders />} />
          <Route path="/vendor/pos" element={<WalkInPos />} />

          {/* Customer Routes */}
          <Route path="/customer/login" element={<CustomerLogin />} />
          <Route path="/customer/register" element={<CustomerRegister />} />
          <Route path="/customer/forgot-password" element={<CustomerForgotPassword />} />
          <Route path="/customer/dashboard" element={<CustomerDashboard />} />
          <Route path="/shops" element={<ShopDiscovery />} />
          <Route path="/shops/:shopId" element={<ShopStorefront />} />

          {/* Admin Routes */}
          <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />

          {/* Backwards-Compatibility Aliases */}
          <Route path="/login" element={<Navigate to="/vendor/login" replace />} />
          <Route path="/register" element={<Navigate to="/vendor/register" replace />} />
          <Route path="/dashboard" element={<Navigate to="/vendor/dashboard" replace />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PageTransition>
    </Suspense>
  );
}

export default App;
