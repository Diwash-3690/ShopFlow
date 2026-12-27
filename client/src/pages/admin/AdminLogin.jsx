import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, KeyRound, User, ArrowLeft } from "lucide-react";
import { adminLogin } from "../../services/adminService";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!identifier.trim() || !password) {
      setError("Please enter your administrator username/email and password");
      return;
    }

    setLoading(true);
    try {
      const res = await adminLogin(identifier.trim(), password);
      if (res.success) {
        navigate("/admin/dashboard");
      } else {
        setError(res.message || "Invalid credentials");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Authentication failed. Please verify your admin credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--background)] flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-slate-800 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4 text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-[var(--brand-navy)] flex items-center justify-center text-white shadow-sm mx-auto">
          <Shield className="w-6 h-6 text-purple-400" />
        </div>
        <h2 className="text-2xl font-black tracking-tight text-slate-900">
          Admin Governance
        </h2>
        <p className="text-xs text-slate-500">
          Platform administration and moderation console
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Card className="bg-white border-slate-200/90 shadow-sm rounded-2xl p-6 sm:p-8">
          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="identifier"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Username or Admin Email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <Input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@shopflow.local"
                  className="pl-10 bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus-visible:ring-slate-900 rounded-xl text-xs h-10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="pl-10 bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus-visible:ring-slate-900 rounded-xl text-xs h-10"
                />
              </div>
            </div>

            <div className="pt-1">
              <Button
                type="submit"
                disabled={loading}
                className="w-full h-10 bg-[var(--brand-navy)] hover:bg-slate-800 text-white font-bold rounded-xl text-xs shadow-xs cursor-pointer active:scale-95 transition-transform"
              >
                {loading ? "Signing in..." : "Sign In to Admin Console"}
              </Button>
            </div>
          </form>
        </Card>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="text-xs text-slate-400 hover:text-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to ShopFlow Home
          </button>
        </div>
      </div>
    </div>
  );
}
