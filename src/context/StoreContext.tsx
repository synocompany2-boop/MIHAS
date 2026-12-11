import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  Campaign,
  CartItem,
  CustomerRecord,
  Language,
  Order,
  PublicProduct,
  StoreSettings,
} from '../types/mihas.ts';

interface StoreContextValue {
  route: string;
  navigate: (path: string) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  products: PublicProduct[];
  settings: StoreSettings | null;
  campaigns: Campaign[];
  gatewayStatus: {
    bkashConfigured: boolean;
    nagadConfigured: boolean;
    sslcommerzConfigured: boolean;
  };
  loading: boolean;
  refreshStorefront: (broadcast?: boolean) => Promise<void>;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (item: CartItem) => void;
  updateCartQuantity: (sku: string, size: string, color: string, qty: number) => void;
  removeFromCart: (sku: string, size: string, color: string) => void;
  clearCart: () => void;
  cartSubtotal: number;
  cartCount: number;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  customerToken: string | null;
  customer: CustomerRecord | null;
  customerOrders: Order[];
  customerSessionLoading: boolean;
  loginCustomer: (token: string, customer: CustomerRecord) => void;
  logoutCustomer: () => void;
  refreshCustomerProfile: () => Promise<void>;
  abandonedSessionId: string;
  lastOrderReceipt: Order | null;
  setLastOrderReceipt: (order: Order | null) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'mihas_cart_v1';
const WISHLIST_STORAGE_KEY = 'mihas_wishlist_v1';
const LANG_STORAGE_KEY = 'mihas_lang_v1';
const SESSION_TRACK_KEY = 'mihas_cart_session_v1';

function getOrCreateSessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_TRACK_KEY);
    if (existing) return existing;
    const created = `sess-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(SESSION_TRACK_KEY, created);
    return created;
  } catch {
    return `sess-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [language, setLangState] = useState<Language>(() => {
    try {
      return (localStorage.getItem(LANG_STORAGE_KEY) as Language) || 'en';
    } catch {
      return 'en';
    }
  });
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState({
    bkashConfigured: false,
    nagadConfigured: false,
    sslcommerzConfigured: false,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Customer auth token kept strictly in React memory (never localStorage); persisted across visits via HttpOnly cookie
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customer, setCustomer] = useState<CustomerRecord | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [customerSessionLoading, setCustomerSessionLoading] = useState<boolean>(true);
  const [lastOrderReceipt, setLastOrderReceipt] = useState<Order | null>(null);
  const [abandonedSessionId] = useState<string>(() => getOrCreateSessionId());

  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setRoute(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLangState(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshStorefront = useCallback(async (broadcast = false) => {
    try {
      try {
        const res = await fetch('/api/storefront/init', { cache: 'no-store' });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = await res.json();
          setProducts(data.products || []);
          setSettings(data.settings || null);
          setCampaigns(data.campaigns || []);
          if (data.integrations) setGatewayStatus(data.integrations);
          if (broadcast) {
            try {
              localStorage.setItem('mihas_store_sync_ts', String(Date.now()));
              if (typeof BroadcastChannel !== 'undefined') {
                const bc = new BroadcastChannel('mihas-store-sync');
                bc.postMessage({ ts: Date.now() });
                bc.close();
              }
            } catch {
              // ignore broadcast errors
            }
          }
          return;
        }
      } catch {
        // Fallback to static snapshot below when hosted without backend API
      }

      const staticRes = await fetch('/storefront-data.json', { cache: 'no-store' });
      if (staticRes.ok) {
        const staticData = await staticRes.json();
        setProducts(staticData.products || []);
        setSettings(staticData.settings || null);
        setCampaigns(staticData.campaigns || []);
      }
    } catch (err) {
      console.error('Failed to load storefront:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStorefront();
  }, [refreshStorefront]);

  // Real-time synchronization across Admin & Customer tabs and across devices
  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshStorefront();
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'mihas_store_sync_ts') {
        void refreshStorefront();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('storage', onStorage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('mihas-store-sync');
        bc.onmessage = () => {
          void refreshStorefront();
        };
      } catch {
        bc = null;
      }
    }

    let eventSource: EventSource | null = null;
    let firstEvent = true;
    if (typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource('/api/storefront/events');
        eventSource.onmessage = () => {
          if (firstEvent) {
            firstEvent = false;
            return;
          }
          void refreshStorefront();
        };
        eventSource.onerror = () => {
          // On static hosting where SSE endpoint is absent, close cleanly instead of spinning
          if (eventSource && eventSource.readyState === EventSource.CLOSED) {
            eventSource.close();
          }
        };
      } catch {
        eventSource = null;
      }
    }

    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('storage', onStorage);
      if (bc) bc.close();
      if (eventSource) eventSource.close();
    };
  }, [refreshStorefront]);

  // Apply Admin theme colors dynamically to CSS custom properties
  useEffect(() => {
    const cms = settings?.cms;
    if (!cms) return;
    const root = document.documentElement.style;
    if (cms.primaryColor) root.setProperty('--mihas-forest', cms.primaryColor);
    if (cms.accentColor) root.setProperty('--mihas-gold', cms.accentColor);
    if (cms.backgroundColor) root.setProperty('--mihas-ivory', cms.backgroundColor);
    if (cms.textColor) root.setProperty('--mihas-dark-green', cms.textColor);
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
    if (cart.length > 0) {
      const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const timer = setTimeout(() => {
        void fetch('/api/abandoned-carts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: abandonedSessionId,
            customerName: customer?.name,
            mobile: customer?.mobile,
            itemsCount: cart.reduce((s, i) => s + i.quantity, 0),
            cartValue: subtotal,
          }),
        }).catch(() => undefined);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [cart, abandonedSessionId, customer]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  const addToCart = useCallback((item: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.productId === item.productId && c.size === item.size && c.color === item.color
      );
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
        return next;
      }
      return [...prev, item];
    });
    setCartOpen(true);
  }, []);

  const updateCartQuantity = useCallback(
    (sku: string, size: string, color: string, qty: number) => {
      setCart((prev) =>
        qty <= 0
          ? prev.filter((c) => !(c.sku === sku && c.size === size && c.color === color))
          : prev.map((c) =>
              c.sku === sku && c.size === size && c.color === color ? { ...c, quantity: qty } : c
            )
      );
    },
    []
  );

  const removeFromCart = useCallback((sku: string, size: string, color: string) => {
    setCart((prev) => prev.filter((c) => !(c.sku === sku && c.size === size && c.color === color)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const next = prev.includes(productId)
          ? prev.filter((id) => id !== productId)
          : [...prev, productId];
        if (customerToken) {
          void fetch('/api/account/wishlist', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${customerToken}`,
            },
            body: JSON.stringify({ wishlist: next }),
          }).catch(() => undefined);
        }
        return next;
      });
    },
    [customerToken]
  );

  const refreshCustomerProfile = useCallback(async () => {
    if (!customerToken || customerToken.startsWith('static-')) return;
    try {
      const res = await fetch('/api/account/me', {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCustomer(data.customer);
        setCustomerOrders(data.orders || []);
      }
    } catch {
      // ignore
    }
  }, [customerToken]);

  const loginCustomer = useCallback((token: string, cust: CustomerRecord) => {
    setCustomerToken(token);
    setCustomer(cust);
    if (cust.wishlist && cust.wishlist.length > 0) {
      setWishlist((prev) => Array.from(new Set([...prev, ...cust.wishlist])));
    }
    if (token.startsWith('static-')) {
      try {
        localStorage.setItem(
          'mihas_static_visitor_v1',
          JSON.stringify({ name: cust.name, mobile: cust.mobile })
        );
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      try {
        const res = await fetch('/api/auth/customer-session');
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json();
          if (!cancelled && data.authenticated && data.token && data.customer) {
            setCustomerToken(data.token);
            setCustomer(data.customer);
            setCustomerOrders(data.orders || []);
            if (Array.isArray(data.customer.wishlist) && data.customer.wishlist.length > 0) {
              setWishlist((prev) => Array.from(new Set([...prev, ...data.customer.wishlist])));
            }
          }
          return;
        }
      } catch {
        // ignore network errors
      }

      // Static-host fallback only when backend /api/auth/customer-session is absent
      try {
        const raw = localStorage.getItem('mihas_static_visitor_v1');
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw) as { name?: string; mobile?: string };
          if (parsed.name && parsed.mobile) {
            setCustomerToken(`static-${Date.now()}`);
            setCustomer({
              id: `cust-static-${Date.now()}`,
              name: parsed.name,
              mobile: parsed.mobile,
              hasAccount: true,
              totalOrders: 0,
              totalSpending: 0,
              segment: 'New',
              notes: [],
              complaints: [],
              wishlist: [],
              createdAt: new Date().toISOString(),
            });
          }
        }
      } catch {
        // ignore
      }
    };

    void restoreSession().finally(() => {
      if (!cancelled) setCustomerSessionLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (customerToken) {
      void refreshCustomerProfile();
    }
  }, [customerToken, refreshCustomerProfile]);

  const logoutCustomer = useCallback(() => {
    void fetch('/api/auth/customer-logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    }).catch(() => undefined);
    try {
      localStorage.removeItem('mihas_static_visitor_v1');
    } catch {
      // ignore
    }
    setCustomerToken(null);
    setCustomer(null);
    setCustomerOrders([]);
  }, []);

  const cartSubtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        route,
        navigate,
        language,
        setLanguage,
        products,
        settings,
        campaigns,
        gatewayStatus,
        loading,
        refreshStorefront,
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        cartSubtotal,
        cartCount,
        wishlist,
        toggleWishlist,
        customerToken,
        customer,
        customerOrders,
        customerSessionLoading,
        loginCustomer,
        logoutCustomer,
        refreshCustomerProfile,
        abandonedSessionId,
        lastOrderReceipt,
        setLastOrderReceipt,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
