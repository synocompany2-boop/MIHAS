import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Trash2, Upload, X } from 'lucide-react';
import type {
  AdminProduct,
  CollectionTag,
  InventoryMovement,
  InventoryMovementType,
  ProductCategory,
  ProductStatus,
  Supplier,
  Warehouse,
} from '../../types/mihas.ts';

export const AdminProductsTab: React.FC<{ token: string; onProductsChanged: () => void }> = ({
  token,
  onProductsChanged,
}) => {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    nameBn: '',
    sku: '',
    category: 'Panjabi' as ProductCategory,
    collections: ['New Arrivals'] as CollectionTag[],
    purchasePrice: 1200,
    sellingPrice: 3200,
    discountPrice: '',
    sizesText: 'M, L, XL',
    colorsText: 'Deep Forest Green, Warm Ivory',
    defaultStockPerVariant: 10,
    imagesText: '/src/assets/images/product_panjabi_emerald_1797006530435.jpg',
    videoUrl: '',
    description: '',
    descriptionBn: '',
    fabric: '100% Combed Cotton',
    care: 'Gentle cold wash inside out.',
    supplierId: '',
    status: 'active' as ProductStatus,
    lowStockThreshold: 8,
  });

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/products', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products || []);
      setSuppliers(data.suppliers || []);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setError(null);
    setForm({
      name: '',
      nameBn: '',
      sku: '',
      category: 'Panjabi',
      collections: ['New Arrivals'],
      purchasePrice: 1200,
      sellingPrice: 3200,
      discountPrice: '',
      sizesText: 'M, L, XL',
      colorsText: 'Deep Forest Green',
      defaultStockPerVariant: 10,
      imagesText: '/src/assets/images/product_panjabi_emerald_1797006530435.jpg',
      videoUrl: '',
      description: '',
      descriptionBn: '',
      fabric: '100% Combed Cotton',
      care: 'Gentle cold wash inside out.',
      supplierId: suppliers[0]?.id || '',
      status: 'active',
      lowStockThreshold: 8,
    });
    setModalOpen(true);
  };

  const openEdit = (p: AdminProduct) => {
    setEditing(p);
    setError(null);
    setForm({
      name: p.name,
      nameBn: p.nameBn,
      sku: p.sku,
      category: p.category,
      collections: p.collections || [],
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
      discountPrice: p.discountPrice ? String(p.discountPrice) : '',
      sizesText: p.sizes.join(', '),
      colorsText: p.colors.join(', '),
      defaultStockPerVariant: 10,
      imagesText: p.images.join(', '),
      videoUrl: p.videoUrl || '',
      description: p.description,
      descriptionBn: p.descriptionBn || '',
      fabric: p.fabric,
      care: p.care,
      supplierId: p.supplierId,
      status: p.status,
      lowStockThreshold: p.lowStockThreshold,
    });
    setModalOpen(true);
  };

  const toggleCollection = (tag: CollectionTag) => {
    setForm((prev) => ({
      ...prev,
      collections: prev.collections.includes(tag)
        ? prev.collections.filter((c) => c !== tag)
        : [...prev.collections, tag],
    }));
  };

  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/admin/upload-image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ filename: file.name, dataUrl: reader.result }),
        });
        const data = await res.json();
        if (res.ok && data.url) {
          setForm((prev) => {
            const existing = prev.imagesText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            return { ...prev, imagesText: [data.url, ...existing].join(', ') };
          });
        }
      } finally {
        setUploadingImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setConfirmDeleteId(null);
      await load();
      onProductsChanged();
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const sizes = form.sizesText.split(',').map((s) => s.trim()).filter(Boolean);
    const colors = form.colorsText.split(',').map((c) => c.trim()).filter(Boolean);
    const images = form.imagesText.split(',').map((i) => i.trim()).filter(Boolean);

    const variantStock: Record<string, number> = {};
    for (const sz of sizes) {
      for (const cl of colors) {
        const key = `${sz}__${cl}`;
        if (editing && editing.variantStock[key] !== undefined) {
          variantStock[key] = editing.variantStock[key];
        } else {
          variantStock[key] = Math.max(0, Number(form.defaultStockPerVariant) || 0);
        }
      }
    }

    const parsedDiscount = form.discountPrice.trim() ? Number(form.discountPrice) : null;

    const payload = {
      name: form.name,
      nameBn: form.nameBn,
      sku: form.sku,
      category: form.category,
      collections: form.collections,
      purchasePrice: Number(form.purchasePrice),
      sellingPrice: Number(form.sellingPrice),
      discountPrice: parsedDiscount,
      sizes,
      colors,
      variantStock,
      images,
      videoUrl: form.videoUrl || undefined,
      description: form.description,
      descriptionBn: form.descriptionBn,
      fabric: form.fabric,
      care: form.care,
      supplierId: form.supplierId,
      status: form.status,
      lowStockThreshold: Number(form.lowStockThreshold),
    };

    const url = editing ? `/api/admin/products/${editing.id}` : '/api/admin/products';
    const method = editing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not save product.');
      return;
    }
    setModalOpen(false);
    await load();
    onProductsChanged();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#113224]">
            Product Catalog & Costing
          </h2>
          <p className="text-xs text-[#162B22]/70">
            Purchase prices and supplier margins remain strictly hidden from the customer storefront.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 bg-[#113224] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#FBF9F4]"
        >
          <Plus className="h-4 w-4 text-[#E2C483]" />
          <span>Add Product</span>
        </button>
      </div>

      <div className="overflow-x-auto border border-[#113224]/12 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#113224]/15 bg-[#FBF9F4] text-[11px] uppercase tracking-wider text-[#162B22]/70">
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Garment</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Purchase Cost</th>
              <th className="px-4 py-3 text-right">Selling / Discount</th>
              <th className="px-4 py-3 text-right">Unit Margin</th>
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#113224]/10">
            {products.map((p) => {
              const effPrice = p.discountPrice && p.discountPrice < p.sellingPrice ? p.discountPrice : p.sellingPrice;
              const margin = effPrice - p.purchasePrice;
              return (
                <tr key={p.id} className="hover:bg-[#FBF9F4]/60">
                  <td className="px-4 py-3 font-mono-tabular font-semibold text-[#113224]">{p.sku}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#113224]">{p.name}</div>
                    <div className="text-[10px] text-[#162B22]/60">{p.supplierName}</div>
                  </td>
                  <td className="px-4 py-3">{p.category}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-[#162B22]/80">
                    ৳{p.purchasePrice.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-[#113224]">
                    ৳{effPrice.toLocaleString()}
                    {p.discountPrice ? (
                      <span className="ml-1 text-[10px] text-[#162B22]/45 line-through">
                        ৳{p.sellingPrice.toLocaleString()}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-emerald-700">
                    +৳{margin.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-bold">
                    {p.totalStock}
                  </td>
                  <td className="px-4 py-3 uppercase text-[10px] font-semibold">{p.status}</td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 border border-[#113224]/20 px-2.5 py-1 text-xs hover:bg-[#113224] hover:text-white"
                    >
                      <Edit2 className="h-3 w-3" /> Edit
                    </button>
                    {confirmDeleteId === p.id ? (
                      <button
                        type="button"
                        onClick={() => void handleDelete(p.id)}
                        className="inline-flex items-center gap-1 bg-red-700 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="inline-flex items-center gap-1 border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#113224]/15 pb-3">
              <h3 className="font-display text-2xl font-semibold text-[#113224]">
                {editing ? `Edit ${editing.sku}` : 'Add New Garment'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <p className="mt-3 bg-red-50 p-2 text-xs text-red-800">{error}</p>}
            <form onSubmit={handleSave} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Product Name (English) *"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                value={form.nameBn}
                onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
                placeholder="Product Name (Bengali)"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                required
                disabled={Boolean(editing)}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="Unique SKU (e.g. MHS-PNJ-009) *"
                className="border border-[#113224]/25 px-3 py-2 uppercase"
              />
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}
                className="border border-[#113224]/25 px-3 py-2"
              >
                {['Panjabi', 'Shirts', 'Denim Pants', 'Gabardine Pants', 'Trousers', 'T-Shirts'].map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-[#162B22]/70 mb-1">
                  Purchase Price (Admin Only) *
                </label>
                <input
                  type="number"
                  required
                  value={form.purchasePrice}
                  onChange={(e) => setForm({ ...form, purchasePrice: Number(e.target.value) })}
                  className="w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-[#162B22]/70 mb-1">
                  Selling Price (BDT) *
                </label>
                <input
                  type="number"
                  required
                  value={form.sellingPrice}
                  onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })}
                  className="w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-[#162B22]/70 mb-1">
                  Discount Price (Clear to remove)
                </label>
                <input
                  type="number"
                  value={form.discountPrice}
                  onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                  placeholder="Optional"
                  className="w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-[#162B22]/70 mb-1">
                  Default Stock for New Variants
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.defaultStockPerVariant}
                  onChange={(e) => setForm({ ...form, defaultStockPerVariant: Number(e.target.value) })}
                  className="w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <select
                value={form.supplierId}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                className="border border-[#113224]/25 px-3 py-2"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    Supplier: {s.name}
                  </option>
                ))}
              </select>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProductStatus })}
                className="border border-[#113224]/25 px-3 py-2"
              >
                <option value="active">Status: Active (Visible)</option>
                <option value="draft">Status: Draft (Hidden)</option>
                <option value="archived">Status: Archived (Hidden)</option>
              </select>
              <input
                value={form.sizesText}
                onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
                placeholder="Sizes (comma separated: M, L, XL)"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                value={form.colorsText}
                onChange={(e) => setForm({ ...form, colorsText: e.target.value })}
                placeholder="Colors (comma separated)"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <div className="sm:col-span-2 flex flex-wrap items-center gap-4 border border-[#113224]/15 bg-[#FBF9F4] px-3 py-2">
                <span className="font-semibold uppercase text-[#113224]">Storefront Collections:</span>
                {(['New Arrivals', 'Best Sellers', 'Special Offers'] as CollectionTag[]).map((tag) => (
                  <label key={tag} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.collections.includes(tag)}
                      onChange={() => toggleCollection(tag)}
                    />
                    <span>{tag}</span>
                  </label>
                ))}
              </div>
              <div className="sm:col-span-2 flex items-center gap-2">
                <input
                  value={form.imagesText}
                  onChange={(e) => setForm({ ...form, imagesText: e.target.value })}
                  placeholder="Image URLs (comma separated)"
                  className="flex-1 border border-[#113224]/25 px-3 py-2"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#113224] bg-[#FBF9F4] px-3 py-2 font-semibold text-[#113224] hover:bg-[#113224] hover:text-white whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingImg ? 'Uploading...' : 'Upload Photo'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleProductImageUpload} />
                </label>
              </div>
              <input
                value={form.fabric}
                onChange={(e) => setForm({ ...form, fabric: e.target.value })}
                placeholder="Fabric Composition"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                value={form.videoUrl}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                placeholder="Product Video URL (Optional)"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Product Description (English)"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <textarea
                rows={2}
                value={form.descriptionBn}
                onChange={(e) => setForm({ ...form, descriptionBn: e.target.value })}
                placeholder="Product Description (Bengali)"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <button
                type="submit"
                className="bg-[#113224] py-3 text-xs font-semibold uppercase tracking-wider text-white sm:col-span-2"
              >
                {editing ? 'Save Product Updates' : 'Create Product'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminInventoryTab: React.FC<{ token: string; onInventoryChanged: () => void }> = ({
  token,
  onInventoryChanged,
}) => {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [movForm, setMovForm] = useState({
    productId: '',
    size: '',
    color: '',
    warehouseId: '',
    targetWarehouseId: '',
    type: 'Stock In' as InventoryMovementType,
    quantity: 5,
    notes: '',
  });

  const [supForm, setSupForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    specialty: '',
    address: '',
  });

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/inventory', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products || []);
      setWarehouses(data.warehouses || []);
      setSuppliers(data.suppliers || []);
      setMovements(data.movements || []);
      if (!movForm.productId && data.products?.length > 0) {
        const first = data.products[0] as AdminProduct;
        setMovForm((f) => ({
          ...f,
          productId: first.id,
          size: first.sizes[0] || '',
          color: first.colors[0] || '',
          warehouseId: data.warehouses[0]?.id || '',
        }));
      }
    }
  }, [token, movForm.productId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedProduct = products.find((p) => p.id === movForm.productId);

  const handleMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch('/api/admin/inventory/movement', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(movForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Failed to record stock movement.');
      return;
    }
    setMsg(`Recorded ${movForm.type} for ${selectedProduct?.sku}.`);
    await load();
    onInventoryChanged();
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/suppliers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(supForm),
    });
    if (res.ok) {
      setSupForm({ name: '', contactPerson: '', phone: '', email: '', specialty: '', address: '' });
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl font-semibold text-[#113224]">
          Inventory & Warehouse Operations
        </h2>
        <p className="text-xs text-[#162B22]/70">
          Size-wise and color-wise stock control across MIHAS Dhaka & Chattogram warehouses.
        </p>
      </div>

      {/* Record Stock Movement */}
      <form
        onSubmit={handleMovement}
        className="border border-[#113224]/12 bg-white p-6 space-y-4"
      >
        <h3 className="font-display text-xl font-semibold text-[#113224]">
          Record Stock Movement
        </h3>
        {err && <p className="bg-red-50 p-2 text-xs text-red-800">{err}</p>}
        {msg && <p className="bg-emerald-50 p-2 text-xs text-emerald-800">{msg}</p>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          <select
            value={movForm.productId}
            onChange={(e) => {
              const p = products.find((pr) => pr.id === e.target.value);
              setMovForm({
                ...movForm,
                productId: e.target.value,
                size: p?.sizes[0] || '',
                color: p?.colors[0] || '',
              });
            }}
            className="border border-[#113224]/25 px-3 py-2 lg:col-span-2"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name}
              </option>
            ))}
          </select>

          <select
            value={movForm.size}
            onChange={(e) => setMovForm({ ...movForm, size: e.target.value })}
            className="border border-[#113224]/25 px-3 py-2"
          >
            {(selectedProduct?.sizes || []).map((sz) => (
              <option key={sz} value={sz}>
                Size: {sz}
              </option>
            ))}
          </select>

          <select
            value={movForm.color}
            onChange={(e) => setMovForm({ ...movForm, color: e.target.value })}
            className="border border-[#113224]/25 px-3 py-2"
          >
            {(selectedProduct?.colors || []).map((cl) => (
              <option key={cl} value={cl}>
                {cl}
              </option>
            ))}
          </select>

          <select
            value={movForm.type}
            onChange={(e) => setMovForm({ ...movForm, type: e.target.value as InventoryMovementType })}
            className="border border-[#113224]/25 px-3 py-2"
          >
            {['Stock In', 'Stock Out', 'Stock Adjustment', 'Stock Transfer', 'Product Return', 'Damaged'].map(
              (t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              )
            )}
          </select>

          <input
            type="number"
            min={1}
            value={movForm.quantity}
            onChange={(e) => setMovForm({ ...movForm, quantity: Number(e.target.value) })}
            placeholder="Qty"
            className="border border-[#113224]/25 px-3 py-2 font-mono-tabular"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <select
            value={movForm.warehouseId}
            onChange={(e) => setMovForm({ ...movForm, warehouseId: e.target.value })}
            className="border border-[#113224]/25 px-3 py-2"
          >
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                Source: {w.name}
              </option>
            ))}
          </select>

          {movForm.type === 'Stock Transfer' && (
            <select
              value={movForm.targetWarehouseId}
              onChange={(e) => setMovForm({ ...movForm, targetWarehouseId: e.target.value })}
              className="border border-[#113224]/25 px-3 py-2"
            >
              <option value="">Select Target Warehouse...</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  Destination: {w.name}
                </option>
              ))}
            </select>
          )}

          <input
            value={movForm.notes}
            onChange={(e) => setMovForm({ ...movForm, notes: e.target.value })}
            placeholder="Reason / Batch / Challan No."
            className="border border-[#113224]/25 px-3 py-2"
          />

          <button
            type="submit"
            className="bg-[#113224] px-5 py-2 font-semibold uppercase tracking-wider text-white"
          >
            Execute Stock Update
          </button>
        </div>
      </form>

      {/* Warehouses & Suppliers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="border border-[#113224]/12 bg-white p-6">
          <h3 className="font-display text-xl font-semibold text-[#113224]">MIHAS Warehouses</h3>
          <ul className="mt-4 divide-y divide-[#113224]/10 text-xs">
            {warehouses.map((w) => (
              <li key={w.id} className="py-3 flex justify-between">
                <div>
                  <p className="font-semibold text-[#113224]">{w.name}</p>
                  <p className="text-[#162B22]/65">{w.location}</p>
                </div>
                <span className="text-[#9C7934]">Lead: {w.manager}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="border border-[#113224]/12 bg-white p-6">
          <h3 className="font-display text-xl font-semibold text-[#113224]">Mill & Supplier Directory</h3>
          <ul className="mt-3 divide-y divide-[#113224]/10 text-xs">
            {suppliers.map((s) => (
              <li key={s.id} className="py-2.5">
                <p className="font-semibold text-[#113224]">{s.name}</p>
                <p className="text-[#162B22]/70">
                  {s.contactPerson} · {s.phone} · {s.specialty}
                </p>
              </li>
            ))}
          </ul>
          <form onSubmit={handleAddSupplier} className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <input
              required
              value={supForm.name}
              onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
              placeholder="Supplier Mill Name"
              className="border border-[#113224]/25 px-2.5 py-1.5"
            />
            <input
              required
              value={supForm.contactPerson}
              onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })}
              placeholder="Contact Person"
              className="border border-[#113224]/25 px-2.5 py-1.5"
            />
            <input
              required
              value={supForm.phone}
              onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
              placeholder="Phone"
              className="border border-[#113224]/25 px-2.5 py-1.5"
            />
            <button
              type="submit"
              className="bg-[#113224] px-3 py-1.5 font-semibold uppercase text-white"
            >
              Add Supplier
            </button>
          </form>
        </div>
      </div>

      {/* Inventory Movement Ledger */}
      <div className="border border-[#113224]/12 bg-white p-6">
        <h3 className="font-display text-xl font-semibold text-[#113224]">
          Immutable Inventory Movement History
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#113224]/15 text-[11px] uppercase text-[#162B22]/70">
                <th className="py-2">Time</th>
                <th className="py-2">SKU / Garment</th>
                <th className="py-2">Variant</th>
                <th className="py-2">Type</th>
                <th className="py-2 text-right">Delta</th>
                <th className="py-2 text-right">New Stock</th>
                <th className="py-2">Actor / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#113224]/10">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#162B22]/60">
                    No stock movements recorded yet. Confirming an order or logging Stock In appears here.
                  </td>
                </tr>
              ) : (
                movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 font-mono-tabular text-[11px]">
                      {new Date(m.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2">
                      <span className="font-mono-tabular font-semibold">{m.sku}</span> {m.productName}
                    </td>
                    <td className="py-2">
                      {m.size} / {m.color}
                    </td>
                    <td className="py-2 font-semibold">{m.type}</td>
                    <td className="py-2 text-right font-mono-tabular font-bold">
                      {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </td>
                    <td className="py-2 text-right font-mono-tabular">{m.newStock}</td>
                    <td className="py-2 text-[#162B22]/75">
                      {m.performedBy} — {m.notes}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
