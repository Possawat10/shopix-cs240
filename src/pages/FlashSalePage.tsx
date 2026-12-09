import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Flame, Heart, Scale, ShoppingCart } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { ErrorState } from '../components/common/ErrorState';
import { ProductImage } from '../components/common/ProductImage';
import { ProductSkeletonGrid } from '../components/common/ProductSkeleton';
import { StarRating } from '../components/common/StarRating';
import { useProductsQuery } from '../hooks/useProductsQuery';
import { useShopStore } from '../store/useShopStore';
import {
  formatCategoryLabel,
  formatThb,
  getDiscountedPriceThb,
  toThb,
} from '../utils/pricing';

type FlashSlot = 'all' | 'mega' | 'mid' | 'budget';

const FLASH_SLOTS: readonly { id: FlashSlot; label: string }[] = [
  { id: 'all', label: 'ลดแรงทั้งหมด' },
  { id: 'mega', label: 'ลด 15% ขึ้นไป' },
  { id: 'mid', label: 'ลด 10–15%' },
  { id: 'budget', label: 'ต่ำกว่า ฿1,500' },
];

function useCountdownTimer(): { hours: string; minutes: string; seconds: string } {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    2 * 3600 + 41 * 60 + 50
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 3 * 3600));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return {
    hours: String(Math.floor(remainingSeconds / 3600)).padStart(2, '0'),
    minutes: String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0'),
    seconds: String(remainingSeconds % 60).padStart(2, '0'),
  };
}

export function FlashSalePage() {
  const navigate = useNavigate();
  const [activeSlot, setActiveSlot] = useState<FlashSlot>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const countdown = useCountdownTimer();

  const wishlistIds = useShopStore((state) => state.wishlistIds);
  const compareIds = useShopStore((state) => state.compareIds);
  const addToCart = useShopStore((state) => state.addToCart);
  const toggleWishlist = useShopStore((state) => state.toggleWishlist);
  const toggleCompare = useShopStore((state) => state.toggleCompare);
  const setActiveCollectionTab = useShopStore(
    (state) => state.setActiveCollectionTab
  );

  const dealsQuery = useProductsQuery({
    limit: 194,
    category: 'all',
    search: '',
  });

  const discountedCatalog = useMemo(() => {
    const products = (dealsQuery.data?.products ?? []).slice(0, 100);
    return [...products]
      .filter((item) => item.discountPercentage >= 5)
      .sort((a, b) => b.discountPercentage - a.discountPercentage);
  }, [dealsQuery.data?.products]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of discountedCatalog) {
      set.add(item.category);
    }
    return Array.from(set).sort();
  }, [discountedCatalog]);

  const filteredDeals = useMemo(() => {
    return discountedCatalog.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      const netPriceThb = getDiscountedPriceThb(item.price, item.discountPercentage);
      switch (activeSlot) {
        case 'mega':
          return item.discountPercentage >= 15;
        case 'mid':
          return item.discountPercentage >= 10 && item.discountPercentage < 15;
        case 'budget':
          return netPriceThb < 1500;
        case 'all':
        default:
          return true;
      }
    });
  }, [discountedCatalog, activeSlot, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Back link */}
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-[#F9A8D4]"
        >
          <ArrowLeft size={14} />
          กลับหน้าหลัก
        </Link>
      </div>

      {/* Minimal Flash Sale Header */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <Flame size={20} className="text-[#F9A8D4]" />
              <h1 className="text-2xl font-semibold text-white">Flash Sale</h1>
              <span className="rounded-lg bg-[#F9A8D4]/15 px-2.5 py-1 text-xs font-medium text-[#F9A8D4] tabular-nums">
                เหลือเวลา {countdown.hours}:{countdown.minutes}:{countdown.seconds}
              </span>
            </div>
            <p className="text-sm text-zinc-400">
              รวมสินค้าลดราคาพิเศษ {filteredDeals.length} รายการ เรียงจากส่วนลดสูงสุด
            </p>
          </div>

          {/* Clean Segmented Slot Tabs */}
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.08] bg-[#0D0C0F] p-1">
            {FLASH_SLOTS.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => setActiveSlot(slot.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeSlot === slot.id
                    ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        {availableCategories.length > 0 && (
          <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto border-t border-white/[0.07] pt-4">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedCategory === 'all'
                  ? 'bg-[#F9A8D4]/15 text-[#F9A8D4]'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              ทุกหมวดหมู่
            </button>
            {availableCategories.map((slug) => (
              <button
                key={slug}
                type="button"
                onClick={() => setSelectedCategory(slug)}
                className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  selectedCategory === slug
                    ? 'bg-[#F9A8D4]/15 text-[#F9A8D4]'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                }`}
              >
                {formatCategoryLabel(slug)}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Deals Grid */}
      {dealsQuery.isPending ? (
        <ProductSkeletonGrid count={8} />
      ) : dealsQuery.isError ? (
        <ErrorState
          title="ไม่สามารถโหลดรายการ Flash Sale ได้"
          message={dealsQuery.error.message}
          onRetry={() => {
            void dealsQuery.refetch();
          }}
        />
      ) : filteredDeals.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#151318] px-6 py-14 text-center">
          <p className="text-sm font-medium text-white">
            ไม่พบสินค้าลดราคาในเงื่อนไขนี้
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveSlot('all');
              setSelectedCategory('all');
            }}
            className="mt-4 cursor-pointer rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
          >
            แสดงทั้งหมด
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {filteredDeals.map((product) => {
            const originalPriceThb = toThb(product.price);
            const finalPriceThb = getDiscountedPriceThb(
              product.price,
              product.discountPercentage
            );
            const savedAmountThb = Math.max(0, originalPriceThb - finalPriceThb);
            const discountRound = Math.round(product.discountPercentage);
            const isWishlisted = wishlistIds.includes(product.id);
            const isCompared = compareIds.includes(product.id);

            return (
              <div
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151318] transition hover:border-[#F9A8D4]/45"
              >
                <Link
                  to={`/product/${product.id}`}
                  className="relative aspect-square bg-[#FAF6F8]"
                >
                  <ProductImage
                    src={product.thumbnail}
                    alt={product.title}
                    loading="lazy"
                    className="h-full w-full object-contain p-4 transition-transform duration-300 group-hover:scale-105"
                  />

                  <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0D0C0F]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#F9A8D4]">
                    -{discountRound}%
                  </span>

                  <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
                    <button
                      type="button"
                      title={
                        isWishlisted ? 'นำออกจากที่ถูกใจ' : 'บันทึกที่ถูกใจ'
                      }
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        toggleWishlist(product.id);
                      }}
                      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition ${
                        isWishlisted
                          ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                          : 'bg-[#0D0C0F]/70 text-zinc-200 hover:bg-[#0D0C0F] hover:text-[#F9A8D4]'
                      }`}
                    >
                      <Heart
                        size={13}
                        className={isWishlisted ? 'fill-current' : ''}
                      />
                    </button>
                    <button
                      type="button"
                      title={
                        isCompared
                          ? 'อยู่ในรายการเปรียบเทียบ'
                          : 'เปรียบเทียบสินค้า'
                      }
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        toggleCompare(product.id);
                      }}
                      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition ${
                        isCompared
                          ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                          : 'bg-[#0D0C0F]/70 text-zinc-200 hover:bg-[#0D0C0F] hover:text-[#F9A8D4]'
                      }`}
                    >
                      <Scale size={13} />
                    </button>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <Link
                      to={`/product/${product.id}`}
                      className="line-clamp-2 min-h-[2.4rem] text-xs font-medium text-zinc-100 hover:text-[#F9A8D4] sm:text-sm"
                    >
                      {product.title}
                    </Link>
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <StarRating rating={product.rating} size={11} showValue />
                      <span className="text-[11px] text-zinc-400">
                        ประหยัด {formatThb(savedAmountThb)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    <div className="flex items-baseline gap-2">
                      <span className="text-base font-semibold text-[#F9A8D4]">
                        {formatThb(finalPriceThb)}
                      </span>
                      <span className="text-xs text-zinc-500 line-through">
                        {formatThb(originalPriceThb)}
                      </span>
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => addToCart(product.id, 1)}
                        className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.03] text-xs font-medium text-zinc-200 transition hover:border-[#F9A8D4]/60 hover:text-[#F9A8D4]"
                      >
                        <ShoppingCart size={13} />
                        รถเข็น
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(product.id, 1);
                          setActiveCollectionTab('cart');
                          navigate('/collection');
                        }}
                        className="flex h-8 cursor-pointer items-center justify-center rounded-xl bg-[#F9A8D4] px-3.5 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                      >
                        ซื้อเลย
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
