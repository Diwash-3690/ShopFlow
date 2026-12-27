import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Edit2,
  Trash2,
  Check,
  X,
  Layers,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../../services/categoryService";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { useToast } from "../../components/ui/toast";
import { LiveLoadingStatus, Skeleton } from "../../components/ui/skeleton";
import { EmptyState } from "../../components/ui/empty-state";
import ShopFlowRoleLogo from "../../components/ShopFlowRoleLogo";
import PortalLayout from "../../components/PortalLayout";
import { STANDARD_CATEGORIES } from "../../constants/categoryOptions";

function Categories() {
  const navigate = useNavigate();
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCatName, setNewCatName] = useState("");
  const [selectedPreset, setSelectedPreset] = useState("");
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Editing state
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");

  const loadCategories = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const res = await getCategories();
      setCategories(res.categories || []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || "Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    if (!token || role !== "VENDOR") {
      navigate("/vendor/login");
      return;
    }
    loadCategories();
  }, [navigate]);

  const handleCreate = async (e) => {
    if (e) e.preventDefault();
    if (!newCatName.trim()) return;

    try {
      setCreating(true);
      setErrorMsg("");
      setSuccessMsg("");
      await createCategory({ name: newCatName.trim() });
      setNewCatName("");
      setSelectedPreset("");
      setSuccessMsg("Category created successfully!");
      setTimeout(() => setSuccessMsg(""), 3000);
      await loadCategories();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || "Failed to create category");
    } finally {
      setCreating(false);
    }
  };

  const handleQuickAdd = async (catName) => {
    if (!catName || !catName.trim()) return;
    try {
      setCreating(true);
      setErrorMsg("");
      setSuccessMsg("");
      await createCategory({ name: catName.trim() });
      setSuccessMsg(`Category "${catName}" added successfully!`);
      setTimeout(() => setSuccessMsg(""), 3000);
      await loadCategories();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || "Failed to add category");
    } finally {
      setCreating(false);
    }
  };

  const handleStartEdit = (cat) => {
    setEditingId(cat.id);
    setEditName(cat.name);
  };

  // Optimistic category rename with rollback
  const handleSaveEdit = async (id) => {
    if (!editName.trim()) return;
    const previous = categories;
    const cleanName = editName.trim();
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, name: cleanName } : c)));
    setEditingId(null);
    try {
      setErrorMsg("");
      await updateCategory(id, { name: cleanName });
      toast.success(`Renamed category to "${cleanName}"`);
    } catch (err) {
      setCategories(previous);
      const msg = err.friendlyMessage || err.response?.data?.message || "Failed to update category";
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  // Optimistic category delete with rollback
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"? Any products in this category will become Uncategorized.`)) {
      return;
    }
    const previous = categories;
    setCategories((prev) => prev.filter((c) => c.id !== id));
    try {
      setErrorMsg("");
      await deleteCategory(id);
      toast.success(`Deleted category "${name}"`);
    } catch (err) {
      setCategories(previous);
      const msg = err.friendlyMessage || err.response?.data?.message || "Failed to delete category";
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const cachedUser = (() => {
    try {
      const u = localStorage.getItem("user");
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  })();
  const cachedShop = (() => {
    try {
      const s = localStorage.getItem("shop");
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  })();

  return (
    <PortalLayout
      role="VENDOR"
      user={cachedUser}
      shop={cachedShop}
      activeItem="categories"
    >
      <div className="max-w-4xl space-y-6">
        <div>
          <Badge variant="secondary" className="text-[10px] font-bold uppercase tracking-wider py-0.5 px-2 bg-orange-50 text-orange-700 border-orange-200">
            Shop Catalog
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tracking-tight">
            Manage Product Categories
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Group products into shop categories so customers can easily browse your catalog.
          </p>
        </div>

        {errorMsg && (
          <Alert variant="destructive" className="py-2.5 text-xs font-medium">
            <AlertDescription className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-600" />
              <span>{errorMsg}</span>
            </AlertDescription>
          </Alert>
        )}

        {successMsg && (
          <Alert variant="success" className="py-2.5 text-xs font-medium">
            <AlertDescription className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{successMsg}</span>
            </AlertDescription>
          </Alert>
        )}

        {/* Create Category Bar & Dropdown */}
        <Card className="rounded-3xl border-slate-200/90 shadow-2xs p-5 sm:p-6 bg-white space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center justify-between">
              <span>Add Category from Dropdown or Type Below</span>
              <span className="text-[11px] text-slate-400 font-normal">Choose from standard options or enter custom name</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={selectedPreset}
                onChange={(e) => {
                  setSelectedPreset(e.target.value);
                  if (e.target.value) {
                    setNewCatName(e.target.value);
                  }
                }}
                className="w-full sm:w-1/2 text-xs bg-slate-50 border border-slate-200 rounded-xl h-11 px-3 text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="">-- Choose from Category Dropdown ({STANDARD_CATEGORIES.length}+ Options) --</option>
                {STANDARD_CATEGORIES.map((preset) => {
                  const alreadyExists = categories.some(
                    (c) => c.name.toLowerCase() === preset.toLowerCase()
                  );
                  return (
                    <option key={preset} value={preset} disabled={alreadyExists}>
                      {preset} {alreadyExists ? "(Already Added)" : ""}
                    </option>
                  );
                })}
              </select>

              <form onSubmit={handleCreate} className="flex-1 flex gap-2">
                <Input
                  type="text"
                  placeholder="Category Name (e.g. Dairy & Eggs, Snacks)..."
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 text-xs bg-slate-50 border-slate-200 rounded-xl h-11"
                />
                <Button
                  type="submit"
                  disabled={creating || !newCatName.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 h-11 rounded-xl text-xs gap-1.5 shadow-xs whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{creating ? "Adding..." : "Add"}</span>
                </Button>
              </form>
            </div>
          </div>

          {/* Quick Suggestions Chips */}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Quick Suggestions (Click to Add):
            </span>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
              {STANDARD_CATEGORIES.filter(
                (preset) =>
                  !categories.some(
                    (c) => c.name.toLowerCase() === preset.toLowerCase()
                  )
              ).slice(0, 12).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={creating}
                  onClick={() => handleQuickAdd(preset)}
                  className="text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 border border-slate-200/80 px-2.5 py-1 rounded-lg transition flex items-center gap-1 group cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-slate-400 group-hover:text-blue-600" />
                  <span>{preset}</span>
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Categories List */}
        <Card className="rounded-3xl border-slate-200/90 shadow-sm bg-white overflow-hidden">
          <CardHeader className="border-b border-slate-100 p-4 sm:p-5 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>Categories ({categories.length})</span>
            </CardTitle>
          </CardHeader>

          <CardContent className="p-0">
            <LiveLoadingStatus loading={loading} message="Loading product categories..." />
            {loading ? (
              <div className="divide-y divide-slate-100 p-4 space-y-3" aria-busy="true" aria-hidden="true">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center justify-between py-2">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-4 w-32 rounded-md" />
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                    <div className="flex gap-2">
                      <Skeleton className="h-8 w-8 rounded-lg" />
                      <Skeleton className="h-8 w-8 rounded-lg" />
                    </div>
                  </div>
                ))}
              </div>
            ) : categories.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Layers}
                  title="No categories created yet"
                  description="Add your first category above so customers can filter your products effortlessly."
                  className="border-0 shadow-none"
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <li key={cat.id} className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition text-xs">
                    {editingId === cat.id ? (
                      <div className="flex-1 flex items-center gap-2">
                        <Input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 text-xs h-9 bg-white"
                        />
                        <Button
                          size="icon"
                          onClick={() => handleSaveEdit(cat.id)}
                          className="h-9 w-9 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditingId(null)}
                          className="h-9 w-9 text-slate-400 hover:text-slate-700 rounded-lg"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900 text-xs sm:text-sm">{cat.name}</span>
                          <Badge variant="outline" className="text-[10px] font-semibold bg-slate-50">
                            {cat._count?.products || 0} products
                          </Badge>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleStartEdit(cat)}
                            className="h-8 w-8 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(cat.id, cat.name)}
                            className="h-8 w-8 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}

export default Categories;
