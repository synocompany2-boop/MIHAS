import React, { useState } from 'react';
import {
  Heart,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { COPY } from '../data/bdLocations.ts';
import type { PublicProduct } from '../types/mihas.ts';
import { MihasLogo } from './MihasLogo.tsx';

export const ProductCard: React.FC<{ product: PublicProduct }> = ({ product }) => {
  const { navigate, language, wishlist, toggleWishlist, settings } = useStore();
  const [imgError, setImgError] = useState(false);
  const isWishlisted = wishlist.includes(product.id);
  const activePrice =
    product.discountPrice && product.discountPrice < product.sellingPrice
      ? product.discountPrice
      : product.sellingPrice;
  const primaryColor = settings?.cms?.primaryColor || '#113224';
  const accentColor = settings?.cms?.accentColor || '#C5A059';
  const brandName = settings?.websiteName || 'MIHAS';

  const displayName = language === 'bn' ? product.nameBn : product.name;

  return (
    <article className="group flex flex-col bg-white border border-[#113224]/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-12px_rgba(17,50,36,0.14)]">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3EFE4]">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.slug}`)}
          className="block h-full w-full text-left focus-visible:outline-2 focus-visible:outline-[#113224]"
          aria-label={displayName}
        >
          {!imgError && product.images[0] ? (
            <img
              src={product.images[0]}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-[#FBF9F4]"
              style={{ backgroundColor: primaryColor }}
            >
              <span className="font-display text-xl tracking-[0.2em]" style={{ color: accentColor }}>
                {brandName}
              </span>
              <span className="mt-2 text-xs text-[#FBF9F4]/80">{displayName}</span>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center bg-white/90 text-[#113224] backdrop-blur-sm transition-colors hover:bg-[#113224] hover:text-[#FBF9F4]"
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#C5A059] text-[#C5A059]' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#162B22]/60">
            <span className="uppercase tracking-[0.14em]">{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {product.totalStock > 0
                ? product.totalStock <= product.lowStockThreshold
                  ? COPY[language].lowStock
                  : COPY[language].inStock
                : COPY[language].outOfStock}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/product/${product.slug}`)}
            className="mt-2 block text-left font-display text-xl font-semibold leading-snug transition-colors hover:opacity-80"
            style={{ color: primaryColor }}
          >
            {displayName}
          </button>
        </div>

        <div className="mt-4 flex items-baseline justify-between border-t border-[#113224]/10 pt-3">
          <div className="flex items-baseline gap-2.5 font-mono-tabular">
            <span className="text-base font-semibold" style={{ color: primaryColor }}>
              ৳{activePrice.toLocaleString()}
            </span>
            {product.discountPrice && product.discountPrice < product.sellingPrice && (
              <span className="text-xs text-[#162B22]/45 line-through">
                ৳{product.sellingPrice.toLocaleString()}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate(`/product/${product.slug}`)}
            className="text-xs font-semibold tracking-[0.12em] uppercase underline underline-offset-4 transition-colors hover:opacity-75 whitespace-nowrap shrink-0"
            style={{ color: primaryColor, textDecorationColor: accentColor }}
          >
            {language === 'bn' ? 'দেখুন' : 'View'}
          </button>
        </div>
      </div>
    </article>
  );
};

export const StoreHeader: React.FC = () => {
  const {
    navigate,
    route,
    language,
    setLanguage,
    settings,
    cartCount,
    setCartOpen,
    wishlist,
    customer,
    products,
  } = useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const t = COPY[language];
  const matchedProducts =
    searchQuery.trim().length >= 2
      ? products
          .filter(
            (p) =>
              p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.sku.toLowerCase().includes(searchQuery.toLowerCase())
          )
          .slice(0, 5)
      : [];

  return (
    <>
      {!bannerDismissed && settings?.cms?.showAnnouncementBar !== false && (
        <div
          className="no-print relative flex h-8 items-center justify-center px-8 text-[11px] font-medium tracking-[0.12em] text-[#FBF9F4]"
          style={{ backgroundColor: settings?.cms?.primaryColor || '#113224' }}
        >
          <span className="truncate">
            {language === 'bn'
              ? settings?.cms?.announcementTextBn ||
                settings?.announcementText ||
                '৫,০০০ টাকার বেশি অর্ডারে সারাদেশে ফ্রি ডেলিভারি · বাংলাদেশে তৈরি'
              : settings?.announcementText ||
                'Complimentary nationwide delivery on orders above ৳5,000 · Crafted in Bangladesh'}
          </span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#E2C483] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="no-print sticky top-0 z-40 border-b border-[#113224]/12 bg-[#FBF9F4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-8">
          {/* Zone 1: Official MIHAS Brand Mark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-10 w-10 items-center justify-center text-[#113224] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-left focus-visible:outline-2 focus-visible:outline-[#113224]"
            >
              <MihasLogo variant="dark" size="sm" />
            </button>
          </div>

          {/* Zone 2: 5 Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#162B22]">
            {[
              { label: t.navShop, path: '/shop' },
              { label: t.navCollections, path: '/category/new-arrivals' },
              { label: t.navTrack, path: '/track-order' },
              { label: t.navStory, path: '/about' },
              { label: t.navContact, path: '/contact' },
            ].map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#113224] ${
                    active
                      ? 'text-[#113224] underline decoration-[#C5A059] decoration-2 underline-offset-8'
                      : 'text-[#162B22]/80'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact Utility + Primary Bag Action */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
              className="px-2 py-1.5 text-xs font-semibold tracking-wider text-[#113224] border border-[#113224]/20 hover:border-[#113224] transition-colors whitespace-nowrap shrink-0"
              aria-label="Toggle language"
            >
              {language === 'en' ? 'বাংলা' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search catalog"
              className="flex h-10 w-10 items-center justify-center text-[#113224] hover:bg-[#113224]/5 transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/wishlist')}
              aria-label="Wishlist"
              className="relative hidden sm:flex h-10 w-10 items-center justify-center text-[#113224] hover:bg-[#113224]/5 transition-colors"
            >
              <Heart className="h-4 w-4" />
              {wishlist.length > 0 && (
                <span className="absolute right-1.5 top-1.5 text-[10px] font-bold text-[#9C7934] tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate(customer ? '/account' : '/login')}
              className="inline-flex items-center gap-1.5 border border-[#113224]/20 px-2.5 py-1.5 text-xs font-semibold text-[#113224] hover:border-[#113224] transition-colors whitespace-nowrap shrink-0"
            >
              <User className="h-3.5 w-3.5" />
              <span>{customer ? customer.name.split(' ')[0] : language === 'bn' ? 'কাস্টমার' : 'Customer'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              style={{ backgroundColor: settings?.cms?.primaryColor || '#113224' }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold tracking-[0.1em] uppercase text-[#FBF9F4] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4 text-[#E2C483]" />
              <span>{language === 'bn' ? 'ব্যাগ' : 'Bag'}</span>
              <span className="font-mono-tabular text-[#E2C483]">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-80 max-w-[85vw] flex-col justify-between bg-[#FBF9F4] p-6">
            <div>
              <div className="flex items-center justify-between border-b border-[#113224]/15 pb-4">
                <MihasLogo variant="dark" size="sm" showTagline />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-[#113224]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-6 flex flex-col gap-3">
                {[
                  { label: t.navShop, path: '/shop' },
                  { label: t.newArrivals, path: '/category/new-arrivals' },
                  { label: t.bestSellers, path: '/category/best-sellers' },
                  { label: t.specialOffers, path: '/category/special-offers' },
                  { label: t.navTrack, path: '/track-order' },
                  { label: language === 'bn' ? 'উইশলিস্ট' : 'Wishlist', path: '/wishlist' },
                  { label: customer ? (language === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My Account') : (language === 'bn' ? 'লগইন / নিবন্ধন' : 'Login / Register'), path: customer ? '/account' : '/login' },
                  { label: t.navStory, path: '/about' },
                  { label: t.navContact, path: '/contact' },
                ].map((link) => (
                  <button
                    key={link.path}
                    type="button"
                    onClick={() => {
                      navigate(link.path);
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 text-left text-base font-medium text-[#113224] border-b border-[#113224]/8"
                  >
                    {link.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-[#162B22]/60">
              {settings?.businessAddress || 'Road 11, Banani, Dhaka'}
            </p>
          </div>
        </div>
      )}

      {/* Search Overlay */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#0B2319]/60 p-4 pt-20 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-[#FBF9F4] border border-[#C5A059]/40 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#113224]/15 pb-3">
              <div className="flex flex-1 items-center gap-3">
                <Search className="h-5 w-5 text-[#113224]" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full bg-transparent text-base text-[#113224] placeholder:text-[#162B22]/45 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-2 text-[#113224]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {matchedProducts.length > 0 && (
              <div className="mt-4 divide-y divide-[#113224]/10">
                {matchedProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      navigate(`/product/${p.slug}`);
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center justify-between py-3 text-left hover:bg-[#113224]/5 px-2 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-14 object-cover bg-[#F3EFE4]"
                      />
                      <div>
                        <p className="font-display text-lg font-semibold text-[#113224]">
                          {language === 'bn' ? p.nameBn : p.name}
                        </p>
                        <p className="text-xs text-[#162B22]/60">
                          {p.category} · {p.sku}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-sm font-semibold text-[#113224]">
                      ৳{(p.discountPrice || p.sellingPrice).toLocaleString()}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  navigate(`/shop${searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : ''}`);
                }}
                className="bg-[#113224] px-5 py-2 text-xs font-semibold tracking-[0.14em] uppercase text-[#FBF9F4]"
              >
                {language === 'bn' ? 'সব ফলাফল দেখুন' : 'View All Results'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    navigate,
    settings,
    language,
  } = useStore();

  if (!cartOpen) return null;

  const threshold = settings?.freeDeliveryThreshold || 5000;
  const remaining = Math.max(0, threshold - cartSubtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#0B2319]/50 backdrop-blur-xs" onClick={() => setCartOpen(false)} />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FBF9F4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#113224]/15 px-6 py-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#113224]">
              {language === 'bn' ? 'শপিং ব্যাগ' : 'Shopping Bag'}
            </h2>
            <p className="text-xs text-[#162B22]/65">
              {remaining === 0
                ? 'Complimentary nationwide delivery unlocked.'
                : `Add ৳${remaining.toLocaleString()} more for complimentary delivery.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="p-2 text-[#113224] hover:bg-[#113224]/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-[#C5A059]" />
              <p className="mt-4 font-display text-2xl text-[#113224]">
                {language === 'bn' ? 'আপনার ব্যাগ খালি' : 'Your bag is empty'}
              </p>
              <p className="mt-1 text-sm text-[#162B22]/65">
                Explore tailored Panjabis, Giza shirts, and selvedge denim.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/shop');
                }}
                className="mt-6 bg-[#113224] px-6 py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#FBF9F4]"
              >
                {COPY[language].heroPrimaryCta}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#113224]/10">
              {cart.map((item) => (
                <div key={`${item.productId}-${item.size}-${item.color}`} className="flex gap-4 py-4">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="h-24 w-20 object-cover bg-[#F3EFE4] shrink-0"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-lg font-semibold leading-tight text-[#113224]">
                          {language === 'bn' ? item.nameBn : item.name}
                        </p>
                        <p className="mt-1 text-xs text-[#162B22]/65">
                          Size {item.size} · {item.color}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.sku, item.size, item.color)}
                        aria-label="Remove item"
                        className="text-[#162B22]/45 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#113224]/20 bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.sku, item.size, item.color, item.quantity - 1)
                          }
                          className="p-1.5 text-[#113224] hover:bg-[#113224]/5"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 font-mono-tabular text-xs font-semibold text-[#113224]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.sku, item.size, item.color, item.quantity + 1)
                          }
                          className="p-1.5 text-[#113224] hover:bg-[#113224]/5"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="font-mono-tabular text-sm font-semibold text-[#113224]">
                        ৳{(item.unitPrice * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#113224]/15 bg-white p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#162B22]/75">Subtotal</span>
              <span className="font-mono-tabular text-lg font-bold text-[#113224]">
                ৳{cartSubtotal.toLocaleString()}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#162B22]/60">
              Delivery charge calculated at checkout by District & Thana.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/cart');
                }}
                className="border border-[#113224] px-4 py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#113224] hover:bg-[#113224]/5"
              >
                View Bag
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/checkout');
                }}
                style={{ backgroundColor: settings?.cms?.primaryColor || '#113224' }}
                className="px-4 py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#FBF9F4] hover:opacity-90"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};

export const StoreFooter: React.FC = () => {
  const { navigate, settings, language } = useStore();
  const cms = settings?.cms;
  const visibleCategories = (cms?.categoryCards || []).filter((c) => c.visible);
  const collectionLinks =
    visibleCategories.length > 0
      ? [
          { label: language === 'bn' ? 'সকল পণ্য' : 'All Products', path: '/shop' },
          ...visibleCategories.map((c) => ({ label: c.name, path: `/category/${c.slug}` })),
        ]
      : [
          { label: 'All Products', path: '/shop' },
          { label: 'Panjabi', path: '/category/panjabi' },
          { label: 'Dress & Resort Shirts', path: '/category/shirts' },
          { label: 'Raw Selvedge Denim', path: '/category/denim-pants' },
          { label: 'Gabardine & Trousers', path: '/category/gabardine-pants' },
          { label: 'Supima T-Shirts', path: '/category/t-shirts' },
        ];

  return (
    <footer
      className="no-print border-t border-[#C5A059]/30 text-[#FBF9F4]"
      style={{ backgroundColor: cms?.primaryColor || '#113224' }}
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-6 py-16 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div>
          <MihasLogo variant="light" size="md" showTagline />
          <p className="mt-5 text-sm leading-relaxed text-[#FBF9F4]/75">
            {language === 'bn'
              ? cms?.footerTaglineBn ||
                cms?.footerTagline ||
                'ঢাকার অভিজাত মেন্সওয়্যার হাউস। প্রতিটি সুতোয় ঐতিহ্য, পরিপাটি টেইলারিং এবং প্রাকৃতিক ফ্যাব্রিক।'
              : cms?.footerTagline ||
                'Bangladesh’s bespoke menswear house dedicated to heritage textiles, architectural tailoring, and enduring natural fibers.'}
          </p>
          <p className="mt-4 text-xs text-[#E2C483]">
            {settings?.businessAddress || 'House 42, Road 11, Banani, Dhaka 1213'}
          </p>
          {settings?.contactPhone && (
            <p className="mt-1 text-xs font-mono-tabular text-[#FBF9F4]/75">{settings.contactPhone}</p>
          )}
        </div>

        <div>
          <h3 className="font-display text-lg font-semibold text-[#E2C483]">Collections</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[#FBF9F4]/80">
            {collectionLinks.map((item) => (
              <li key={item.path}>
                <button
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="hover:text-[#E2C483] transition-colors"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-display text-lg font-semibold text-[#E2C483]">Client Care</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[#FBF9F4]/80">
            {[
              { label: 'Track Your Order', path: '/track-order' },
              { label: 'My Account & Order History', path: '/account' },
              { label: 'Return & Refund Policy', path: '/return-policy' },
              { label: 'Frequently Asked Questions', path: '/faq' },
              { label: 'Contact Banani Concierge', path: '/contact' },
            ].map((item) => (
              <li key={item.path}>
                <button
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="hover:text-[#E2C483] transition-colors"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-display text-lg font-semibold text-[#E2C483]">House & Legal</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[#FBF9F4]/80">
            <li>
              <button type="button" onClick={() => navigate('/about')} className="hover:text-[#E2C483]">
                About MIHAS
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/privacy-policy')}
                className="hover:text-[#E2C483]"
              >
                Privacy Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/terms')} className="hover:text-[#E2C483]">
                Terms & Conditions
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#FBF9F4]/10 py-5">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-6 text-xs text-[#FBF9F4]/60 sm:flex-row lg:px-8">
          <span>
            © {new Date().getFullYear()} {cms?.copyrightText || 'MIHAS Bangladesh. Heritage in Every Thread.'}
          </span>
          <span>Dhaka · Chattogram · Sylhet · Nationwide Cash on Delivery</span>
        </div>
      </div>
    </footer>
  );
};
