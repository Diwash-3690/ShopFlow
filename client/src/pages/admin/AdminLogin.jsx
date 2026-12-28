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
    <div className="min-h-dvh commerce-hero-surface flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md hero-fade-up">
        <div className="text-center space-y-3 mb-7">
          <div className="w-12 h-12 rounded-2xl bg-[var(--ink-elevated)] border border-[var(--ink-border)] flex items-center justify-center text-[var(--commerce-glow)] shadow-md mx-auto">
            <Shield className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Admin governance
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Platform administration and moderation console
          </p>
        </div>

        <Card className="bg-[var(--card)] border-[var(--border)] shadow-2xl rounded-3xl p-6 sm:p-8 text-[var(--foreground)]">
          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="identifier"
                className="block text-xs font-semibold text-[var(--foreground)] mb-1.5"
              >
                Username or admin email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <Input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@shopflow.local"
                  className="pl-10 bg-[var(--card)] border-[var(--input)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/70 focus-visible:ring-[var(--commerce-green)] rounded-xl text-sm min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-[var(--foreground)] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="pl-10 bg-[var(--card)] border-[var(--input)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/70 focus-visible:ring-[var(--commerce-green)] rounded-xl text-sm min-h-[44px]"
                />
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] commerce-pill-dark text-sm font-semibold"
              >
                {loading ? "Signing in…" : "Sign in to admin console"}
              </Button>
            </div>
          </form>
        </Card>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="group text-xs text-[var(--ink-muted)] hover:text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer font-medium min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" aria-hidden="true" />
            <span>Back to ShopFlow home</span>
          </button>
        </div>
      </div>
    </div>
  );
}
