import React, { useState } from 'react';
import { ArrowRight, Check, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { COPY } from '../data/bdLocations.ts';
import { ProductCard } from '../components/HeaderFooterCart.tsx';

export const HomePage: React.FC = () => {
  const { navigate, products, settings, language } = useStore();
  const t = COPY[language];
  const cms = settings?.cms;
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<string | null>(null);

  const heroImage =
    settings?.heroBannerUrl || '/src/assets/images/hero_mihas_editorial_1797006530530.jpg';

  const newArrivals = products.filter((p) => p.collections.includes('New Arrivals')).slice(0, 3);
  const bestSellers = products.filter((p) => p.collections.includes('Best Sellers')).slice(0, 3);
  const featured = products.slice(0, 6);

  const categories = (cms?.categoryCards || []).filter((c) => c.visible);
  const primaryColor = cms?.primaryColor || '#113224';
  const accentColor = cms?.accentColor || '#C5A059';

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = await res.json();
      setNewsletterMsg(data.message || data.error);
      if (res.ok) setNewsletterEmail('');
    } catch {
      setNewsletterMsg('Unable to subscribe right now.');
    }
  };

  return (
    <div>
      {/* 1. HERO BANNER */}
      <section className="relative overflow-hidden" style={{ backgroundColor: primaryColor }}>
        <div className="relative mx-auto max-w-[1440px]">
          <div className="relative h-[560px] w-full sm:h-[640px] lg:h-[720px]">
            <img
              src={heroImage}
              alt={`${settings?.websiteName || 'MIHAS'} Campaign`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B2319]/90 via-[#0B2319]/55 to-transparent" />
            <div className="absolute inset-0 flex items-center">
              <div className="max-w-2xl px-6 sm:px-12 lg:px-16">
                <p className="text-xs font-semibold tracking-[0.28em] uppercase text-[#E2C483]">
                  {language === 'bn' ? cms?.heroKickerBn || t.heroKicker : cms?.heroKicker || t.heroKicker}
                </p>
                <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.08] text-[#FBF9F4] sm:text-5xl lg:text-6xl text-balance">
                  {language === 'bn' ? cms?.heroTitleBn || t.heroTitle : cms?.heroTitle || t.heroTitle}
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#FBF9F4]/85">
                  {language === 'bn'
                    ? cms?.heroSubtitleBn || t.heroSubtitle
                    : cms?.heroSubtitle || t.heroSubtitle}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => navigate('/shop')}
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 text-xs font-bold tracking-[0.16em] uppercase text-[#0B2319] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                  >
                    <span>
                      {language === 'bn'
                        ? cms?.heroPrimaryCtaBn || t.heroPrimaryCta
                        : cms?.heroPrimaryCta || t.heroPrimaryCta}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/track-order')}
                    className="border border-[#FBF9F4]/40 px-7 py-3.5 text-xs font-semibold tracking-[0.16em] uppercase text-[#FBF9F4] transition-colors hover:border-[#E2C483] hover:text-[#E2C483] whitespace-nowrap shrink-0"
                  >
                    {language === 'bn'
                      ? cms?.heroSecondaryCtaBn || t.heroSecondaryCta
                      : cms?.heroSecondaryCta || t.heroSecondaryCta}
                  </button>
                </div>
                <p className="mt-8 text-[11px] font-semibold tracking-[0.28em] text-[#E2C483]/90">
                  {settings?.websiteName || 'MIHAS'} · {settings?.tagline || t.tagline}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SHOP BY CATEGORY */}
      <section className="border-b border-[#113224]/10 bg-white">
        <div className="mx-auto max-w-[1440px] px-6 py-12 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#9C7934]">
                {cms?.categoriesKicker || 'Curated Wardrobe'}
              </p>
              <h2 className="mt-1 font-display text-3xl font-semibold" style={{ color: primaryColor }}>
                {language === 'bn'
                  ? cms?.categoriesTitleBn || t.shopByCategory
                  : cms?.categoriesTitle || t.shopByCategory}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: t.newArrivals, path: '/category/new-arrivals' },
                { label: t.bestSellers, path: '/category/best-sellers' },
                { label: t.specialOffers, path: '/category/special-offers' },
              ].map((col) => (
                <button
                  key={col.path}
                  type="button"
                  onClick={() => navigate(col.path)}
                  className="border border-[#113224]/20 px-4 py-2 text-xs font-semibold tracking-[0.12em] uppercase text-[#113224] transition-colors hover:bg-[#113224] hover:text-[#FBF9F4] whitespace-nowrap shrink-0"
                >
                  {col.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => navigate(`/category/${cat.slug}`)}
                style={{ borderColor: `${primaryColor}20` }}
                className="group flex flex-col justify-between border bg-[#FBF9F4] p-5 text-left transition-colors hover:border-[#C5A059] hover:bg-[var(--mihas-forest)]"
              >
                <span className="font-display text-xl font-semibold text-[#113224] group-hover:text-[#FBF9F4]">
                  {cat.name}
                </span>
                <span className="mt-3 text-xs text-[#162B22]/65 group-hover:text-[#E2C483]">
                  {cat.subtitle}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. NEW ARRIVALS */}
      <section className="mx-auto max-w-[1440px] px-6 py-16 lg:px-8">
        <div className="flex items-end justify-between gap-4 border-b border-[#113224]/12 pb-5">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#9C7934]">
              {cms?.newArrivalsKicker || 'Atelier Release'}
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold sm:text-4xl" style={{ color: primaryColor }}>
              {language === 'bn'
                ? cms?.newArrivalsTitleBn || t.newArrivals
                : cms?.newArrivalsTitle || t.newArrivals}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-[#113224] hover:text-[#9C7934] whitespace-nowrap shrink-0"
          >
            <span>{t.viewAll}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {(newArrivals.length > 0 ? newArrivals : featured.slice(0, 3)).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4. PROMOTIONAL HERITAGE BANNER */}
      {cms?.promoEnabled !== false && (
        <section className="text-[#FBF9F4]" style={{ backgroundColor: primaryColor }}>
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-6 py-16 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold tracking-[0.22em] uppercase text-[#E2C483]">
                {cms?.promoKicker || 'Seasonal Privilege'}
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-5xl text-balance">
                {cms?.promoTitle || 'Winter Heritage Capsule — Privilege Code HERITAGE10'}
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#FBF9F4]/80">
                {cms?.promoDescription}
              </p>
              <div className="mt-7 flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={() => navigate(cms?.promoPrimaryLink || '/category/special-offers')}
                  style={{ backgroundColor: accentColor }}
                  className="px-6 py-3 text-xs font-bold tracking-[0.16em] uppercase text-[#0B2319] hover:opacity-90"
                >
                  {cms?.promoPrimaryCta || 'Shop Special Offers'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(cms?.promoSecondaryLink || '/category/panjabi')}
                  className="border border-[#FBF9F4]/35 px-6 py-3 text-xs font-semibold tracking-[0.16em] uppercase text-[#FBF9F4] hover:border-[#E2C483]"
                >
                  {cms?.promoSecondaryCta || 'Explore Panjabi House'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="grid grid-cols-2 gap-4">
                <img
                  src={cms?.promoImage1 || '/src/assets/images/product_panjabi_emerald_1797006530435.jpg'}
                  alt="MIHAS Featured Collection"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover border border-[#C5A059]/30"
                />
                <img
                  src={cms?.promoImage2 || '/src/assets/images/product_shirt_ivory_1797006531433.jpg'}
                  alt="MIHAS Featured Tailoring"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover border border-[#C5A059]/30"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. BEST SELLERS */}
      <section className="mx-auto max-w-[1440px] px-6 py-16 lg:px-8">
        <div className="flex items-end justify-between gap-4 border-b border-[#113224]/12 pb-5">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#9C7934]">
              {cms?.bestSellersKicker || 'Signature Wardrobe'}
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold sm:text-4xl" style={{ color: primaryColor }}>
              {language === 'bn'
                ? cms?.bestSellersTitleBn || t.bestSellers
                : cms?.bestSellersTitle || t.bestSellers}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/category/best-sellers')}
            style={{ color: primaryColor }}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase hover:text-[#9C7934] whitespace-nowrap shrink-0"
          >
            <span>{language === 'bn' ? 'সেরা বিক্রিত দেখুন' : 'Explore Best Sellers'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {(bestSellers.length > 0 ? bestSellers : featured.slice(3, 6)).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 6. BRAND STORY & WHY CHOOSE MIHAS */}
      <section className="border-y border-[#113224]/10 bg-white">
        <div className="mx-auto max-w-[1440px] px-6 py-16 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold tracking-[0.22em] uppercase text-[#9C7934]">
                {cms?.storyKicker || 'Banani Atelier · Dhaka'}
              </p>
              <h2 className="mt-2 font-display text-4xl font-semibold text-balance" style={{ color: primaryColor }}>
                {language === 'bn' ? cms?.storyTitleBn || cms?.storyTitle || t.storyTitle : cms?.storyTitle || t.storyTitle}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#162B22]/80">
                {language === 'bn' ? cms?.storyBodyBn || cms?.storyBody || t.storyBody : cms?.storyBody || t.storyBody}
              </p>
              <button
                type="button"
                onClick={() => navigate('/about')}
                style={{ borderColor: primaryColor, color: primaryColor }}
                className="mt-6 inline-flex items-center gap-2 border px-6 py-3 text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[var(--mihas-forest)] hover:text-[#FBF9F4]"
              >
                <span>{language === 'bn' ? 'আমাদের গল্প পড়ুন' : 'Read Our Heritage'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 lg:col-span-7">
              {(cms?.pillars || []).map((pillar, i) => {
                const Icon = i === 0 ? Sparkles : i === 1 ? Truck : ShieldCheck;
                return (
                  <div key={i} className="border border-[#113224]/12 bg-[#FBF9F4] p-6">
                    <Icon className="h-5 w-5 text-[#9C7934]" />
                    <h3 className="mt-4 font-display text-xl font-semibold text-[#113224]">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#162B22]/75">{pillar.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. CLIENT REVIEWS & LOOKBOOK */}
      <section className="mx-auto max-w-[1440px] px-6 py-16 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-[0.22em] uppercase text-[#9C7934]">
            {cms?.reviewsKicker || 'Client Appreciation'}
          </p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#113224] sm:text-4xl">
            {language === 'bn'
              ? cms?.reviewsTitleBn || t.reviewsTitle
              : cms?.reviewsTitle || t.reviewsTitle}
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {(cms?.reviews || []).map((review, idx) => (
            <blockquote
              key={idx}
              className="flex flex-col justify-between border border-[#113224]/12 bg-white p-7"
            >
              <p className="text-sm leading-relaxed text-[#162B22]/85">“{review.quote}”</p>
              <footer className="mt-6 border-t border-[#113224]/10 pt-4">
                <p className="font-display text-lg font-semibold text-[#113224]">{review.author}</p>
                <p className="text-xs text-[#9C7934]">{review.role}</p>
              </footer>
            </blockquote>
          ))}
        </div>

        <div className="mt-14 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {(cms?.lookbookTiles || []).map((tile, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => navigate(tile.link || '/shop')}
              className="group relative overflow-hidden aspect-[4/3] bg-[#F3EFE4]"
            >
              <img
                src={tile.image}
                alt={tile.label}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B2319]/75 via-transparent to-transparent flex items-end p-4">
                <span className="text-xs font-semibold tracking-[0.14em] uppercase text-[#FBF9F4]">
                  {tile.label}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 8. NEWSLETTER */}
      <section className="border-t border-[#113224]/12 bg-[#F3EFE4]">
        <div className="mx-auto max-w-3xl px-6 py-16 text-center">
          <p className="text-xs font-semibold tracking-[0.22em] uppercase text-[#9C7934]">
            {cms?.newsletterKicker || 'Private Dispatch'}
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold text-[#113224]">
            {language === 'bn'
              ? cms?.newsletterTitleBn || t.newsletterTitle
              : cms?.newsletterTitle || t.newsletterTitle}
          </h2>
          <p className="mt-2 text-sm text-[#162B22]/75">
            {language === 'bn'
              ? cms?.newsletterSubtitleBn || t.newsletterSubtitle
              : cms?.newsletterSubtitle || t.newsletterSubtitle}
          </p>
          <form onSubmit={handleSubscribe} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 border border-[#113224]/25 bg-white px-4 py-3 text-sm text-[#113224] focus:border-[#113224] focus:outline-none"
            />
            <button
              type="submit"
              style={{ backgroundColor: primaryColor }}
              className="px-8 py-3 text-xs font-semibold tracking-[0.16em] uppercase text-[#FBF9F4] hover:opacity-90 whitespace-nowrap shrink-0"
            >
              {t.subscribe}
            </button>
          </form>
          {newsletterMsg && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#113224]">
              <Check className="h-4 w-4 text-[#9C7934]" />
              {newsletterMsg}
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
