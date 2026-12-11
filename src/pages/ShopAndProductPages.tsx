import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Film, Heart, Search, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { COPY } from '../data/bdLocations.ts';
import { ProductCard } from '../components/HeaderFooterCart.tsx';
import type { CollectionTag, ProductCategory } from '../types/mihas.ts';

const SLUG_TO_FILTER: Record<
  string,
  { category?: ProductCategory; collection?: CollectionTag; title: string }
> = {
  panjabi: { category: 'Panjabi', title: 'Panjabi Collection' },
  shirts: { category: 'Shirts', title: 'Dress & Resort Shirts' },
  'denim-pants': { category: 'Denim Pants', title: 'Selvedge Denim Pants' },
  'gabardine-pants': { category: 'Gabardine Pants', title: 'Gabardine Pants' },
  trousers: { category: 'Trousers', title: 'Tailored Trousers' },
  't-shirts': { category: 'T-Shirts', title: 'Supima T-Shirts' },
  'new-arrivals': { collection: 'New Arrivals', title: 'New Arrivals' },
  'best-sellers': { collection: 'Best Sellers', title: 'Best Sellers' },
  'special-offers': { collection: 'Special Offers', title: 'Special Offers' },
};

export const ShopPage: React.FC<{ categorySlug?: string }> = ({ categorySlug }) => {
  const { products, language, navigate, settings } = useStore();
  const initialQuery = new URLSearchParams(window.location.search).get('q') || '';
  const mapped = categorySlug ? SLUG_TO_FILTER[categorySlug] : undefined;

  const [search, setSearch] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(mapped?.category || 'All');
  const [selectedCollection, setSelectedCollection] = useState<string>(mapped?.collection || 'All');
  const [selectedSize, setSelectedSize] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  useEffect(() => {
    const nextMapped = categorySlug ? SLUG_TO_FILTER[categorySlug] : undefined;
    setSelectedCategory(nextMapped?.category || 'All');
    setSelectedCollection(nextMapped?.collection || 'All');
  }, [categorySlug]);

  const allSizes = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => p.sizes.forEach((sz) => s.add(sz)));
    return Array.from(s);
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (
        selectedCollection !== 'All' &&
        !p.collections.includes(selectedCollection as CollectionTag)
      ) {
        return false;
      }
      if (selectedSize !== 'All' && !p.sizes.includes(selectedSize)) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.nameBn.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const effectivePrice = (p: (typeof products)[number]) =>
      p.discountPrice && p.discountPrice < p.sellingPrice ? p.discountPrice : p.sellingPrice;

    if (sortBy === 'price-asc') return [...list].sort((a, b) => effectivePrice(a) - effectivePrice(b));
    if (sortBy === 'price-desc') return [...list].sort((a, b) => effectivePrice(b) - effectivePrice(a));
    return list;
  }, [products, search, selectedCategory, selectedCollection, selectedSize, sortBy]);

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-12 lg:px-8">
      <div className="border-b border-[#113224]/15 pb-8">
        <p className="text-xs font-semibold tracking-[0.22em] uppercase text-[#9C7934]">
          {settings?.websiteName || 'MIHAS'} Menswear Catalog
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1
            className="font-display text-4xl font-semibold"
            style={{ color: settings?.cms?.primaryColor || '#113224' }}
          >
            {mapped?.title || COPY[language].allProducts}
          </h1>
          <p className="font-mono-tabular text-xs text-[#162B22]/65">
            {filtered.length} {filtered.length === 1 ? 'garment' : 'garments'}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-6 grid grid-cols-1 gap-4 border border-[#113224]/12 bg-white p-4 lg:grid-cols-12">
        <div className="flex items-center gap-2 border border-[#113224]/15 px-3 py-2 lg:col-span-4">
          <Search className="h-4 w-4 text-[#113224]/60 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by garment, fabric, or SKU..."
            className="w-full bg-transparent text-sm text-[#113224] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 lg:col-span-8 lg:justify-end">
          <div className="flex items-center gap-2 text-xs text-[#162B22]/70">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters:</span>
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="border border-[#113224]/20 bg-[#FBF9F4] px-3 py-2 text-xs font-medium text-[#113224]"
          >
            <option value="All">All Categories</option>
            {['Panjabi', 'Shirts', 'Denim Pants', 'Gabardine Pants', 'Trousers', 'T-Shirts'].map(
              (c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              )
            )}
          </select>

          <select
            value={selectedCollection}
            onChange={(e) => setSelectedCollection(e.target.value)}
            className="border border-[#113224]/20 bg-[#FBF9F4] px-3 py-2 text-xs font-medium text-[#113224]"
          >
            <option value="All">All Collections</option>
            <option value="New Arrivals">New Arrivals</option>
            <option value="Best Sellers">Best Sellers</option>
            <option value="Special Offers">Special Offers</option>
          </select>

          <select
            value={selectedSize}
            onChange={(e) => setSelectedSize(e.target.value)}
            className="border border-[#113224]/20 bg-[#FBF9F4] px-3 py-2 text-xs font-medium text-[#113224]"
          >
            <option value="All">All Sizes</option>
            {allSizes.map((sz) => (
              <option key={sz} value={sz}>
                Size {sz}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="border border-[#113224]/20 bg-[#FBF9F4] px-3 py-2 text-xs font-medium text-[#113224]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>

          {(search || selectedCategory !== 'All' || selectedCollection !== 'All' || selectedSize !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('All');
                setSelectedCollection('All');
                setSelectedSize('All');
                navigate('/shop');
              }}
              className="text-xs font-semibold text-[#9C7934] underline underline-offset-4"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-12 border border-[#113224]/12 bg-white p-14 text-center">
          <p className="font-display text-2xl text-[#113224]">No garments match your selection.</p>
          <p className="mt-2 text-sm text-[#162B22]/65">
            Try clearing one of your filters or exploring all categories.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};

export const ProductDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { products, navigate, addToCart, wishlist, toggleWishlist, language, settings } = useStore();
  const product = products.find((p) => p.slug === slug || p.id === slug);
  const primaryColor = settings?.cms?.primaryColor || '#113224';

  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string>(product?.sizes[0] || '');
  const [selectedColor, setSelectedColor] = useState<string>(product?.colors[0] || '');
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setActiveMediaIndex(0);
    setShowVideo(false);
    setSelectedSize(product?.sizes[0] || '');
    setSelectedColor(product?.colors[0] || '');
    setQuantity(1);
    setAddedFeedback(false);
  }, [slug, product?.id, product?.sizes, product?.colors]);

  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl text-[#113224]">Garment Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-6 bg-[#113224] px-6 py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#FBF9F4]"
        >
          Return to Catalog
        </button>
      </div>
    );
  }

  const currentSize = selectedSize || product.sizes[0];
  const currentColor = selectedColor || product.colors[0];
  const variantStock = product.variantStock[`${currentSize}__${currentColor}`] || 0;
  const activePrice =
    product.discountPrice && product.discountPrice < product.sellingPrice
      ? product.discountPrice
      : product.sellingPrice;
  const isWishlisted = wishlist.includes(product.id);
  const related = products
    .filter((p) => p.id !== product.id && (p.category === product.category || p.collections.some((c) => product.collections.includes(c))))
    .slice(0, 3);

  const handleAdd = (buyNow = false) => {
    if (variantStock <= 0) return;
    addToCart({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      nameBn: product.nameBn,
      image: product.images[0] || '',
      size: currentSize,
      color: currentColor,
      quantity: Math.min(quantity, variantStock),
      unitPrice: activePrice,
    });
    if (buyNow) {
      navigate('/checkout');
    } else {
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 1800);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-10 lg:px-8">
      <button
        type="button"
        onClick={() => navigate('/shop')}
        className="mb-6 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-[#113224] hover:text-[#9C7934]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Collection</span>
      </button>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        {/* Sticky Gallery Left */}
        <div className="lg:col-span-7">
          <div className="lg:sticky lg:top-24">
            <div className="aspect-[4/3] w-full overflow-hidden border border-[#113224]/12 bg-[#F3EFE4]">
              {showVideo && product.videoUrl ? (
                <video src={product.videoUrl} controls className="h-full w-full object-cover" />
              ) : (
                <img
                  src={product.images[activeMediaIndex] || product.images[0]}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => {
                    setShowVideo(false);
                    setActiveMediaIndex(i);
                  }}
                  className={`h-20 w-24 overflow-hidden border ${
                    !showVideo && activeMediaIndex === i
                      ? 'border-[#113224] ring-1 ring-[#113224]'
                      : 'border-[#113224]/15 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    alt={`${product.name} view ${i + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
              {product.videoUrl && (
                <button
                  type="button"
                  onClick={() => setShowVideo(true)}
                  className={`flex h-20 w-24 flex-col items-center justify-center border text-xs font-semibold ${
                    showVideo
                      ? 'border-[#113224] bg-[#113224] text-[#FBF9F4]'
                      : 'border-[#113224]/20 bg-white text-[#113224]'
                  }`}
                >
                  <Film className="h-5 w-5" />
                  <span className="mt-1">Video</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="lg:col-span-5">
          <div className="border border-[#113224]/12 bg-white p-7 sm:p-9">
            <div className="flex items-center gap-2 text-xs text-[#162B22]/65">
              <span className="uppercase tracking-[0.16em] text-[#9C7934] font-semibold">
                {product.category}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{product.sku}</span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-[#113224] sm:text-4xl">
              {language === 'bn' ? product.nameBn : product.name}
            </h1>

            <div className="mt-4 flex items-baseline gap-3 font-mono-tabular">
              <span className="text-2xl font-bold text-[#113224]">
                ৳{activePrice.toLocaleString()}
              </span>
              {product.discountPrice && product.discountPrice < product.sellingPrice && (
                <span className="text-base text-[#162B22]/45 line-through">
                  ৳{product.sellingPrice.toLocaleString()}
                </span>
              )}
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#162B22]/80">
              {language === 'bn' ? product.descriptionBn : product.description}
            </p>

            {/* Color Selector */}
            <div className="mt-7">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-[0.14em] text-[#113224]">
                  Color
                </span>
                <span className="text-[#162B22]/75">{currentColor}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.colors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      currentColor === color
                        ? 'border-[#113224] bg-[#113224] text-[#FBF9F4]'
                        : 'border-[#113224]/20 bg-[#FBF9F4] text-[#113224] hover:border-[#113224]'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>

            {/* Size Selector */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-[0.14em] text-[#113224]">
                  Size
                </span>
                <span className="font-mono-tabular text-[#162B22]/75">
                  {variantStock > 0 ? `${variantStock} pieces available` : 'Out of stock in this variant'}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.sizes.map((size) => {
                  const stockForSize = product.variantStock[`${size}__${currentColor}`] || 0;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[48px] border px-4 py-2 font-mono-tabular text-xs font-semibold transition-colors ${
                        currentSize === size
                          ? 'border-[#113224] bg-[#113224] text-[#FBF9F4]'
                          : stockForSize > 0
                            ? 'border-[#113224]/20 bg-[#FBF9F4] text-[#113224] hover:border-[#113224]'
                            : 'border-[#113224]/10 bg-[#F3EFE4]/50 text-[#162B22]/35'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Action Buttons */}
            <div className="mt-7 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-[#113224]/25 bg-[#FBF9F4]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-3 text-sm font-semibold text-[#113224]"
                  >
                    −
                  </button>
                  <span className="w-10 text-center font-mono-tabular text-sm font-semibold">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, variantStock), q + 1))}
                    className="px-3.5 py-3 text-sm font-semibold text-[#113224]"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={variantStock <= 0}
                  onClick={() => handleAdd(false)}
                  style={{ backgroundColor: primaryColor }}
                  className="flex flex-1 items-center justify-center gap-2 px-6 py-3.5 text-xs font-semibold tracking-[0.16em] uppercase text-[#FBF9F4] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {addedFeedback ? <Check className="h-4 w-4 text-[#E2C483]" /> : <ShoppingBag className="h-4 w-4 text-[#E2C483]" />}
                  <span>{addedFeedback ? 'Added to Bag' : COPY[language].addToBag}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label="Toggle wishlist"
                  className="flex h-12 w-12 items-center justify-center border border-[#113224]/25 text-[#113224] hover:border-[#113224]"
                >
                  <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#C5A059] text-[#C5A059]' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                disabled={variantStock <= 0}
                onClick={() => handleAdd(true)}
                className="w-full border border-[#C5A059] bg-[#C5A059]/15 px-6 py-3.5 text-xs font-bold tracking-[0.16em] uppercase text-[#113224] transition-colors hover:bg-[#C5A059] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {COPY[language].buyNow} · Express Checkout
              </button>
            </div>

            {/* Fabric & Care Details */}
            <div className="mt-8 space-y-3 border-t border-[#113224]/12 pt-6 text-xs text-[#162B22]/80">
              <div>
                <span className="font-semibold uppercase tracking-[0.12em] text-[#113224]">
                  Fabric Composition:{' '}
                </span>
                <span>{product.fabric}</span>
              </div>
              <div>
                <span className="font-semibold uppercase tracking-[0.12em] text-[#113224]">
                  Garment Care:{' '}
                </span>
                <span>{product.care}</span>
              </div>
              <div>
                <span className="font-semibold uppercase tracking-[0.12em] text-[#113224]">
                  Delivery:{' '}
                </span>
                <span>Inside Dhaka 24–48 hrs · Nationwide 48–72 hrs · Cash on Delivery available</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 border-t border-[#113224]/12 pt-12">
          <h2 className="font-display text-3xl font-semibold text-[#113224]">
            Complementary Pieces
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
