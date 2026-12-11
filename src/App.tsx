/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect } from 'react';
import { CustomerEntryGate } from './components/CustomerEntryGate.tsx';
import { CartDrawer, StoreFooter, StoreHeader } from './components/HeaderFooterCart.tsx';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { AdminDashboard } from './pages/admin/AdminDashboard.tsx';
import {
  AuthAndAccountPages,
  CartPage,
  CheckoutPage,
  OrderTrackingPage,
  WishlistPage,
} from './pages/CheckoutAndAccountPages.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutPage, ContactPage, FaqPage, PolicyPage } from './pages/InfoPages.tsx';
import { ProductDetailPage, ShopPage } from './pages/ShopAndProductPages.tsx';

const MihasRouter: React.FC = () => {
  const { route, settings, customer, customerToken, customerSessionLoading } = useStore();
  const cleanPath = route.split('?')[0].replace(/\/+$/, '') || '/';

  useEffect(() => {
    const brand = settings?.websiteName || 'MIHAS';
    const titles: Record<string, string> = {
      '/': `${brand} — Heritage in Every Thread | Luxury Men's Fashion`,
      '/shop': `Shop All Products | ${brand}`,
      '/cart': `Shopping Bag | ${brand}`,
      '/checkout': `Express Checkout | ${brand}`,
      '/track-order': `Track Your Order | ${brand}`,
      '/wishlist': `Wishlist | ${brand}`,
      '/login': `Client Sign In | ${brand}`,
      '/register': `Create Account | ${brand}`,
      '/account': `My Account & Orders | ${brand}`,
      '/about': `Our Heritage | ${brand}`,
      '/contact': `Contact Concierge | ${brand}`,
      '/faq': `FAQ | ${brand}`,
      '/return-policy': `Return & Refund Policy | ${brand}`,
      '/privacy-policy': `Privacy Policy | ${brand}`,
      '/terms': `Terms & Conditions | ${brand}`,
      '/admin': `Operations & Admin Console | ${brand}`,
    };
    document.title = titles[cleanPath] || `${brand} — Heritage in Every Thread`;
  }, [cleanPath, settings]);

  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return <AdminDashboard />;
  }

  if (customerSessionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF9F4] text-[#113224]">
        <div className="text-center space-y-2">
          <p className="font-display text-3xl font-semibold tracking-[0.22em]">
            {settings?.websiteName || 'MIHAS'}
          </p>
          <p className="text-xs uppercase tracking-[0.2em] text-[#9C7934]">
            {settings?.tagline || 'HERITAGE IN EVERY THREAD'}
          </p>
        </div>
      </div>
    );
  }

  if (!customer || !customerToken) {
    return <CustomerEntryGate />;
  }

  let page: React.ReactNode = <HomePage />;
  if (cleanPath === '/store' || cleanPath === '/welcome') {
    page = <HomePage />;
  } else if (cleanPath === '/shop') {
    page = <ShopPage />;
  } else if (cleanPath.startsWith('/category/')) {
    const slug = cleanPath.replace('/category/', '');
    page = <ShopPage categorySlug={slug} />;
  } else if (cleanPath.startsWith('/product/')) {
    const slug = cleanPath.replace('/product/', '');
    page = <ProductDetailPage slug={slug} />;
  } else if (cleanPath === '/cart') {
    page = <CartPage />;
  } else if (cleanPath === '/checkout') {
    page = <CheckoutPage />;
  } else if (cleanPath === '/track-order') {
    page = <OrderTrackingPage />;
  } else if (cleanPath === '/wishlist') {
    page = <WishlistPage />;
  } else if (cleanPath === '/login' || cleanPath === '/register' || cleanPath === '/account') {
    page = <AuthAndAccountPages mode="account" />;
  } else if (cleanPath === '/about') {
    page = <AboutPage />;
  } else if (cleanPath === '/contact') {
    page = <ContactPage />;
  } else if (cleanPath === '/faq') {
    page = <FaqPage />;
  } else if (cleanPath === '/return-policy') {
    page = <PolicyPage type="return" />;
  } else if (cleanPath === '/privacy-policy') {
    page = <PolicyPage type="privacy" />;
  } else if (cleanPath === '/terms') {
    page = <PolicyPage type="terms" />;
  }

  const bgColor = settings?.cms?.backgroundColor || '#FBF9F4';
  const textColor = settings?.cms?.textColor || '#162B22';

  return (
    <div
      className="flex min-h-screen flex-col transition-colors duration-300"
      style={{ backgroundColor: bgColor, color: textColor }}
    >
      <StoreHeader />
      <main className="flex-1">{page}</main>
      <StoreFooter />
      <CartDrawer />
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <MihasRouter />
    </StoreProvider>
  );
}
