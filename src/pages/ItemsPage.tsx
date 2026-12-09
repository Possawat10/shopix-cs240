import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronRight,
  Clock,
  Copy,
  Flame,
  SearchX,
  Ticket,
} from 'lucide-react';
import { Link } from 'react-router';
import { ErrorState } from '../components/common/ErrorState';
import { ProductCard } from '../components/common/ProductCard';
import { ProductImage } from '../components/common/ProductImage';
import { ProductSkeletonGrid } from '../components/common/ProductSkeleton';
import { RecentlyViewedSection } from '../components/common/RecentlyViewedSection';
import {
  useEffectiveVouchers,
  useProductsQuery,
} from '../hooks/useProductsQuery';
import { useShopStore } from '../store/useShopStore';
import type { Product } from '../types/product';
import type { SortOption } from '../types/store';
import {
  formatCategoryLabel,
  formatThb,
  getDiscountedPriceThb,
  toThb,
} from '../utils/pricing';
import { getVoucherTimeStatus } from '../utils/vouchers';

const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: 'popular', label: 'ยอดนิยม' },
  { value: 'discount-desc', label: 'ส่วนลดสูงสุด' },
  { value: 'rating-desc', label: 'คะแนนสูงสุด' },
  { value: 'price-asc', label: 'ราคาต่ำ–สูง' },
  { value: 'price-desc', label: 'ราคาสูง–ต่ำ' },
];

function useFlashCountdown(): { hours: string; minutes: string; seconds: string } {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(2 * 3600 + 42 * 60 + 18);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 3 * 3600));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const hours = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(remainingSeconds % 60).padStart(2, '0');
  return { hours, minutes, seconds };
}

function sortProducts(items: readonly Product[], sortBy: SortOption): Product[] {
  const copy = [...items];
  switch (sortBy) {
    case 'price-asc':
      return copy.sort(
        (a, b) =>
          getDiscountedPriceThb(a.price, a.discountPercentage) -
          getDiscountedPriceThb(b.price, b.discountPercentage)
      );
    case 'price-desc':
      return copy.sort(
        (a, b) =>
          getDiscountedPriceThb(b.price, b.discountPercentage) -
          getDiscountedPriceThb(a.price, a.discountPercentage)
      );
    case 'rating-desc':
      return copy.sort((a, b) => b.rating - a.rating);
    case 'discount-desc':
      return copy.sort((a, b) => b.discountPercentage - a.discountPercentage);
    case 'popular':
    default:
      return copy;
  }
}

export function ItemsPage() {
  const selectedCategory = useShopStore((state) => state.selectedCategory);
  const searchQuery = useShopStore((state) => state.searchQuery);
  const sortBy = useShopStore((state) => state.sortBy);
  const claimedVoucherCodes = useShopStore((state) => state.claimedVoucherCodes);
  const setSelectedCategory = useShopStore((state) => state.setSelectedCategory);
  const setSearchQuery = useShopStore((state) => state.setSearchQuery);
  const setSortBy = useShopStore((state) => state.setSortBy);
  const claimVoucher = useShopStore((state) => state.claimVoucher);
  const claimAllVouchers = useShopStore((state) => state.claimAllVouchers);
  const showToast = useShopStore((state) => state.showToast);
  const storeSettings = useShopStore((state) => state.storeSettings);
  const activeVouchers = useEffectiveVouchers();

  const [visibleCount, setVisibleCount] = useState<number>(40);
  const [voucherCodeInput, setVoucherCodeInput] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const countdown = useFlashCountdown();

  const previewVouchers = activeVouchers.slice(0, 3);
  const firstVoucherCode = activeVouchers[0]?.code ?? 'SHOPIX10';
  const heroBadgeText =
    storeSettings.heroBadge.trim() ||
    (storeSettings.freeShippingMinThb === 0
      ? `ส่งฟรีทุกรายการไม่มีขั้นต่ำ • โค้ดส่วนลด ${firstVoucherCode}`
      : `ส่งฟรีเมื่อช้อปครบ ${formatThb(storeSettings.freeShippingMinThb)} • โค้ดส่วนลด ${firstVoucherCode}`);

  const handleClaimInputSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = voucherCodeInput.trim().toUpperCase();
    if (!cleaned) return;
    claimVoucher(cleaned);
    setVoucherCodeInput('');
  };

  const handleCopyCode = (code: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code);
    }
    setCopiedCode(code);
    showToast(`คัดลอกโค้ด ${code} แล้ว`, 'info');
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1800);
  };

  useEffect(() => {
    setVisibleCount(40);
  }, [selectedCategory, searchQuery]);

  const isFiltering = selectedCategory !== 'all' || searchQuery.trim().length > 0;

  const productsQuery = useProductsQuery(
    {
      limit: isFiltering ? visibleCount : 194,
      category: selectedCategory,
      search: searchQuery,
    },
    { keepPrevious: true }
  );

  const sortedProducts = useMemo(() => {
    const raw = productsQuery.data?.products ?? [];
    const ordered = sortProducts(raw, sortBy);
    return isFiltering ? ordered : ordered.slice(0, visibleCount);
  }, [productsQuery.data?.products, sortBy, isFiltering, visibleCount]);

  const flashSaleItems = useMemo(() => {
    const raw = productsQuery.data?.products ?? [];
    return [...raw.slice(0, 64)]
      .sort((a, b) => b.discountPercentage - a.discountPercentage)
      .slice(0, 6);
  }, [productsQuery.data?.products]);

  const totalAvailable = productsQuery.data?.total ?? 0;
  const canLoadMore = !productsQuery.isLoading && sortedProducts.length < totalAvailable;

  return (
    <div className="space-y-10">
      {/* Calm Minimal Hero */}
      {!isFiltering && (
        <section className="rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-10 sm:px-10 sm:py-12">
          <div className="max-w-xl space-y-4">
            <p className="text-xs font-medium tracking-wide text-[#F9A8D4]">
              {heroBadgeText}
            </p>
            <h1 className="text-2xl leading-snug font-semibold tracking-tight text-white sm:text-4xl">
              {storeSettings.heroTitle}
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              {storeSettings.heroSubtitle}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#daily-discover"
                className="rounded-xl bg-[#F9A8D4] px-5 py-2.5 text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
              >
                เลือกดูสินค้า
              </a>
              <Link
                to="/flash-sale"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
              >
                <Flame size={15} className="text-[#F9A8D4]" />
                Flash Sale
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Voucher Claim Section (ช่องรับโค้ดส่วนลด) */}
      {!isFiltering && (
        <section className="space-y-4 rounded-3xl border border-white/[0.08] bg-[#151318] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <Link
              to="/vouchers"
              className="group flex flex-wrap items-center gap-2.5"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F9A8D4]/15 text-[#F9A8D4] transition group-hover:bg-[#F9A8D4] group-hover:text-[#0D0C0F]">
                <Ticket size={16} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white transition group-hover:text-[#F9A8D4] sm:text-base">
                    รับโค้ดส่วนลด
                  </h2>
                  <span className="rounded-full bg-[#F9A8D4]/15 px-2 py-0.5 text-[11px] font-medium text-[#F9A8D4] tabular-nums">
                    เก็บแล้ว {claimedVoucherCodes.filter((c) => activeVouchers.some((v) => v.code === c)).length}/{activeVouchers.length}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  มีโค้ดให้เก็บทั้งหมด {activeVouchers.length} โค้ด สูงสุด ฿2,000 • กดดูทั้งหมดได้
                </p>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <form
                onSubmit={handleClaimInputSubmit}
                className="flex flex-1 items-center gap-1.5 sm:flex-initial"
              >
                <input
                  type="text"
                  value={voucherCodeInput}
                  onChange={(event) => setVoucherCodeInput(event.target.value)}
                  placeholder="กรอกโค้ด เช่น PINK15"
                  aria-label="กรอกโค้ดส่วนลด"
                  className="w-full min-w-0 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-1.5 text-xs text-zinc-100 uppercase placeholder:normal-case placeholder:text-zinc-500 focus:border-[#F9A8D4]/60 focus:outline-none sm:w-40"
                />
                <button
                  type="submit"
                  className="shrink-0 cursor-pointer rounded-xl bg-[#F9A8D4]/15 px-3 py-1.5 text-xs font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
                >
                  รับโค้ด
                </button>
              </form>

              <Link
                to="/vouchers"
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#F9A8D4] px-3.5 py-1.5 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
              >
                ดูโค้ดทั้งหมด ({activeVouchers.length})
                <ChevronRight size={14} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {previewVouchers.map((voucher) => {
              const isClaimed = claimedVoucherCodes.includes(voucher.code);
              const timeStatus = getVoucherTimeStatus(voucher);
              const badgeValue =
                voucher.discountType === 'percent'
                  ? `${voucher.discountValue}%`
                  : formatThb(voucher.discountValue);

              return (
                <div
                  key={voucher.code}
                  className={`flex items-stretch overflow-hidden rounded-2xl border transition ${
                    isClaimed
                      ? 'border-[#F9A8D4]/45 bg-[#1B161F]'
                      : 'border-white/[0.08] bg-[#0D0C0F] hover:border-[#F9A8D4]/35'
                  }`}
                >
                  {/* Left Ticket Stub */}
                  <div className="flex w-20 shrink-0 flex-col items-center justify-center border-r border-dashed border-white/[0.12] bg-[#F9A8D4]/10 px-2 py-3 text-center">
                    <span className="text-[10px] font-medium text-zinc-400">
                      {voucher.badge}
                    </span>
                    <span className="mt-0.5 text-base font-bold text-[#F9A8D4]">
                      {badgeValue}
                    </span>
                  </div>

                  {/* Right Ticket Body */}
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-white">
                          {voucher.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(voucher.code)}
                          title={`คัดลอกโค้ด ${voucher.code}`}
                          aria-label={`คัดลอกโค้ด ${voucher.code}`}
                          className="cursor-pointer rounded p-0.5 text-zinc-500 transition hover:text-[#F9A8D4]"
                        >
                          {copiedCode === voucher.code ? (
                            <Check size={12} className="text-emerald-400" />
                          ) : (
                            <Copy size={12} />
                          )}
                        </button>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-zinc-200">
                        {voucher.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-zinc-500">
                        <Clock
                          size={11}
                          className={
                            timeStatus.isActiveNow
                              ? 'shrink-0 text-emerald-400'
                              : 'shrink-0 text-amber-300'
                          }
                        />
                        <span className="truncate">{timeStatus.windowLabel}</span>
                      </p>
                    </div>

                    {isClaimed ? (
                      <Link
                        to="/vouchers"
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#F9A8D4]/40 bg-[#F9A8D4]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4]/20"
                      >
                        <Check size={12} />
                        เก็บแล้ว
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => claimVoucher(voucher.code)}
                        className="shrink-0 cursor-pointer rounded-xl bg-[#F9A8D4] px-3 py-1.5 text-[11px] font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                      >
                        {timeStatus.isActiveNow ? 'เก็บโค้ด' : 'เก็บล่วงหน้า'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs">
            <span className="text-zinc-500">
              ยังมีโค้ดอีก {Math.max(0, activeVouchers.length - previewVouchers.length)} โค้ดให้เก็บและใช้ลดราคาได้ทันที
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={claimAllVouchers}
                className="cursor-pointer font-medium text-zinc-300 transition hover:text-[#F9A8D4]"
              >
                เก็บครบทุกโค้ด
              </button>
              <Link
                to="/vouchers"
                className="inline-flex items-center gap-0.5 font-medium text-[#F9A8D4] hover:underline"
              >
                เปิดหน้ารวมโค้ด
                <ChevronRight size={13} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Minimal Flash Sale Row */}
      {!isFiltering && !productsQuery.isError && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold text-white sm:text-lg">
                Flash Sale
              </h2>
              <span className="rounded-lg bg-[#F9A8D4]/15 px-2.5 py-1 text-xs font-medium text-[#F9A8D4] tabular-nums">
                {countdown.hours}:{countdown.minutes}:{countdown.seconds}
              </span>
            </div>
            <Link
              to="/flash-sale"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[#F9A8D4] hover:underline"
            >
              ดูส่วนลดแรงทั้งหมด
              <ChevronRight size={14} />
            </Link>
          </div>

          {productsQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="skeleton aspect-square w-full rounded-2xl bg-[#1F1C24]" />
                  <div className="skeleton h-3.5 w-3/4 bg-[#1F1C24]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
              {flashSaleItems.map((item) => {
                const discountedThb = getDiscountedPriceThb(
                  item.price,
                  item.discountPercentage
                );
                const originalThb = toThb(item.price);
                return (
                  <Link
                    key={item.id}
                    to={`/product/${item.id}`}
                    className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151318] transition hover:border-[#F9A8D4]/45"
                  >
                    <div className="relative aspect-square bg-[#FAF6F8]">
                      <ProductImage
                        src={item.thumbnail}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute top-2 left-2 rounded-full bg-[#0D0C0F]/85 px-2 py-0.5 text-[10px] font-semibold text-[#F9A8D4]">
                        -{Math.round(item.discountPercentage)}%
                      </span>
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-xs font-medium text-zinc-200 group-hover:text-[#F9A8D4]">
                        {item.title}
                      </p>
                      <div className="mt-1 flex items-baseline gap-1.5">
                        <span className="text-sm font-semibold text-[#F9A8D4]">
                          {formatThb(discountedThb)}
                        </span>
                        <span className="text-[10px] text-zinc-500 line-through">
                          {formatThb(originalThb)}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Products Section (Categories moved to Hamburger Menu Drawer) */}
      <section id="daily-discover" className="scroll-mt-24 space-y-5">
        {/* Section Title + Quiet Sort Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="text-base font-semibold text-white sm:text-lg">
              {searchQuery
                ? `ผลการค้นหา "${searchQuery}"`
                : selectedCategory !== 'all'
                  ? formatCategoryLabel(selectedCategory)
                  : 'สินค้าทั้งหมด'}
            </h2>
            <p className="text-xs text-zinc-500">
              {sortedProducts.length}
              {totalAvailable > 0 ? ` จาก ${totalAvailable} รายการ` : ' รายการ'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isFiltering && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="mr-1 cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#F9A8D4] hover:bg-[#F9A8D4]/10"
              >
                ล้างตัวกรอง
              </button>
            )}
            {SORT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setSortBy(option.value)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  sortBy === option.value
                    ? 'bg-[#F9A8D4]/15 text-[#F9A8D4]'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Products Grid */}
        {productsQuery.isPending ? (
          <ProductSkeletonGrid count={12} />
        ) : productsQuery.isError ? (
          <ErrorState
            title="โหลดรายการสินค้าไม่สำเร็จ"
            message={productsQuery.error.message}
            onRetry={() => {
              void productsQuery.refetch();
            }}
          />
        ) : sortedProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
            <SearchX size={34} className="text-zinc-600" />
            <h3 className="mt-3 text-sm font-semibold text-white">
              ไม่พบสินค้าที่ตรงกับคำค้นหา
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              ลองค้นหาด้วยคำอื่น หรือกลับไปดูสินค้าทั้งหมด
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="mt-4 cursor-pointer rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
            >
              ดูสินค้าทั้งหมด
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {sortedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {canLoadMore && (
              <div className="flex justify-center pt-4">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 20)}
                  disabled={productsQuery.isFetching}
                  className="cursor-pointer rounded-xl border border-white/[0.12] bg-[#151318] px-6 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-[#F9A8D4]/60 hover:text-[#F9A8D4]"
                >
                  {productsQuery.isFetching
                    ? 'กำลังโหลด...'
                    : `โหลดเพิ่มเติม (${sortedProducts.length} / ${totalAvailable})`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Recently Viewed Products (Zustand IDs -> TanStack Query) */}
      {!isFiltering && <RecentlyViewedSection />}
    </div>
  );
}
