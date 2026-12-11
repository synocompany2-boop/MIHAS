import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileArchive, Globe, Printer, Server } from 'lucide-react';
import type {
  AbandonedCartRecord,
  AuditLogEntry,
  Campaign,
  Coupon,
  CourierProvider,
  CustomerRecord,
  EmployeeAccount,
  EmployeeRole,
  ExpenseCategory,
  ExpenseRecord,
  IntegrationStatus,
  NotificationLog,
  Order,
  StoreSettings,
} from '../../types/mihas.ts';

export const AdminAccountingTab: React.FC<{ token: string }> = ({ token }) => {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly' | 'all'>('monthly');
  const [data, setData] = useState<{
    summary: {
      productSales: number;
      productPurchaseCost: number;
      grossProfit: number;
      totalOperatingExpenses: number;
      loggedCourierExpenses: number;
      expensesByCategory: Record<ExpenseCategory, number>;
      refundsTotal: number;
      returnLosses: number;
      netProfit: number;
      pendingCod: number;
      collectedCod: number;
      onlinePayments: number;
      outstandingReceivables: number;
    };
    expenses: ExpenseRecord[];
    paymentTransactions: {
      orderNumber: string;
      customerName: string;
      paymentMethod: string;
      paymentStatus: string;
      transactionId: string;
      amount: number;
      status: string;
      createdAt: string;
    }[];
  } | null>(null);

  const [expForm, setExpForm] = useState({
    category: 'Packaging' as ExpenseCategory,
    title: '',
    amount: 0,
    date: new Date().toISOString().slice(0, 10),
    reference: '',
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/accounting?period=${period}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setData(await res.json());
  }, [token, period]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLogExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(expForm),
    });
    if (res.ok) {
      setExpForm({ ...expForm, title: '', amount: 0, reference: '' });
      await load();
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['MIHAS Financial Report', period.toUpperCase()],
      ['Product Sales (BDT)', String(data.summary.productSales)],
      ['Product Purchase Cost (COGS)', String(data.summary.productPurchaseCost)],
      ['Gross Profit', String(data.summary.grossProfit)],
      ['Operating Expenses', String(data.summary.totalOperatingExpenses)],
      ['Return Losses', String(data.summary.returnLosses)],
      ['Refunds', String(data.summary.refundsTotal)],
      ['Net Profit', String(data.summary.netProfit)],
      ['Pending COD', String(data.summary.pendingCod)],
      ['Collected COD', String(data.summary.collectedCod)],
      ['Online Payments', String(data.summary.onlinePayments)],
      [],
      ['Expense Date', 'Category', 'Title', 'Amount (BDT)', 'Recorded By'],
      ...data.expenses.map((e) => [e.date, e.category, e.title, String(e.amount), e.recordedBy]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mihas-financial-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!data) return <div className="p-8 text-sm">Loading MIHAS ledger...</div>;

  const s = data.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#113224]">
            Accounting, P&L & Cashflow Ledger
          </h2>
          <p className="text-xs text-[#162B22]/70">
            All profit, COGS, COD, and expense figures are computed strictly from real transactions.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className="border border-[#113224]/25 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
            <option value="all">All Time</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 border border-[#113224] bg-white px-4 py-2 text-xs font-semibold uppercase"
          >
            <Download className="h-3.5 w-3.5" /> Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-[#113224] px-4 py-2 text-xs font-semibold uppercase text-white"
          >
            <Printer className="h-3.5 w-3.5" /> PDF Print
          </button>
        </div>
      </div>

      {/* P&L Summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
        {[
          { label: 'Product Sales', value: s.productSales },
          { label: 'Purchase Cost', value: s.productPurchaseCost },
          { label: 'Gross Profit', value: s.grossProfit },
          { label: 'Operating Exp.', value: s.totalOperatingExpenses },
          { label: 'Return Losses', value: s.returnLosses },
          { label: 'Refunds', value: s.refundsTotal },
          { label: 'Net Profit', value: s.netProfit, highlight: true },
        ].map((c) => (
          <div
            key={c.label}
            className={`border p-4 ${
              c.highlight ? 'border-[#C5A059] bg-[#113224] text-[#FBF9F4]' : 'border-[#113224]/12 bg-white'
            }`}
          >
            <p className="text-[11px] opacity-75">{c.label}</p>
            <p className="mt-2 font-mono-tabular text-lg font-bold">
              ৳{c.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Cashflow Separation */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Pending COD', value: s.pendingCod },
          { label: 'Collected COD', value: s.collectedCod },
          { label: 'Online Payments', value: s.onlinePayments },
          { label: 'Outstanding Receivables', value: s.outstandingReceivables },
        ].map((cf) => (
          <div key={cf.label} className="border border-[#113224]/12 bg-white p-4">
            <p className="text-xs text-[#162B22]/70">{cf.label}</p>
            <p className="mt-1 font-mono-tabular text-xl font-bold text-[#113224]">
              ৳{cf.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Log Expense + Expense Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleLogExpense}
          className="no-print border border-[#113224]/12 bg-white p-6 space-y-3 lg:col-span-5 text-xs"
        >
          <h3 className="font-display text-xl font-semibold text-[#113224]">Log Business Expense</h3>
          <select
            value={expForm.category}
            onChange={(e) => setExpForm({ ...expForm, category: e.target.value as ExpenseCategory })}
            className="w-full border border-[#113224]/25 px-3 py-2"
          >
            {[
              'Packaging',
              'Courier',
              'Advertising',
              'Employee Salaries',
              'Office',
              'Return Losses',
              'Other',
            ].map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <input
            required
            value={expForm.title}
            onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
            placeholder="Expense Title (e.g. Banani Box & Woven Tags)"
            className="w-full border border-[#113224]/25 px-3 py-2"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              required
              min={1}
              value={expForm.amount || ''}
              onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })}
              placeholder="Amount (BDT)"
              className="border border-[#113224]/25 px-3 py-2 font-mono-tabular"
            />
            <input
              type="date"
              value={expForm.date}
              onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
              className="border border-[#113224]/25 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-[#113224] py-2.5 font-semibold uppercase tracking-wider text-white"
          >
            Record Expense
          </button>
        </form>

        <div className="border border-[#113224]/12 bg-white p-6 lg:col-span-7">
          <h3 className="font-display text-xl font-semibold text-[#113224]">Recorded Expenses</h3>
          <div className="mt-3 max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#113224]/15 text-[11px] uppercase text-[#162B22]/70">
                  <th className="py-2">Date</th>
                  <th className="py-2">Category</th>
                  <th className="py-2">Title</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#113224]/10">
                {data.expenses.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#162B22]/60">
                      No expenses recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.expenses.map((exp) => (
                    <tr key={exp.id}>
                      <td className="py-2 font-mono-tabular">{exp.date}</td>
                      <td className="py-2">{exp.category}</td>
                      <td className="py-2">{exp.title}</td>
                      <td className="py-2 text-right font-mono-tabular font-semibold">
                        ৳{exp.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminCourierAndPaymentsTab: React.FC<{ token: string }> = ({ token }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [orderId, setOrderId] = useState('');
  const [provider, setProvider] = useState<CourierProvider>('Manual Courier');
  const [mode, setMode] = useState<'manual' | 'api'>('manual');
  const [consignmentId, setConsignmentId] = useState('');
  const [courierCharge, setCourierCharge] = useState(70);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [ordRes, setRes] = await Promise.all([
      fetch('/api/admin/orders', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/admin/settings', { headers: { Authorization: `Bearer ${token}` } }),
    ]);
    if (ordRes.ok) {
      const d = await ordRes.json();
      setOrders(d.orders || []);
      if (!orderId && d.orders?.length > 0) setOrderId(d.orders[0].id);
    }
    if (setRes.ok) {
      const s = await setRes.json();
      setIntegrations(s.integrations);
    }
  }, [token, orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleBookCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setFeedback(null);
    const res = await fetch('/api/admin/courier/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ orderId, provider, mode, consignmentId, courierCharge }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Courier booking failed.');
      return;
    }
    setFeedback(`Booked ${data.order.orderNumber} with ${provider} (${consignmentId}).`);
    setConsignmentId('');
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl font-semibold text-[#113224]">
          Courier Dispatch & Payment Reconciliation
        </h2>
        <p className="text-xs text-[#162B22]/70">
          API adapters activate automatically when server secrets are configured; manual consignment
          entry is always available with zero fabricated tracking.
        </p>
      </div>

      {/* Integration & Payment Status Cards */}
      {integrations && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          {[
            {
              label: 'Cash on Delivery (COD)',
              ok: true,
              status: 'Active Nationwide',
            },
            {
              label: 'Pathao Courier API',
              ok: integrations.pathaoConfigured,
              status: integrations.pathaoConfigured ? 'Credentials Active' : 'Manual Consignment Ready',
            },
            {
              label: 'Steadfast Courier API',
              ok: integrations.steadfastConfigured,
              status: integrations.steadfastConfigured ? 'Credentials Active' : 'Manual Consignment Ready',
            },
          ].map((item) => (
            <div key={item.label} className="border border-[#113224]/12 bg-white p-3.5">
              <p className="font-semibold text-[#113224]">{item.label}</p>
              <p className={`mt-1 ${item.ok ? 'text-emerald-700 font-semibold' : 'text-amber-700'}`}>
                {item.status}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Book Courier Form */}
      <form
        onSubmit={handleBookCourier}
        className="border border-[#113224]/12 bg-white p-6 space-y-4 text-xs"
      >
        <h3 className="font-display text-xl font-semibold text-[#113224]">
          Create Courier Consignment
        </h3>
        {err && <p className="bg-red-50 p-2.5 text-red-800">{err}</p>}
        {feedback && <p className="bg-emerald-50 p-2.5 text-emerald-800">{feedback}</p>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <select
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            className="border border-[#113224]/25 px-3 py-2"
          >
            <option value="">Select Order...</option>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNumber} — {o.customerName}
              </option>
            ))}
          </select>

          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as CourierProvider)}
            className="border border-[#113224]/25 px-3 py-2"
          >
            {['Manual Courier', 'Pathao Courier', 'Steadfast Courier', 'RedX', 'Sundarban'].map(
              (p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              )
            )}
          </select>

          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'manual' | 'api')}
            className="border border-[#113224]/25 px-3 py-2"
          >
            <option value="manual">Manual Consignment Entry</option>
            <option value="api">Live Courier API</option>
          </select>

          <input
            value={consignmentId}
            onChange={(e) => setConsignmentId(e.target.value)}
            placeholder="Consignment / Parcel ID"
            className="border border-[#113224]/25 px-3 py-2 font-mono-tabular"
          />

          <input
            type="number"
            value={courierCharge}
            onChange={(e) => setCourierCharge(Number(e.target.value))}
            placeholder="Courier Charge (৳)"
            className="border border-[#113224]/25 px-3 py-2 font-mono-tabular"
          />
        </div>
        <button
          type="submit"
          disabled={!orderId}
          className="bg-[#113224] px-6 py-2.5 font-semibold uppercase tracking-wider text-white disabled:opacity-40"
        >
          Book Consignment
        </button>
      </form>

      {/* Shipments & Payments Table */}
      <div className="border border-[#113224]/12 bg-white p-6">
        <h3 className="font-display text-xl font-semibold text-[#113224]">
          Payment & Courier Ledger
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#113224]/15 text-[11px] uppercase text-[#162B22]/70">
                <th className="py-2">Order ID</th>
                <th className="py-2">Method & Status</th>
                <th className="py-2">Courier / Consignment</th>
                <th className="py-2 text-right">Order Total</th>
                <th className="py-2 text-right">Courier Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#113224]/10">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 font-mono-tabular font-semibold">{o.orderNumber}</td>
                  <td className="py-2.5">
                    {o.paymentMethod} · <span className="text-[#9C7934]">{o.paymentStatus}</span>
                  </td>
                  <td className="py-2.5 font-mono-tabular">
                    {o.consignmentId ? `${o.courierProvider} (${o.consignmentId})` : 'Not Booked'}
                  </td>
                  <td className="py-2.5 text-right font-mono-tabular font-semibold">
                    ৳{o.totalAmount.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right font-mono-tabular">
                    ৳{(o.courierCharge || 0).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface CustomerInquiryItem {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  subject: string;
  message: string;
  createdAt: string;
}

export const AdminCrmTab: React.FC<{ token: string }> = ({ token }) => {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<CustomerInquiryItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<string>('ALL');
  const [noteText, setNoteText] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [smsForm, setSmsForm] = useState({
    channel: 'WhatsApp' as 'SMS' | 'WhatsApp',
    recipient: '',
    message: '',
  });

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/crm', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setCustomers(data.customers || []);
      setOrders(data.orders || []);
      setInquiries(data.inquiries || []);
      setNotifications(data.notifications || []);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || null;

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const res = await fetch(`/api/admin/crm/customers/${selectedCustomer.id}/note`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text: noteText, followUpDate }),
    });
    if (res.ok) {
      setNoteText('');
      await load();
    }
  };

  const handleDispatchMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/crm/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(smsForm),
    });
    if (res.ok) {
      setSmsForm({ ...smsForm, recipient: '', message: '' });
      await load();
    }
  };

  const filteredCustomers = customers.filter((c) => {
    const matchesSegment = segmentFilter === 'ALL' || c.segment === segmentFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.mobile.toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.district || '').toLowerCase().includes(q) ||
      (c.thana || '').toLowerCase().includes(q) ||
      (c.address || '').toLowerCase().includes(q);
    return matchesSegment && matchesSearch;
  });

  const getCustomerOrders = (cust: CustomerRecord): Order[] =>
    orders.filter((o) => o.customerId === cust.id || o.mobile === cust.mobile);

  const exportCustomersCsv = () => {
    const rows = [
      [
        'Name',
        'Mobile',
        'Email',
        'District',
        'Thana',
        'Address',
        'Segment',
        'Total Orders',
        'Total Spending (BDT)',
        'Login Count',
        'Last Login',
        'Joined At',
      ],
      ...filteredCustomers.map((c) => [
        c.name,
        c.mobile,
        c.email || '',
        c.district || '',
        c.thana || '',
        c.address || '',
        c.segment,
        String(c.totalOrders),
        String(c.totalSpending),
        String(c.loginCount || 0),
        c.lastLoginAt || '',
        c.createdAt,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mihas-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const signedInCount = customers.filter((c) => c.hasAccount).length;
  const vipCount = customers.filter((c) => c.segment === 'VIP' || c.segment === 'Repeat').length;
  const selectedOrders = selectedCustomer ? getCustomerOrders(selectedCustomer) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#113224]">
            All Customer Information & CRM
          </h2>
          <p className="text-xs text-[#162B22]/70">
            Every customer who signs in with name & mobile or places an order is tracked with full contact, address, sign-in history, and order details.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCustomersCsv}
          className="inline-flex items-center gap-1.5 border border-[#113224] bg-white px-4 py-2 text-xs font-semibold uppercase"
        >
          <Download className="h-3.5 w-3.5" /> Export Customers CSV
        </button>
      </div>

      {/* Customer Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="border border-[#113224]/12 bg-white p-4">
          <p className="text-xs text-[#162B22]/70">Total Customers</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#113224]">
            {customers.length}
          </p>
        </div>
        <div className="border border-[#113224]/12 bg-white p-4">
          <p className="text-xs text-[#162B22]/70">Signed-In Members</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#113224]">
            {signedInCount}
          </p>
        </div>
        <div className="border border-[#113224]/12 bg-white p-4">
          <p className="text-xs text-[#162B22]/70">Repeat & VIP Clients</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#9C7934]">
            {vipCount}
          </p>
        </div>
        <div className="border border-[#113224]/12 bg-white p-4">
          <p className="text-xs text-[#162B22]/70">Client Inquiries</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#113224]">
            {inquiries.length}
          </p>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center gap-3 border border-[#113224]/12 bg-white p-4 text-xs">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer by name, mobile, email, district, or address..."
          className="flex-1 min-w-[240px] border border-[#113224]/25 px-3 py-2"
        />
        <select
          value={segmentFilter}
          onChange={(e) => setSegmentFilter(e.target.value)}
          className="border border-[#113224]/25 px-3 py-2 font-semibold"
        >
          <option value="ALL">All Segments</option>
          <option value="New">New</option>
          <option value="Repeat">Repeat</option>
          <option value="VIP">VIP</option>
          <option value="At-Risk">At-Risk</option>
        </select>
      </div>

      {/* Full Customers Table */}
      <div className="overflow-x-auto border border-[#113224]/12 bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#113224]/15 bg-[#FBF9F4] text-[11px] uppercase text-[#162B22]/70">
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Mobile & Email</th>
              <th className="px-4 py-3">Location / Address</th>
              <th className="px-4 py-3">Sign-Ins & Last Active</th>
              <th className="px-4 py-3">Segment</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3 text-right">Total Spend</th>
              <th className="px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#113224]/10">
            {filteredCustomers.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[#162B22]/60">
                  No matching customer profiles recorded yet.
                </td>
              </tr>
            ) : (
              filteredCustomers.map((c) => (
                <tr key={c.id} className="hover:bg-[#FBF9F4]/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#113224]">{c.name}</p>
                    <p className="text-[11px] text-[#162B22]/60">
                      Joined {new Date(c.createdAt).toLocaleDateString()} · Wishlist ({c.wishlist?.length || 0})
                      {c.referralSource ? ` · Link: ${c.referralSource}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mono-tabular font-semibold text-[#113224]">{c.mobile}</p>
                    <p className="text-[11px] text-[#162B22]/70">{c.email || '—'}</p>
                  </td>
                  <td className="px-4 py-3 max-w-[220px]">
                    {c.district || c.address ? (
                      <>
                        <p className="font-medium text-[#113224]">
                          {[c.thana, c.district].filter(Boolean).join(', ') || '—'}
                        </p>
                        <p className="truncate text-[11px] text-[#162B22]/65">{c.address || ''}</p>
                      </>
                    ) : (
                      <span className="text-[#162B22]/45">Not provided yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mono-tabular text-[#113224]">
                      {c.loginCount ? `${c.loginCount} sign-in(s)` : c.hasAccount ? 'Signed in' : 'Order Guest'}
                    </p>
                    <p className="text-[11px] text-[#162B22]/60">
                      {c.lastLoginAt
                        ? `Last: ${new Date(c.lastLoginAt).toLocaleString()}`
                        : c.lastOrderAt
                          ? `Order: ${new Date(c.lastOrderAt).toLocaleDateString()}`
                          : '—'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-[#9C7934] font-semibold">{c.segment}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">{c.totalOrders}</td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-semibold">
                    ৳{c.totalSpending.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomerId(c.id);
                        setFollowUpDate(c.followUpDate || '');
                      }}
                      className="bg-[#113224] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#FBF9F4] hover:bg-[#0B2319]"
                    >
                      Full Info
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Selected Customer Full Dossier */}
      {selectedCustomer && (
        <div className="border-2 border-[#C5A059] bg-white p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#113224]/15 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9C7934]">
                Complete Customer Dossier · {selectedCustomer.segment}
              </p>
              <h3 className="mt-1 font-display text-2xl font-semibold text-[#113224]">
                {selectedCustomer.name}
              </h3>
              <p className="font-mono-tabular text-[#162B22]/75">
                ID: {selectedCustomer.id} · Joined:{' '}
                {new Date(selectedCustomer.createdAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCustomerId(null)}
              className="border border-[#113224]/30 px-4 py-1.5 font-semibold uppercase text-[#113224]"
            >
              Close Dossier
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 bg-[#FBF9F4] p-4 border border-[#113224]/10">
            <div>
              <p className="font-semibold uppercase text-[#9C7934]">Contact Info</p>
              <p className="mt-1 font-mono-tabular font-semibold text-[#113224]">
                Mobile: {selectedCustomer.mobile}
              </p>
              <p className="text-[#162B22]/80">Email: {selectedCustomer.email || 'Not provided'}</p>
              <p className="text-[#162B22]/80">
                Sign-In Method: {selectedCustomer.signInMethod || 'name_mobile'} (
                {selectedCustomer.loginCount || 0} logins)
                {selectedCustomer.referralSource ? ` · Link: ${selectedCustomer.referralSource}` : ''}
              </p>
            </div>
            <div>
              <p className="font-semibold uppercase text-[#9C7934]">Delivery Address</p>
              <p className="mt-1 text-[#113224]">
                District: {selectedCustomer.district || 'Not saved'}
              </p>
              <p className="text-[#113224]">Thana: {selectedCustomer.thana || 'Not saved'}</p>
              <p className="text-[#162B22]/80">
                Address: {selectedCustomer.address || 'Not saved'}
              </p>
            </div>
            <div>
              <p className="font-semibold uppercase text-[#9C7934]">Purchase & Activity</p>
              <p className="mt-1 font-mono-tabular text-[#113224]">
                Orders: {selectedCustomer.totalOrders} · Spend: ৳
                {selectedCustomer.totalSpending.toLocaleString()}
              </p>
              <p className="text-[#162B22]/80">
                Wishlist Items: {selectedCustomer.wishlist?.length || 0}
              </p>
              <p className="text-[#162B22]/80">
                Last Sign-In:{' '}
                {selectedCustomer.lastLoginAt
                  ? new Date(selectedCustomer.lastLoginAt).toLocaleString()
                  : '—'}
              </p>
            </div>
          </div>

          {/* Customer Order History */}
          <div>
            <h4 className="font-display text-lg font-semibold text-[#113224]">
              Customer Order History ({selectedOrders.length})
            </h4>
            {selectedOrders.length === 0 ? (
              <p className="mt-2 text-[#162B22]/60">
                This customer has signed in and has not placed an order yet.
              </p>
            ) : (
              <div className="mt-2 overflow-x-auto border border-[#113224]/10">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#113224]/15 bg-[#FBF9F4] text-[11px] uppercase text-[#162B22]/70">
                      <th className="px-3 py-2">Order ID</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Items</th>
                      <th className="px-3 py-2">Payment</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#113224]/10">
                    {selectedOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="px-3 py-2 font-mono-tabular font-semibold text-[#113224]">
                          {ord.orderNumber}
                        </td>
                        <td className="px-3 py-2 font-mono-tabular">
                          {new Date(ord.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-3 py-2">
                          {ord.items.map((i) => `${i.name} (${i.size}/${i.color} ×${i.quantity})`).join(', ')}
                        </td>
                        <td className="px-3 py-2">
                          {ord.paymentMethod} ({ord.paymentStatus})
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#9C7934]">{ord.status}</td>
                        <td className="px-3 py-2 text-right font-mono-tabular font-semibold">
                          ৳{ord.totalAmount.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* CRM Notes & Complaints */}
          <form onSubmit={handleSaveNote} className="space-y-3 border-t border-[#113224]/12 pt-4">
            <h4 className="font-display text-lg font-semibold text-[#113224]">
              CRM Notes & Follow-Up
            </h4>
            {selectedCustomer.notes.length > 0 && (
              <ul className="space-y-1.5 bg-[#FBF9F4] p-3">
                {selectedCustomer.notes.map((n) => (
                  <li key={n.id} className="flex justify-between gap-4 border-b border-[#113224]/10 pb-1 last:border-0">
                    <span>
                      <strong>{n.author}:</strong> {n.text}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#162B22]/60">
                      {new Date(n.createdAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add note or customer preference..."
                className="border border-[#113224]/25 px-3 py-2 sm:col-span-2"
              />
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-[#113224] px-4 py-2 text-white font-semibold uppercase"
              >
                Save Note / Follow-Up
              </button>
              <button
                type="button"
                onClick={() =>
                  setSmsForm((prev) => ({ ...prev, recipient: selectedCustomer.mobile }))
                }
                className="border border-[#113224]/25 px-4 py-2 font-semibold uppercase text-[#113224]"
              >
                Message {selectedCustomer.mobile}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Client Inquiries + SMS/WhatsApp Dispatch */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="border border-[#113224]/12 bg-white p-6 text-xs">
          <h3 className="font-display text-xl font-semibold text-[#113224]">
            Customer Inquiries ({inquiries.length})
          </h3>
          <ul className="mt-3 max-h-56 space-y-2.5 overflow-y-auto">
            {inquiries.length === 0 ? (
              <li className="text-[#162B22]/60">No contact form inquiries yet.</li>
            ) : (
              inquiries.map((inq) => (
                <li key={inq.id} className="border-b border-[#113224]/10 pb-2">
                  <p className="font-semibold text-[#113224]">
                    {inq.name} · <span className="font-mono-tabular">{inq.mobile}</span>
                  </p>
                  <p className="font-medium text-[#9C7934]">{inq.subject}</p>
                  <p className="text-[#162B22]/75">{inq.message}</p>
                </li>
              ))
            )}
          </ul>
        </div>

        <form
          onSubmit={handleDispatchMessage}
          className="border border-[#113224]/12 bg-white p-6 space-y-3 text-xs"
        >
          <h3 className="font-display text-xl font-semibold text-[#113224]">
            SMS & WhatsApp Dispatch
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={smsForm.channel}
              onChange={(e) =>
                setSmsForm({ ...smsForm, channel: e.target.value as 'SMS' | 'WhatsApp' })
              }
              className="border border-[#113224]/25 px-3 py-2"
            >
              <option value="WhatsApp">WhatsApp Business</option>
              <option value="SMS">SMS Gateway</option>
            </select>
            <input
              required
              value={smsForm.recipient}
              onChange={(e) => setSmsForm({ ...smsForm, recipient: e.target.value })}
              placeholder="Recipient Mobile (017...)"
              className="border border-[#113224]/25 px-3 py-2"
            />
          </div>
          <textarea
            required
            rows={2}
            value={smsForm.message}
            onChange={(e) => setSmsForm({ ...smsForm, message: e.target.value })}
            placeholder="Message body..."
            className="w-full border border-[#113224]/25 px-3 py-2"
          />
          <button type="submit" className="bg-[#113224] px-5 py-2 font-semibold uppercase text-white">
            Send / Queue Notification
          </button>
        </form>

        <div className="border border-[#113224]/12 bg-white p-6 text-xs">
          <h3 className="font-display text-xl font-semibold text-[#113224]">Notification Log</h3>
          <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto">
            {notifications.map((n) => (
              <li key={n.id} className="border-b border-[#113224]/10 pb-2">
                <span className="font-semibold">{n.channel}</span> → {n.recipient} ·{' '}
                <span className="text-[#9C7934]">{n.status}</span>
                <p className="text-[#162B22]/70">{n.message}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

export const AdminMarketingTab: React.FC<{ token: string }> = ({ token }) => {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCartRecord[]>([]);
  const [couponForm, setCouponForm] = useState({
    code: '',
    type: 'percentage' as 'percentage' | 'fixed',
    value: 15,
    minSpend: 3000,
    expiresAt: '2027-12-31',
    description: '',
  });
  const [campForm, setCampForm] = useState({
    name: '',
    type: 'Festival Offer' as Campaign['type'],
    discountText: '',
  });

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/marketing', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setCoupons(data.coupons || []);
      setCampaigns(data.campaigns || []);
      setAbandonedCarts(data.abandonedCarts || []);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(couponForm),
    });
    if (res.ok) {
      setCouponForm({ ...couponForm, code: '', description: '' });
      await load();
    }
  };

  const createCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(campForm),
    });
    if (res.ok) {
      setCampForm({ name: '', type: 'Festival Offer', discountText: '' });
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-3xl font-semibold text-[#113224]">
        Marketing Automation & Coupons
      </h2>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="border border-[#113224]/12 bg-white p-6 space-y-4 text-xs">
          <h3 className="font-display text-xl font-semibold text-[#113224]">Discount Coupons</h3>
          <form onSubmit={createCoupon} className="grid grid-cols-2 gap-2">
            <input
              required
              value={couponForm.code}
              onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
              placeholder="Code (e.g. EID15)"
              className="border border-[#113224]/25 px-3 py-2 uppercase"
            />
            <select
              value={couponForm.type}
              onChange={(e) => setCouponForm({ ...couponForm, type: e.target.value as 'percentage' | 'fixed' })}
              className="border border-[#113224]/25 px-3 py-2"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed (BDT)</option>
            </select>
            <input
              type="number"
              required
              value={couponForm.value}
              onChange={(e) => setCouponForm({ ...couponForm, value: Number(e.target.value) })}
              placeholder="Discount Value"
              className="border border-[#113224]/25 px-3 py-2"
            />
            <input
              type="number"
              value={couponForm.minSpend}
              onChange={(e) => setCouponForm({ ...couponForm, minSpend: Number(e.target.value) })}
              placeholder="Min Spend (BDT)"
              className="border border-[#113224]/25 px-3 py-2"
            />
            <button type="submit" className="bg-[#113224] py-2 font-semibold uppercase text-white col-span-2">
              Create Coupon
            </button>
          </form>

          <ul className="divide-y divide-[#113224]/10">
            {coupons.map((c) => (
              <li key={c.id} className="py-2 flex justify-between">
                <div>
                  <span className="font-mono-tabular font-bold text-[#113224]">{c.code}</span> —{' '}
                  {c.description}
                </div>
                <span className="font-mono-tabular text-[#9C7934]">Used {c.usageCount}x</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="border border-[#113224]/12 bg-white p-6 space-y-4 text-xs">
          <h3 className="font-display text-xl font-semibold text-[#113224]">
            Campaigns & Abandoned Carts
          </h3>
          <form onSubmit={createCampaign} className="grid grid-cols-1 gap-2">
            <input
              required
              value={campForm.name}
              onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
              placeholder="Campaign Name (e.g. Eid-ul-Fitr Heritage Release)"
              className="border border-[#113224]/25 px-3 py-2"
            />
            <input
              required
              value={campForm.discountText}
              onChange={(e) => setCampForm({ ...campForm, discountText: e.target.value })}
              placeholder="Offer Message"
              className="border border-[#113224]/25 px-3 py-2"
            />
            <button type="submit" className="bg-[#113224] py-2 font-semibold uppercase text-white">
              Launch Campaign
            </button>
          </form>

          <ul className="divide-y divide-[#113224]/10">
            {campaigns.map((cp) => (
              <li key={cp.id} className="py-2">
                <p className="font-semibold text-[#113224]">{cp.name}</p>
                <p className="text-[#162B22]/70">{cp.discountText}</p>
              </li>
            ))}
          </ul>

          <div className="border-t border-[#113224]/15 pt-3">
            <p className="font-semibold text-[#9C7934]">
              Tracked Active / Abandoned Sessions ({abandonedCarts.length})
            </p>
            {abandonedCarts.slice(0, 5).map((ac) => (
              <div key={ac.id} className="mt-1 flex justify-between font-mono-tabular">
                <span>
                  {ac.customerName || 'Guest'} · {ac.itemsCount} pcs
                </span>
                <span>
                  ৳{ac.cartValue.toLocaleString()} ({ac.recovered ? 'Recovered' : 'Open'})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminEmployeesTab: React.FC<{ token: string }> = ({ token }) => {
  const [employees, setEmployees] = useState<EmployeeAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'Sales Officer' as EmployeeRole,
    password: '',
  });
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/employees', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setEmployees(data.employees || []);
      setAuditLogs(data.auditLogs || []);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const createEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const res = await fetch('/api/admin/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Could not create employee.');
      return;
    }
    setForm({ name: '', email: '', phone: '', role: 'Sales Officer', password: '' });
    await load();
  };

  const toggleActive = async (emp: EmployeeAccount) => {
    await fetch(`/api/admin/employees/${emp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ active: !emp.active }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-3xl font-semibold text-[#113224]">
        Employee RBAC & Security Audit Logs
      </h2>

      <form onSubmit={createEmployee} className="border border-[#113224]/12 bg-white p-6 space-y-3 text-xs">
        <h3 className="font-display text-xl font-semibold text-[#113224]">Create Staff Account</h3>
        {err && <p className="bg-red-50 p-2 text-red-800">{err}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Staff Name"
            className="border border-[#113224]/25 px-3 py-2"
          />
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Staff Email"
            className="border border-[#113224]/25 px-3 py-2"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as EmployeeRole })}
            className="border border-[#113224]/25 px-3 py-2"
          >
            {[
              'Super Admin',
              'Admin',
              'Manager',
              'Sales Officer',
              'Inventory Officer',
              'Accountant',
              'Customer Support',
              'Warehouse Staff',
            ].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Password (min 8 chars)"
            className="border border-[#113224]/25 px-3 py-2"
          />
          <button type="submit" className="bg-[#113224] px-4 py-2 font-semibold uppercase text-white">
            Add Staff
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="border border-[#113224]/12 bg-white p-6 text-xs">
          <h3 className="font-display text-xl font-semibold text-[#113224]">Staff Directory</h3>
          <ul className="mt-3 divide-y divide-[#113224]/10">
            {employees.map((e) => (
              <li key={e.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold text-[#113224]">
                    {e.name} · <span className="text-[#9C7934]">{e.role}</span>
                  </p>
                  <p className="text-[#162B22]/65">{e.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleActive(e)}
                  className="border border-[#113224]/25 px-2.5 py-1 text-xs"
                >
                  {e.active ? 'Active' : 'Disabled'}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="border border-[#113224]/12 bg-white p-6 text-xs">
          <h3 className="font-display text-xl font-semibold text-[#113224]">System Audit Trail</h3>
          <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">
            {auditLogs.map((a) => (
              <li key={a.id} className="border-b border-[#113224]/10 pb-2">
                <span className="font-semibold text-[#113224]">{a.action}</span> — {a.details}
                <p className="text-[11px] text-[#162B22]/60">
                  {a.actorName} ({a.actorRole}) · {new Date(a.timestamp).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsTab: React.FC<{ token: string; onSettingsSaved: () => void }> = ({
  token,
  onSettingsSaved,
}) => {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [exportingTarget, setExportingTarget] = useState<'static-site' | 'website' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [readyExport, setReadyExport] = useState<{
    url: string;
    filename: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((d) => setSettings(d.settings));
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavedMsg(null);
    setSaveError(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(settings),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      if (data.settings) setSettings(data.settings);
      setSavedMsg('MIHAS configuration updated and synchronized with storefront.');
      onSettingsSaved();
    } else {
      setSaveError(data.error || 'Could not save store configuration.');
    }
  };

  const handleExportWebsiteZip = async (target: 'static-site' | 'website') => {
    setExportingTarget(target);
    setExportError(null);
    setExportStatus(null);
    try {
      const res = await fetch('/api/admin/download-ticket', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ target }),
      });
      const data = (await res.json()) as {
        downloadUrl?: string;
        filename?: string;
        error?: string;
      };
      if (!res.ok || !data.downloadUrl || !data.filename) {
        setExportError(data.error || 'Could not package website archive.');
        return;
      }
      const label =
        target === 'static-site'
          ? 'Static Hosting Bundle (HTML, CSS & Assets)'
          : 'Full-Stack Website Source & Server';
      setReadyExport({ url: data.downloadUrl, filename: data.filename, label });

      const a = document.createElement('a');
      a.href = data.downloadUrl;
      a.download = data.filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        a.remove();
      }, 1500);

      setExportStatus(
        `${label} ZIP archive is downloading (${data.filename}). If your browser blocks auto-download, use the Save button below.`
      );
    } catch {
      setExportError('Network error while packaging website ZIP archive.');
    } finally {
      setExportingTarget(null);
    }
  };

  if (!settings) return <div className="p-8 text-sm">Loading store configuration...</div>;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="space-y-6 border border-[#113224]/12 bg-white p-7 text-xs">
      <div className="flex items-center justify-between border-b border-[#113224]/15 pb-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#113224]">
            MIHAS Store & Automation Settings
          </h2>
          <p className="text-[#162B22]/70">
            Configure storefront identity, Bangladesh delivery rates, stock trigger, and analytics IDs.
          </p>
        </div>
        <button
          type="submit"
          className="bg-[#113224] px-6 py-2.5 font-semibold uppercase tracking-wider text-white"
        >
          Save Configuration
        </button>
      </div>

      {savedMsg && <p className="bg-emerald-50 p-3 text-emerald-800">{savedMsg}</p>}
      {saveError && <p className="bg-red-50 p-3 text-red-800">{saveError}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="font-semibold uppercase text-[#113224]">Website Name</label>
          <input
            value={settings.websiteName}
            onChange={(e) => setSettings({ ...settings, websiteName: e.target.value })}
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Tagline</label>
          <input
            value={settings.tagline}
            onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Contact Phone</label>
          <input
            value={settings.contactPhone}
            onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Contact Email</label>
          <input
            value={settings.contactEmail}
            onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Announcement Bar Copy (EN)</label>
          <input
            value={settings.announcementText}
            onChange={(e) => setSettings({ ...settings, announcementText: e.target.value })}
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Announcement Bar Copy (BN)</label>
          <input
            value={settings.cms.announcementTextBn}
            onChange={(e) =>
              setSettings({ ...settings, cms: { ...settings.cms, announcementTextBn: e.target.value } })
            }
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="font-semibold uppercase text-[#113224]">Business Address</label>
          <input
            value={settings.businessAddress}
            onChange={(e) => setSettings({ ...settings, businessAddress: e.target.value })}
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Inside Dhaka Delivery (৳)</label>
          <input
            type="number"
            value={settings.insideDhakaCharge}
            onChange={(e) => setSettings({ ...settings, insideDhakaCharge: Number(e.target.value) })}
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2 font-mono-tabular"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Outside Dhaka Delivery (৳)</label>
          <input
            type="number"
            value={settings.outsideDhakaCharge}
            onChange={(e) => setSettings({ ...settings, outsideDhakaCharge: Number(e.target.value) })}
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2 font-mono-tabular"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Free Delivery Threshold (৳)</label>
          <input
            type="number"
            value={settings.freeDeliveryThreshold}
            onChange={(e) =>
              setSettings({ ...settings, freeDeliveryThreshold: Number(e.target.value) })
            }
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2 font-mono-tabular"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Stock Deduction Trigger</label>
          <select
            value={settings.stockDeductionTrigger}
            onChange={(e) =>
              setSettings({
                ...settings,
                stockDeductionTrigger: e.target.value as 'on_confirmed' | 'on_order_placed',
              })
            }
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          >
            <option value="on_confirmed">On Order Confirmation (Recommended)</option>
            <option value="on_order_placed">Immediately on Order Placement</option>
          </select>
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Facebook Pixel ID</label>
          <input
            value={settings.facebookPixelId}
            onChange={(e) => setSettings({ ...settings, facebookPixelId: e.target.value })}
            placeholder="Optional Pixel ID"
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold uppercase text-[#113224]">Google Analytics ID</label>
          <input
            value={settings.googleAnalyticsId}
            onChange={(e) => setSettings({ ...settings, googleAnalyticsId: e.target.value })}
            placeholder="G-XXXXXXXXXX"
            className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
          />
        </div>
      </div>
    </form>

    {/* Package & Export Website ZIP for Hosting Anywhere */}
    <div className="border border-[#C5A059]/60 bg-[#113224] p-7 text-[#FBF9F4] space-y-5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E2C483]">
            Portable Website Export · Host Anywhere
          </p>
          <h3 className="font-display text-2xl font-semibold">
            Package &amp; Export Entire Website (.zip)
          </h3>
          <p className="text-[#FBF9F4]/80 leading-relaxed">
            Bundle your compiled HTML, CSS, JavaScript, brand logos, hero imagery, product photography,
            and active storefront catalog into a downloadable ZIP archive ready to upload to cPanel,
            Netlify, Vercel, GitHub Pages, Cloudflare Pages, or any web server.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exportingTarget !== null}
            onClick={() => void handleExportWebsiteZip('static-site')}
            className="inline-flex items-center gap-2 bg-[#C5A059] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#0B2319] hover:bg-[#E2C483] disabled:opacity-50"
          >
            <Globe className="h-4 w-4" />
            <span>
              {exportingTarget === 'static-site'
                ? 'Building HTML/CSS/Assets...'
                : 'Export HTML, CSS & Assets (.zip)'}
            </span>
          </button>

          <button
            type="button"
            disabled={exportingTarget !== null}
            onClick={() => void handleExportWebsiteZip('website')}
            className="inline-flex items-center gap-2 border border-[#E2C483]/70 bg-[#0B2319] px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#E2C483] hover:bg-[#E2C483] hover:text-[#0B2319] disabled:opacity-50"
          >
            <Server className="h-4 w-4" />
            <span>
              {exportingTarget === 'website'
                ? 'Packaging Full Source...'
                : 'Export Full Source + Server (.zip)'}
            </span>
          </button>
        </div>
      </div>

      {exportError && (
        <div className="border border-red-400/60 bg-red-950/60 px-4 py-3 text-red-200">
          {exportError}
        </div>
      )}

      {exportStatus && (
        <div className="border border-emerald-400/50 bg-emerald-950/40 px-4 py-3 text-emerald-200">
          {exportStatus}
        </div>
      )}

      {readyExport && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E2C483] bg-[#0B2319] p-4">
          <div className="space-y-0.5">
            <p className="font-semibold text-[#E2C483] flex items-center gap-1.5">
              <FileArchive className="h-4 w-4" />
              <span>
                {readyExport.label}:{' '}
                <span className="font-mono-tabular text-white">{readyExport.filename}</span>
              </span>
            </p>
            <p className="text-[#FBF9F4]/70">
              Direct download link active for 2 minutes. Click Save if the download prompt did not open automatically.
            </p>
          </div>
          <a
            href={readyExport.url}
            download={readyExport.filename}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#E2C483] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#0B2319] hover:bg-[#C5A059]"
          >
            <Download className="h-4 w-4" />
            <span>Save {readyExport.filename}</span>
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 border-t border-[#FBF9F4]/15 pt-4 sm:grid-cols-2 text-[11px] text-[#FBF9F4]/75">
        <div className="border border-[#FBF9F4]/15 bg-[#0B2319]/60 p-3.5 space-y-1">
          <p className="font-semibold uppercase tracking-wider text-[#E2C483]">
            Static Hosting Bundle (HTML, CSS &amp; Assets)
          </p>
          <p>
            Includes <code className="text-white">index.html</code>, compiled CSS &amp; JS bundles,
            all brand/product images, <code className="text-white">storefront-data.json</code>,{' '}
            <code className="text-white">_redirects</code>, and <code className="text-white">.htaccess</code>.
            Unzip and upload directly to cPanel <code className="text-white">public_html</code>, Netlify, Vercel, or Cloudflare Pages.
          </p>
        </div>
        <div className="border border-[#FBF9F4]/15 bg-[#0B2319]/60 p-3.5 space-y-1">
          <p className="font-semibold uppercase tracking-wider text-[#E2C483]">
            Full-Stack Source + Node Server
          </p>
          <p>
            Includes complete React + Express source code, live order processing, CRM, accounting,
            admin console, and one-click startup launchers (<code className="text-white">START-WEBSITE.bat</code>) for VPS or cloud hosting.
          </p>
        </div>
      </div>
    </div>
  </div>
  );
};
