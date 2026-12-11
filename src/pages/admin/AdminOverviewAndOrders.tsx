import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Edit3, FileText, Printer, Tag, X } from 'lucide-react';
import { MihasLogo } from '../../components/MihasLogo.tsx';
import type { IntegrationStatus, Order, OrderStatus, StoreSettings } from '../../types/mihas.ts';

interface DashboardData {
  kpis: {
    totalOrders: number;
    todaysOrders: number;
    pendingOrders: number;
    confirmedOrders: number;
    shippedOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    totalSales: number;
    totalRevenue: number;
    estimatedProfit: number;
    totalProducts: number;
    lowStockAlerts: number;
    totalCustomers: number;
    pendingCodCollections: number;
  };
  lowStockProducts: { id: string; sku: string; name: string; totalStock: number; threshold: number }[];
  dailySeries: { date: string; sales: number; orders: number }[];
  integrations: IntegrationStatus;
}

export const AdminOverviewTab: React.FC<{ token: string }> = ({ token }) => {
  const [range, setRange] = useState<'today' | '7d' | '30d' | 'all'>('all');
  const [data, setData] = useState<DashboardData | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/dashboard?range=${range}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setData(await res.json());
  }, [token, range]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return <div className="p-8 text-sm text-[#162B22]/60">Loading MIHAS operations metrics...</div>;
  }

  const kpiCards = [
    { label: 'Total Orders', value: data.kpis.totalOrders, mono: true },
    { label: "Today's Orders", value: data.kpis.todaysOrders, mono: true },
    { label: 'Pending Orders', value: data.kpis.pendingOrders, mono: true },
    { label: 'Confirmed Orders', value: data.kpis.confirmedOrders, mono: true },
    { label: 'Shipped Orders', value: data.kpis.shippedOrders, mono: true },
    { label: 'Delivered Orders', value: data.kpis.deliveredOrders, mono: true },
    { label: 'Cancelled Orders', value: data.kpis.cancelledOrders, mono: true },
    { label: 'Total Sales (Net)', value: `৳${data.kpis.totalSales.toLocaleString()}`, mono: true },
    { label: 'Total Revenue', value: `৳${data.kpis.totalRevenue.toLocaleString()}`, mono: true },
    { label: 'Estimated Profit', value: `৳${data.kpis.estimatedProfit.toLocaleString()}`, mono: true },
    { label: 'Total Products', value: data.kpis.totalProducts, mono: true },
    { label: 'Low Stock Alerts', value: data.kpis.lowStockAlerts, mono: true, alert: data.kpis.lowStockAlerts > 0 },
    { label: 'Total Customers', value: data.kpis.totalCustomers, mono: true },
    { label: 'Pending COD Collections', value: `৳${data.kpis.pendingCodCollections.toLocaleString()}`, mono: true },
  ];

  const maxSales = Math.max(1, ...data.dailySeries.map((d) => d.sales));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#113224]">
            Executive Operations Overview
          </h2>
          <p className="text-xs text-[#162B22]/70">
            Real-time metrics computed strictly from persisted MIHAS orders, inventory, and expenses.
          </p>
        </div>

        <div className="flex items-center gap-1 border border-[#113224]/15 bg-white p-1">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: 'all', label: 'All Time' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                range === r.id ? 'bg-[#113224] text-[#FBF9F4]' : 'text-[#162B22]/70 hover:text-[#113224]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 14 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className={`border bg-white p-4 ${
              card.alert ? 'border-amber-500/60' : 'border-[#113224]/12'
            }`}
          >
            <p className="text-[11px] font-medium text-[#162B22]/70">{card.label}</p>
            <p
              className={`mt-2 text-xl font-bold font-mono-tabular ${
                card.alert ? 'text-amber-700' : 'text-[#113224]'
              }`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* 7-Day Revenue Bar Chart & Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[#113224]/12 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#113224]/10 pb-3">
            <h3 className="font-display text-xl font-semibold text-[#113224]">
              7-Day Revenue & Order Volume
            </h3>
            <span className="text-xs font-mono-tabular text-[#9C7934]">BDT (৳)</span>
          </div>
          <div className="mt-6 flex h-52 items-end gap-4">
            {data.dailySeries.map((pt) => {
              const heightPct = pt.sales > 0 ? Math.max(8, Math.round((pt.sales / maxSales) * 100)) : 4;
              return (
                <div key={pt.date} className="flex flex-1 flex-col items-center gap-2">
                  <span className="font-mono-tabular text-[10px] text-[#162B22]/70">
                    {pt.sales > 0 ? `৳${pt.sales.toLocaleString()}` : '৳0'}
                  </span>
                  <div className="flex h-36 w-full items-end bg-[#FBF9F4] px-1">
                    <div
                      className="w-full bg-[#113224] transition-all"
                      style={{ height: `${heightPct}%` }}
                      title={`${pt.date}: ৳${pt.sales.toLocaleString()} (${pt.orders} orders)`}
                    />
                  </div>
                  <div className="text-center">
                    <p className="font-mono-tabular text-[11px] font-semibold text-[#113224]">
                      {pt.date}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-[#162B22]/55">
                      {pt.orders} ord
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border border-[#113224]/12 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#113224]/10 pb-3">
            <h3 className="font-display text-xl font-semibold text-[#113224]">
              Low Stock & Integration Readiness
            </h3>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>

          {data.lowStockProducts.length === 0 ? (
            <p className="mt-4 text-xs text-[#162B22]/75">
              All active SKUs are currently above their low-stock thresholds.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#113224]/10 text-xs">
              {data.lowStockProducts.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#113224]">{p.name}</p>
                    <p className="font-mono-tabular text-[#162B22]/60">{p.sku}</p>
                  </div>
                  <span className="font-mono-tabular font-bold text-amber-700">
                    {p.totalStock} / {p.threshold} min
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 border-t border-[#113224]/12 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9C7934]">
              Payment &amp; Dispatch Status
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              {[
                { name: 'Cash on Delivery', ok: true, label: 'Active' },
                { name: 'Pathao Courier', ok: data.integrations.pathaoConfigured, label: data.integrations.pathaoConfigured ? 'Ready' : 'Manual Mode' },
                { name: 'Steadfast API', ok: data.integrations.steadfastConfigured, label: data.integrations.steadfastConfigured ? 'Ready' : 'Manual Mode' },
                {
                  name: 'SMS / WhatsApp',
                  ok: data.integrations.smsConfigured || data.integrations.whatsappConfigured,
                  label: data.integrations.smsConfigured || data.integrations.whatsappConfigured ? 'Ready' : 'Manual Mode',
                },
              ].map((g) => (
                <div
                  key={g.name}
                  className="flex items-center justify-between border border-[#113224]/10 bg-[#FBF9F4] px-2.5 py-1.5"
                >
                  <span>{g.name}</span>
                  <span className={g.ok ? 'font-semibold text-emerald-700' : 'text-amber-700'}>
                    {g.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ALL_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready to Ship',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Return Requested',
  'Returned',
  'Refunded',
];

export const AdminOrdersTab: React.FC<{ token: string; onOrderChanged: () => void }> = ({
  token,
  onOrderChanged,
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [activeInvoice, setActiveInvoice] = useState<Order | null>(null);
  const [activeLabel, setActiveLabel] = useState<Order | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editForm, setEditForm] = useState({
    customerName: '',
    mobile: '',
    district: '',
    thana: '',
    address: '',
    deliveryCharge: 0,
    discountAmount: 0,
    editReason: '',
  });
  const [statusError, setStatusError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/orders', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
      setSettings(data.settings || null);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setStatusError(null);
    const res = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusError(data.error || 'Could not update status.');
      return;
    }
    await load();
    onOrderChanged();
  };

  const openEdit = (order: Order) => {
    setEditingOrder(order);
    setEditForm({
      customerName: order.customerName,
      mobile: order.mobile,
      district: order.district,
      thana: order.thana,
      address: order.address,
      deliveryCharge: order.deliveryCharge,
      discountAmount: order.discountAmount,
      editReason: '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    const res = await fetch(`/api/admin/orders/${editingOrder.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setEditingOrder(null);
      await load();
      onOrderChanged();
    }
  };

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'All' && o.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (
      q &&
      !o.orderNumber.toLowerCase().includes(q) &&
      !o.customerName.toLowerCase().includes(q) &&
      !o.mobile.includes(q)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#113224]">
            Order Management & Automation
          </h2>
          <p className="text-xs text-[#162B22]/70">
            Confirming deducts variant stock automatically; cancelling or returning restores stock.
          </p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Order ID, name, mobile..."
          className="w-72 border border-[#113224]/20 bg-white px-3.5 py-2 text-xs"
        />
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 border border-[#113224]/12 bg-white p-2">
        {['All', ...ALL_STATUSES].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              statusFilter === s
                ? 'bg-[#113224] text-[#FBF9F4]'
                : 'text-[#162B22]/70 hover:bg-[#113224]/5'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {statusError && (
        <div className="border border-red-300 bg-red-50 px-4 py-2 text-xs text-red-800">
          {statusError}
        </div>
      )}

      <div className="overflow-x-auto border border-[#113224]/12 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#113224]/15 bg-[#FBF9F4] text-[11px] uppercase tracking-wider text-[#162B22]/70">
              <th className="px-4 py-3">Order ID</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Documents & Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#113224]/10">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-[#162B22]/60">
                  No orders match this filter yet. Orders placed on the storefront appear here in real time.
                </td>
              </tr>
            ) : (
              filtered.map((o) => (
                <tr key={o.id} className="hover:bg-[#FBF9F4]/70">
                  <td className="px-4 py-3 font-mono-tabular font-bold text-[#113224]">
                    <div>{o.orderNumber}</div>
                    <div className="text-[10px] font-normal text-[#162B22]/60">
                      {new Date(o.createdAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#113224]">{o.customerName}</div>
                    <div className="font-mono-tabular text-[#162B22]/70">{o.mobile}</div>
                  </td>
                  <td className="px-4 py-3 text-[#162B22]/80">
                    {o.thana}, {o.district}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular">
                    {o.items.reduce((s, i) => s + i.quantity, 0)} pcs
                    <div className="text-[10px] text-[#9C7934]">
                      {o.stockDeducted
                        ? o.stockRestored
                          ? 'Stock Restored'
                          : 'Stock Deducted'
                        : 'Reserved'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-bold text-[#113224]">
                    ৳{o.totalAmount.toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <div>{o.paymentMethod}</div>
                    <div className="text-[10px] text-[#162B22]/65">{o.paymentStatus}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={o.status}
                      onChange={(e) => handleStatusChange(o.id, e.target.value as OrderStatus)}
                      className="border border-[#113224]/25 bg-[#FBF9F4] px-2 py-1 text-xs font-semibold text-[#113224]"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(o)}
                        title="Edit order & view audit history"
                        className="border border-[#113224]/20 p-1.5 text-[#113224] hover:bg-[#113224] hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveInvoice(o)}
                        title="Generate MIHAS Invoice"
                        className="border border-[#113224]/20 p-1.5 text-[#113224] hover:bg-[#113224] hover:text-white"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveLabel(o)}
                        title="Generate Shipping Label"
                        className="border border-[#113224]/20 p-1.5 text-[#113224] hover:bg-[#113224] hover:text-white"
                      >
                        <Tag className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Order + Audit History Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#113224]/15 pb-3">
              <h3 className="font-display text-2xl font-semibold text-[#113224]">
                Edit Order {editingOrder.orderNumber}
              </h3>
              <button type="button" onClick={() => setEditingOrder(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <input
                value={editForm.customerName}
                onChange={(e) => setEditForm({ ...editForm, customerName: e.target.value })}
                placeholder="Customer Name"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                value={editForm.mobile}
                onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                placeholder="Mobile"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                value={editForm.district}
                onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                placeholder="District"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                value={editForm.thana}
                onChange={(e) => setEditForm({ ...editForm, thana: e.target.value })}
                placeholder="Thana"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                placeholder="Address"
                className="border border-[#113224]/25 px-3 py-2 sm:col-span-2"
              />
              <input
                type="number"
                value={editForm.deliveryCharge}
                onChange={(e) => setEditForm({ ...editForm, deliveryCharge: Number(e.target.value) })}
                placeholder="Delivery Charge"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                type="number"
                value={editForm.discountAmount}
                onChange={(e) => setEditForm({ ...editForm, discountAmount: Number(e.target.value) })}
                placeholder="Discount"
                className="border border-[#113224]/25 px-3 py-2"
              />
              <input
                required
                value={editForm.editReason}
                onChange={(e) => setEditForm({ ...editForm, editReason: e.target.value })}
                placeholder="Reason for edit (recorded in audit history) *"
                className="border border-[#113224]/25 px-3 py-2 sm:col-span-2"
              />
              <button
                type="submit"
                className="bg-[#113224] py-2.5 text-xs font-semibold uppercase tracking-wider text-white sm:col-span-2"
              >
                Save Changes
              </button>
            </form>

            <div className="mt-6 border-t border-[#113224]/15 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9C7934]">
                Order Audit History
              </p>
              <ul className="mt-2 space-y-2 text-xs text-[#162B22]/80">
                {editingOrder.auditHistory.map((h) => (
                  <li key={h.id} className="border-b border-[#113224]/8 pb-1.5">
                    <span className="font-semibold">{h.action}</span> — {h.note} ({h.actor} ·{' '}
                    {new Date(h.timestamp).toLocaleString()})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {activeInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto bg-white p-8">
            <div className="flex items-start justify-between border-b border-[#113224]/15 pb-5">
              <div>
                <MihasLogo variant="dark" size="sm" showTagline />
                <p className="mt-2 text-xs text-[#162B22]/70">
                  {settings?.businessAddress || 'Road 11, Banani, Dhaka 1213'}
                </p>
              </div>
              <div className="text-right font-mono-tabular">
                <p className="text-xs uppercase text-[#9C7934]">Tax / Sales Invoice</p>
                <p className="text-lg font-bold text-[#113224]">{activeInvoice.orderNumber}</p>
                <p className="text-xs text-[#162B22]/65">
                  {new Date(activeInvoice.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold uppercase text-[#9C7934]">Billed & Shipped To</p>
                <p className="mt-1 font-bold text-[#113224]">{activeInvoice.customerName}</p>
                <p className="font-mono-tabular">{activeInvoice.mobile}</p>
                <p>
                  {activeInvoice.address}, {activeInvoice.thana}, {activeInvoice.district}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold uppercase text-[#9C7934]">Payment</p>
                <p className="mt-1">
                  {activeInvoice.paymentMethod} ({activeInvoice.paymentStatus})
                </p>
                {activeInvoice.consignmentId && (
                  <p className="font-mono-tabular">
                    {activeInvoice.courierProvider}: {activeInvoice.consignmentId}
                  </p>
                )}
              </div>
            </div>
            <table className="mt-5 w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-[#113224]/20 text-left">
                  <th className="py-2">SKU / Garment</th>
                  <th className="py-2">Size / Color</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#113224]/10">
                {activeInvoice.items.map((i, idx) => (
                  <tr key={idx}>
                    <td className="py-2">
                      <span className="font-mono-tabular text-[#162B22]/60">{i.sku}</span> {i.name}
                    </td>
                    <td className="py-2">
                      {i.size} / {i.color}
                    </td>
                    <td className="py-2 text-right font-mono-tabular">{i.quantity}</td>
                    <td className="py-2 text-right font-mono-tabular font-semibold">
                      ৳{(i.unitPrice * i.quantity).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 flex flex-col items-end space-y-1 border-t border-[#113224]/15 pt-3 font-mono-tabular text-xs">
              <div>Subtotal: ৳{activeInvoice.subtotal.toLocaleString()}</div>
              {activeInvoice.discountAmount > 0 && (
                <div>Discount: -৳{activeInvoice.discountAmount.toLocaleString()}</div>
              )}
              <div>Delivery: ৳{activeInvoice.deliveryCharge.toLocaleString()}</div>
              <div className="text-base font-bold text-[#113224]">
                Grand Total: ৳{activeInvoice.totalAmount.toLocaleString()}
              </div>
            </div>
            <div className="no-print mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 bg-[#113224] px-4 py-2 text-xs font-semibold uppercase text-white"
              >
                <Printer className="h-4 w-4" /> Print Invoice
              </button>
              <button
                type="button"
                onClick={() => setActiveInvoice(null)}
                className="border border-[#113224]/25 px-4 py-2 text-xs font-semibold uppercase"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Shipping Label Modal */}
      {activeLabel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md border-2 border-[#113224] bg-white p-6">
            <div className="flex items-center justify-between border-b-2 border-[#113224] pb-3">
              <MihasLogo variant="dark" size="sm" />
              <span className="font-mono-tabular text-sm font-bold">{activeLabel.orderNumber}</span>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <p className="font-semibold uppercase text-[#9C7934]">Deliver To:</p>
              <p className="text-base font-bold text-[#113224]">{activeLabel.customerName}</p>
              <p className="font-mono-tabular text-sm font-semibold">{activeLabel.mobile}</p>
              <p className="text-sm">
                {activeLabel.address}, {activeLabel.thana}, <strong>{activeLabel.district}</strong>
              </p>
              {activeLabel.instructions && (
                <p className="bg-[#FBF9F4] p-2 text-xs">Note: {activeLabel.instructions}</p>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between border-y border-[#113224]/20 py-3 font-mono-tabular text-sm">
              <span>
                {activeLabel.paymentMethod === 'Cash on Delivery' &&
                activeLabel.paymentStatus === 'Unpaid'
                  ? 'COD COLLECT:'
                  : 'PREPAID:'}
              </span>
              <span className="text-lg font-bold text-[#113224]">
                {activeLabel.paymentMethod === 'Cash on Delivery' &&
                activeLabel.paymentStatus === 'Unpaid'
                  ? `৳${activeLabel.totalAmount.toLocaleString()}`
                  : '৳0 (Paid)'}
              </span>
            </div>
            <div className="no-print mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-[#113224] px-4 py-2 text-xs font-semibold uppercase text-white"
              >
                Print Label
              </button>
              <button
                type="button"
                onClick={() => setActiveLabel(null)}
                className="border border-[#113224]/25 px-4 py-2 text-xs font-semibold uppercase"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
