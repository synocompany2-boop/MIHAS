import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Package,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { MihasLogo } from '../components/MihasLogo.tsx';
import { ProductCard } from '../components/HeaderFooterCart.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { BD_DISTRICTS, COPY } from '../data/bdLocations.ts';
import type { Order, PaymentMethod } from '../types/mihas.ts';

export const CartPage: React.FC = () => {
  const { cart, cartSubtotal, updateCartQuantity, removeFromCart, navigate, settings } = useStore();
  const threshold = settings?.freeDeliveryThreshold || 5000;

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-12">
      <h1 className="font-display text-4xl font-semibold text-[#113224]">Shopping Bag</h1>
      <p className="mt-1 text-sm text-[#162B22]/70">
        {cartSubtotal >= threshold
          ? 'Your order qualifies for complimentary nationwide delivery.'
          : `Add ৳${(threshold - cartSubtotal).toLocaleString()} more to unlock complimentary delivery.`}
      </p>

      {cart.length === 0 ? (
        <div className="mt-8 border border-[#113224]/12 bg-white p-14 text-center">
          <p className="font-display text-2xl text-[#113224]">Your shopping bag is currently empty.</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-6 bg-[#113224] px-8 py-3 text-xs font-semibold tracking-[0.16em] uppercase text-[#FBF9F4]"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="divide-y divide-[#113224]/12 border border-[#113224]/12 bg-white px-6 lg:col-span-8">
            {cart.map((item) => (
              <div
                key={`${item.productId}-${item.size}-${item.color}`}
                className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="h-24 w-20 object-cover bg-[#F3EFE4]"
                  />
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[#113224]">{item.name}</h2>
                    <p className="mt-1 text-xs text-[#162B22]/65">
                      SKU: {item.sku} · Size {item.size} · {item.color}
                    </p>
                    <p className="mt-1 font-mono-tabular text-sm text-[#113224]">
                      ৳{item.unitPrice.toLocaleString()} each
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-6">
                  <div className="inline-flex items-center border border-[#113224]/20">
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQuantity(item.sku, item.size, item.color, item.quantity - 1)
                      }
                      className="p-2 text-[#113224]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-4 font-mono-tabular text-sm font-semibold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQuantity(item.sku, item.size, item.color, item.quantity + 1)
                      }
                      className="p-2 text-[#113224]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="font-mono-tabular text-base font-bold text-[#113224]">
                    ৳{(item.unitPrice * item.quantity).toLocaleString()}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.sku, item.size, item.color)}
                    className="text-[#162B22]/45 hover:text-red-700"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="h-fit border border-[#113224]/12 bg-white p-7 lg:col-span-4">
            <h2 className="font-display text-2xl font-semibold text-[#113224]">Bag Summary</h2>
            <div className="mt-5 space-y-3 border-b border-[#113224]/10 pb-5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#162B22]/75">Subtotal</span>
                <span className="font-mono-tabular font-semibold">
                  ৳{cartSubtotal.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#162B22]/75">Estimated Delivery</span>
                <span className="text-xs text-[#162B22]/70">Calculated at checkout</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="mt-6 w-full bg-[#113224] py-3.5 text-xs font-semibold tracking-[0.16em] uppercase text-[#FBF9F4] hover:bg-[#0B2319]"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    clearCart,
    navigate,
    settings,
    gatewayStatus,
    customer,
    customerToken,
    abandonedSessionId,
    lastOrderReceipt,
    setLastOrderReceipt,
    refreshStorefront,
    language,
  } = useStore();

  const districts = Object.keys(BD_DISTRICTS);
  const [customerName, setCustomerName] = useState(customer?.name || '');
  const [mobile, setMobile] = useState(customer?.mobile || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [district, setDistrict] = useState(customer?.district || 'Dhaka');
  const [thana, setThana] = useState(customer?.thana || BD_DISTRICTS.Dhaka[0]);
  const [address, setAddress] = useState(customer?.address || '');
  const [instructions, setInstructions] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<
    'Inside Dhaka' | 'Outside Dhaka' | 'Express Courier'
  >('Inside Dhaka');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on Delivery');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; description: string } | null>(null);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => `ord-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);

  const availableThanas = useMemo(() => BD_DISTRICTS[district] || ['Sadar'], [district]);

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    const firstThana = (BD_DISTRICTS[nextDistrict] || ['Sadar'])[0];
    setThana(firstThana);
    setDeliveryMethod(nextDistrict === 'Dhaka' ? 'Inside Dhaka' : 'Outside Dhaka');
  };

  const isDhaka = district.toLowerCase() === 'dhaka';
  const baseDelivery = isDhaka
    ? settings?.insideDhakaCharge ?? 70
    : settings?.outsideDhakaCharge ?? 130;
  const computedDelivery =
    deliveryMethod === 'Express Courier' ? baseDelivery + (isDhaka ? 60 : 80) : baseDelivery;
  const discountAmount = appliedCoupon?.discount || 0;
  const freeThreshold = settings?.freeDeliveryThreshold ?? 5000;
  const deliveryCharge = cartSubtotal - discountAmount >= freeThreshold ? 0 : computedDelivery;
  const taxAmount = Math.round(
    ((cartSubtotal - discountAmount) * (settings?.taxRatePercent ?? 0)) / 100
  );
  const finalTotal = Math.max(0, cartSubtotal - discountAmount + deliveryCharge + taxAmount);

  const handleApplyCoupon = async () => {
    setCouponMessage(null);
    if (!couponInput.trim()) return;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotal: cartSubtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCouponMessage(data.error || 'Invalid coupon.');
        setAppliedCoupon(null);
      } else {
        setAppliedCoupon({
          code: data.code,
          discount: data.discountAmount,
          description: data.description,
        });
        setCouponMessage(`Applied ${data.code}: -৳${data.discountAmount.toLocaleString()}`);
      }
    } catch {
      setCouponMessage('Could not validate coupon right now.');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (cart.length === 0) {
      setError('Your bag is empty.');
      return;
    }
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customerToken) headers.Authorization = `Bearer ${customerToken}`;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          idempotencyKey,
          abandonedCartSessionId: abandonedSessionId,
          customerName,
          mobile,
          email: email || undefined,
          district,
          thana,
          address,
          instructions: instructions || undefined,
          items: cart.map((c) => ({
            productId: c.productId,
            size: c.size,
            color: c.color,
            quantity: c.quantity,
          })),
          couponCode: appliedCoupon?.code,
          deliveryMethod,
          paymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to place order.');
        return;
      }
      setLastOrderReceipt(data.order as Order);
      clearCart();
      await refreshStorefront();
    } catch {
      setError('Network error submitting your order.');
    } finally {
      setSubmitting(false);
    }
  };

  // Show Invoice / Confirmation Receipt immediately after successful order
  if (lastOrderReceipt && cart.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12">
        <div className="border border-[#C5A059]/60 bg-white p-8 sm:p-10 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#113224]/15 pb-6">
            <div>
              <MihasLogo variant="dark" size="md" showTagline />
              <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#113224]">
                <CheckCircle2 className="h-4 w-4 text-[#9C7934]" />
                Order Confirmed — Preparing Dispatch
              </p>
            </div>
            <div className="text-right font-mono-tabular">
              <p className="text-xs uppercase tracking-wider text-[#162B22]/60">Official Invoice</p>
              <p className="text-lg font-bold text-[#113224]">{lastOrderReceipt.orderNumber}</p>
              <p className="text-xs text-[#162B22]/60">
                {new Date(lastOrderReceipt.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9C7934]">
                Recipient Details
              </p>
              <p className="mt-1 font-semibold text-[#113224]">{lastOrderReceipt.customerName}</p>
              <p className="font-mono-tabular text-[#162B22]/80">{lastOrderReceipt.mobile}</p>
              <p className="mt-1 text-[#162B22]/80">
                {lastOrderReceipt.address}, {lastOrderReceipt.thana}, {lastOrderReceipt.district}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9C7934]">
                Payment & Delivery
              </p>
              <p className="mt-1 text-[#113224]">Method: {lastOrderReceipt.paymentMethod}</p>
              <p className="text-[#162B22]/80">Payment Status: {lastOrderReceipt.paymentStatus}</p>
              <p className="text-[#162B22]/80">Service: {lastOrderReceipt.deliveryMethod}</p>
            </div>
          </div>

          <table className="mt-6 w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-[#113224]/15 text-left text-xs uppercase tracking-wider text-[#162B22]/70">
                <th className="py-3">Item</th>
                <th className="py-3">Variant</th>
                <th className="py-3 text-right">Qty</th>
                <th className="py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#113224]/10">
              {lastOrderReceipt.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-3 font-medium text-[#113224]">{item.name}</td>
                  <td className="py-3 text-xs text-[#162B22]/70">
                    {item.size} / {item.color}
                  </td>
                  <td className="py-3 text-right font-mono-tabular">{item.quantity}</td>
                  <td className="py-3 text-right font-mono-tabular font-semibold">
                    ৳{(item.unitPrice * item.quantity).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-6 flex flex-col items-end space-y-1.5 border-t border-[#113224]/15 pt-4 text-sm font-mono-tabular">
            <div className="flex w-64 justify-between">
              <span className="text-[#162B22]/70">Subtotal</span>
              <span>৳{lastOrderReceipt.subtotal.toLocaleString()}</span>
            </div>
            {lastOrderReceipt.discountAmount > 0 && (
              <div className="flex w-64 justify-between text-[#9C7934]">
                <span>Discount ({lastOrderReceipt.couponCode})</span>
                <span>-৳{lastOrderReceipt.discountAmount.toLocaleString()}</span>
              </div>
            )}
            <div className="flex w-64 justify-between">
              <span className="text-[#162B22]/70">Delivery</span>
              <span>
                {lastOrderReceipt.deliveryCharge === 0
                  ? 'Complimentary'
                  : `৳${lastOrderReceipt.deliveryCharge.toLocaleString()}`}
              </span>
            </div>
            <div className="flex w-64 justify-between border-t border-[#113224]/15 pt-2 text-base font-bold text-[#113224]">
              <span>Total Payable</span>
              <span>৳{lastOrderReceipt.totalAmount.toLocaleString()}</span>
            </div>
          </div>

          <div className="no-print mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#113224]/10 pt-6">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 border border-[#113224] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#113224]"
            >
              <Printer className="h-4 w-4" />
              <span>Print Invoice</span>
            </button>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => navigate('/track-order')}
                className="border border-[#113224]/25 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#113224]"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => {
                  setLastOrderReceipt(null);
                  navigate('/shop');
                }}
                className="bg-[#113224] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FBF9F4]"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] px-6 py-12">
      <div className="border-b border-[#113224]/15 pb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <MihasLogo variant="dark" size="sm" />
          <h1 className="mt-3 font-display text-3xl font-semibold text-[#113224]">
            {COPY[language].checkoutTitle}
          </h1>
          <p className="mt-1 text-xs text-[#162B22]/70">{COPY[language].guestNotice}</p>
        </div>
      </div>

      {cart.length === 0 ? (
        <div className="mt-10 border border-[#113224]/12 bg-white p-12 text-center">
          <p className="font-display text-2xl text-[#113224]">Your bag is empty.</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-5 bg-[#113224] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#FBF9F4]"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <form onSubmit={handlePlaceOrder} className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            {/* Delivery Information */}
            <div className="border border-[#113224]/12 bg-white p-7">
              <h2 className="font-display text-2xl font-semibold text-[#113224]">
                1. Delivery Information
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Tariqul Islam"
                    className="mt-1.5 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#113224] focus:border-[#113224] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+880 17XX-XXXXXX"
                    className="mt-1.5 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#113224] focus:border-[#113224] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                    District *
                  </label>
                  <select
                    value={district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="mt-1.5 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#113224]"
                  >
                    {districts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                    Thana / Area *
                  </label>
                  <select
                    value={thana}
                    onChange={(e) => setThana(e.target.value)}
                    className="mt-1.5 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#113224]"
                  >
                    {availableThanas.map((th) => (
                      <option key={th} value={th}>
                        {th}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                    Full Delivery Address *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Flat, Road, Block / Sector"
                    className="mt-1.5 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#113224] focus:border-[#113224] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                    Email (Optional for Invoice)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#113224]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Call upon arrival at gate"
                    className="mt-1.5 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm text-[#113224]"
                  />
                </div>
              </div>
            </div>

            {/* Delivery & Payment Options */}
            <div className="border border-[#113224]/12 bg-white p-7">
              <h2 className="font-display text-2xl font-semibold text-[#113224]">
                2. Delivery & Payment Method
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(['Inside Dhaka', 'Outside Dhaka', 'Express Courier'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDeliveryMethod(opt)}
                    className={`border p-3.5 text-left transition-colors ${
                      deliveryMethod === opt
                        ? 'border-[#113224] bg-[#113224] text-[#FBF9F4]'
                        : 'border-[#113224]/20 bg-[#FBF9F4] text-[#113224]'
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider">{opt}</p>
                    <p className="mt-1 text-xs opacity-75">
                      {opt === 'Express Courier' ? 'Same/Next-Day Priority' : '24–72 Hours'}
                    </p>
                  </button>
                ))}
              </div>

              <div className="mt-6 space-y-2.5">
                {(
                  [
                    {
                      method: 'Cash on Delivery' as PaymentMethod,
                      configured: true,
                      note: 'Pay in cash upon receiving your parcel.',
                    },
                    {
                      method: 'bKash' as PaymentMethod,
                      configured: gatewayStatus.bkashConfigured,
                      note: gatewayStatus.bkashConfigured
                        ? 'Verified bKash merchant checkout.'
                        : 'Awaiting server bKash merchant credentials.',
                    },
                    {
                      method: 'Nagad' as PaymentMethod,
                      configured: gatewayStatus.nagadConfigured,
                      note: gatewayStatus.nagadConfigured
                        ? 'Verified Nagad merchant checkout.'
                        : 'Awaiting server Nagad merchant credentials.',
                    },
                    {
                      method: 'SSLCommerz' as PaymentMethod,
                      configured: gatewayStatus.sslcommerzConfigured,
                      note: gatewayStatus.sslcommerzConfigured
                        ? 'Cards / MFS via SSLCommerz.'
                        : 'Awaiting server SSLCommerz store credentials.',
                    },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.method}
                    type="button"
                    disabled={!pm.configured}
                    onClick={() => setPaymentMethod(pm.method)}
                    className={`flex w-full items-center justify-between border p-4 text-left transition-colors ${
                      paymentMethod === pm.method
                        ? 'border-[#113224] bg-[#113224]/5 ring-1 ring-[#113224]'
                        : 'border-[#113224]/15 bg-white'
                    } ${!pm.configured ? 'cursor-not-allowed opacity-55' : ''}`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#113224]">{pm.method}</p>
                      <p className="text-xs text-[#162B22]/70">{pm.note}</p>
                    </div>
                    <span className="text-xs font-semibold text-[#9C7934]">
                      {pm.configured ? (paymentMethod === pm.method ? 'Selected' : 'Select') : 'Not Configured'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <div className="h-fit border border-[#113224]/12 bg-white p-7 lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold text-[#113224]">Order Summary</h2>
            <div className="mt-4 divide-y divide-[#113224]/10">
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.size}-${item.color}`}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#113224]">{item.name}</p>
                    <p className="text-xs text-[#162B22]/65">
                      {item.size} · {item.color} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold text-[#113224]">
                    ৳{(item.unitPrice * item.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon */}
            <div className="mt-5 border-t border-[#113224]/10 pt-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                Privilege / Coupon Code
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Try HERITAGE10"
                  className="flex-1 border border-[#113224]/25 bg-[#FBF9F4] px-3 py-2 text-sm uppercase text-[#113224]"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="border border-[#113224] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#113224] hover:bg-[#113224] hover:text-[#FBF9F4]"
                >
                  Apply
                </button>
              </div>
              {couponMessage && <p className="mt-2 text-xs text-[#9C7934]">{couponMessage}</p>}
            </div>

            {/* Totals */}
            <div className="mt-5 space-y-2.5 border-t border-[#113224]/12 pt-5 text-sm font-mono-tabular">
              <div className="flex justify-between">
                <span className="text-[#162B22]/75">Subtotal</span>
                <span>৳{cartSubtotal.toLocaleString()}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#9C7934]">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span>-৳{discountAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#162B22]/75">Delivery ({deliveryMethod})</span>
                <span>{deliveryCharge === 0 ? 'Complimentary' : `৳${deliveryCharge.toLocaleString()}`}</span>
              </div>
              {taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#162B22]/75">VAT / Tax</span>
                  <span>৳{taxAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#113224]/15 pt-3 text-lg font-bold text-[#113224]">
                <span>Total</span>
                <span>৳{finalTotal.toLocaleString()}</span>
              </div>
            </div>

            {error && (
              <div className="mt-4 border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 w-full bg-[#113224] py-4 text-xs font-bold tracking-[0.18em] uppercase text-[#FBF9F4] transition-colors hover:bg-[#0B2319] disabled:opacity-50"
            >
              {submitting ? 'Confirming Order...' : COPY[language].placeOrder}
            </button>

            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-[#162B22]/65">
              <ShieldCheck className="h-4 w-4 text-[#9C7934]" />
              <span>Protected stock reservation · Instant Order ID</span>
            </p>
          </div>
        </form>
      )}
    </div>
  );
};

export const OrderTrackingPage: React.FC = () => {
  const [orderNumber, setOrderNumber] = useState('');
  const [mobile, setMobile] = useState('');
  const [tracked, setTracked] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&mobile=${encodeURIComponent(mobile)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setTracked(null);
        setError(data.error || 'Order not found.');
      } else {
        setTracked(data.order);
      }
    } catch {
      setError('Unable to check order status right now.');
    } finally {
      setLoading(false);
    }
  };

  const steps = ['Pending', 'Confirmed', 'Processing', 'Ready to Ship', 'Shipped', 'Delivered'];

  return (
    <div className="mx-auto max-w-3xl px-6 py-14">
      <div className="text-center">
        <p className="text-xs font-semibold tracking-[0.22em] uppercase text-[#9C7934]">
          Live Dispatch Status
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#113224]">
          Track Your MIHAS Order
        </h1>
        <p className="mt-2 text-sm text-[#162B22]/75">
          Enter your unique Order ID (e.g. MIHAS-20261211-1001) and the mobile number used at checkout.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="mt-8 grid grid-cols-1 gap-4 border border-[#113224]/15 bg-white p-6 sm:grid-cols-12"
      >
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order ID (MIHAS-...)"
          className="border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm uppercase sm:col-span-5"
        />
        <input
          type="tel"
          required
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="Mobile Number"
          className="border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm sm:col-span-4"
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-[#113224] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FBF9F4] sm:col-span-3"
        >
          {loading ? 'Checking...' : 'Track'}
        </button>
      </form>

      {error && (
        <div className="mt-4 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {tracked && (
        <div className="mt-8 border border-[#113224]/15 bg-white p-7">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#113224]/12 pb-4">
            <div>
              <p className="font-mono-tabular text-lg font-bold text-[#113224]">
                {tracked.orderNumber}
              </p>
              <p className="text-xs text-[#162B22]/70">
                {tracked.customerName} · {tracked.thana}, {tracked.district}
              </p>
            </div>
            <span className="border border-[#C5A059] bg-[#C5A059]/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#113224]">
              {tracked.status}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-6">
            {steps.map((step, i) => {
              const currentIdx = steps.indexOf(tracked.status);
              const reached = currentIdx >= i;
              return (
                <div
                  key={step}
                  className={`border p-3 text-center text-xs ${
                    reached
                      ? 'border-[#113224] bg-[#113224] text-[#FBF9F4]'
                      : 'border-[#113224]/15 bg-[#FBF9F4] text-[#162B22]/55'
                  }`}
                >
                  {step}
                </div>
              );
            })}
          </div>

          {tracked.consignmentId && (
            <div className="mt-6 flex items-center gap-3 border border-[#113224]/12 bg-[#FBF9F4] p-4 text-sm">
              <Truck className="h-5 w-5 text-[#9C7934]" />
              <div>
                <p className="font-semibold text-[#113224]">
                  {tracked.courierProvider} · Consignment {tracked.consignmentId}
                </p>
                <p className="text-xs text-[#162B22]/70">
                  {tracked.trackingStatus || 'Handed over to courier partner'}
                </p>
              </div>
            </div>
          )}

          <div className="mt-6 border-t border-[#113224]/10 pt-4 text-sm">
            <p className="font-semibold text-[#113224]">Activity Timeline</p>
            <ul className="mt-2 space-y-2 text-xs text-[#162B22]/75">
              {tracked.auditHistory.map((h) => (
                <li key={h.id} className="flex justify-between gap-4">
                  <span>
                    <strong>{h.action}:</strong> {h.note}
                  </span>
                  <span className="font-mono-tabular shrink-0">
                    {new Date(h.timestamp).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export const AuthAndAccountPages: React.FC<{ mode: 'login' | 'register' | 'account' }> = ({
  mode,
}) => {
  const {
    customer,
    customerToken,
    customerOrders,
    loginCustomer,
    logoutCustomer,
    refreshCustomerProfile,
    navigate,
    language,
  } = useStore();
  const [name, setName] = useState(customer?.name || '');
  const [mobile, setMobile] = useState(customer?.mobile || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [district, setDistrict] = useState(customer?.district || 'Dhaka');
  const [thana, setThana] = useState(customer?.thana || BD_DISTRICTS.Dhaka[0]);
  const [address, setAddress] = useState(customer?.address || '');
  const [profileSaved, setProfileSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const districts = Object.keys(BD_DISTRICTS);
  const availableThanas = useMemo(() => BD_DISTRICTS[district] || ['Sadar'], [district]);

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    setThana((BD_DISTRICTS[nextDistrict] || ['Sadar'])[0]);
  };

  const handleCustomerSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/customer-signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), mobile: mobile.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Sign in failed.');
        return;
      }
      loginCustomer(data.token, data.customer);
      navigate('/account');
    } catch {
      setError('Network error signing in.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    setError(null);
    setProfileSaved(null);
    setBusy(true);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify({ name, email, district, thana, address }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update profile.');
        return;
      }
      await refreshCustomerProfile();
      setProfileSaved(
        language === 'bn'
          ? 'আপনার তথ্য সফলভাবে সংরক্ষিত হয়েছে।'
          : 'Your profile details have been updated.'
      );
    } catch {
      setError('Network error updating profile.');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'account') {
    if (!customer) {
      return (
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <h1 className="font-display text-3xl font-semibold text-[#113224]">Client Account</h1>
          <p className="mt-2 text-sm text-[#162B22]/75">
            Sign in with your name and mobile number to view your MIHAS profile and order history.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-6 bg-[#113224] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-[#FBF9F4]"
          >
            Sign In
          </button>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-[1100px] px-6 py-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#113224]/15 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9C7934]">
              MIHAS Client Profile · {customer.segment}
            </p>
            <h1 className="mt-1 font-display text-4xl font-semibold text-[#113224]">
              {language === 'bn' ? `স্বাগতম, ${customer.name}` : `Welcome, ${customer.name}`}
            </h1>
            <p className="text-sm font-mono-tabular text-[#162B22]/70">
              {customer.mobile}
              {customer.email ? ` · ${customer.email}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={logoutCustomer}
            className="border border-[#113224]/30 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#113224] hover:bg-[#113224] hover:text-white transition-colors"
          >
            {language === 'bn' ? 'সাইন আউট' : 'Sign Out'}
          </button>
        </div>

        {/* Editable Customer Details */}
        <form onSubmit={handleSaveProfile} className="mt-8 border border-[#113224]/12 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#113224]/10 pb-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#113224]">
                {language === 'bn' ? 'আমার প্রোফাইল ও ডেলিভারি তথ্য' : 'Profile & Delivery Details'}
              </h2>
              <p className="text-xs text-[#162B22]/65">
                {language === 'bn'
                  ? 'আপনার ঠিকানা ও তথ্য আপডেট করলে চেকআউটে স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।'
                  : 'Keep your delivery details saved for faster express checkout.'}
              </p>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="bg-[#113224] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#FBF9F4]"
            >
              {busy
                ? language === 'bn'
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : language === 'bn'
                  ? 'তথ্য সংরক্ষণ করুন'
                  : 'Save Details'}
            </button>
          </div>

          {error && <p className="mt-3 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}
          {profileSaved && (
            <p className="mt-3 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{profileSaved}</p>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
            <div>
              <label className="font-semibold uppercase text-[#113224]">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Mobile Number</label>
              <input
                type="text"
                disabled
                value={customer.mobile}
                className="mt-1 w-full border border-[#113224]/15 bg-[#113224]/5 px-3 py-2 text-sm font-mono-tabular text-[#162B22]/70"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Email (Optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">District</label>
              <select
                value={district}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3 py-2 text-sm"
              >
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Thana / Area</label>
              <select
                value={thana}
                onChange={(e) => setThana(e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3 py-2 text-sm"
              >
                {availableThanas.map((th) => (
                  <option key={th} value={th}>
                    {th}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Full Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House, Road, Block"
                className="mt-1 w-full border border-[#113224]/25 bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </form>

        <h2 className="mt-10 font-display text-2xl font-semibold text-[#113224]">
          {language === 'bn' ? 'অর্ডার ইতিহাস' : 'Order History'}
        </h2>
        {customerOrders.length === 0 ? (
          <div className="mt-4 border border-[#113224]/12 bg-white p-8 text-center">
            <Package className="mx-auto h-8 w-8 text-[#C5A059]" />
            <p className="mt-2 text-sm text-[#162B22]/75">
              {language === 'bn'
                ? 'আপনার অ্যাকাউন্ট থেকে এখনো কোনো অর্ডার করা হয়নি।'
                : 'No orders placed under your account yet.'}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {customerOrders.map((o) => (
              <div key={o.id} className="border border-[#113224]/12 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-mono-tabular text-base font-bold text-[#113224]">
                      {o.orderNumber}
                    </p>
                    <p className="text-xs text-[#162B22]/65">
                      {new Date(o.createdAt).toLocaleString()} · {o.paymentMethod}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#9C7934]">
                      {o.status}
                    </span>
                    <span className="font-mono-tabular text-base font-bold text-[#113224]">
                      ৳{o.totalAmount.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-14">
      <div className="border border-[#113224]/15 bg-white p-8">
        <MihasLogo variant="dark" size="sm" />
        <h1 className="mt-5 font-display text-3xl font-semibold text-[#113224]">
          {language === 'bn' ? 'কাস্টমার সাইন ইন' : 'Client Sign In'}
        </h1>
        <p className="mt-1 text-xs text-[#162B22]/70">
          {language === 'bn'
            ? 'আপনার নাম এবং মোবাইল নাম্বার দিয়ে প্রবেশ করুন।'
            : 'Sign in with your full name and mobile number.'}
        </p>

        {error && (
          <div className="mt-4 border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleCustomerSignIn} className="mt-6 space-y-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={language === 'bn' ? 'আপনার নাম' : 'Full Name'}
            className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
          />
          <input
            type="tel"
            required
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder={language === 'bn' ? 'মোবাইল নাম্বার (017...)' : 'Mobile Number (017...)'}
            className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm font-mono-tabular"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-[#113224] py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#FBF9F4]"
          >
            {busy ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const WishlistPage: React.FC = () => {
  const { products, wishlist, navigate } = useStore();
  const saved = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-12 lg:px-8">
      <h1 className="font-display text-4xl font-semibold text-[#113224]">Saved Wishlist</h1>
      {saved.length === 0 ? (
        <div className="mt-8 border border-[#113224]/12 bg-white p-14 text-center">
          <p className="font-display text-2xl text-[#113224]">No saved pieces yet.</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-5 bg-[#113224] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#FBF9F4]"
          >
            Explore Catalog
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {saved.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
};
