import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Heart,
  LogIn,
  Minus,
  Plus,
  Scale,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { ErrorState } from '../components/common/ErrorState';
import { ProductImage } from '../components/common/ProductImage';
import { StarRating } from '../components/common/StarRating';
import {
  useEffectiveVouchers,
  useProductsByIds,
} from '../hooks/useProductsQuery';
import { useShopStore } from '../store/useShopStore';
import type { Product } from '../types/product';
import {
  computeVoucherDiscount,
  formatThb,
  getDiscountedPriceThb,
  toThb,
} from '../utils/pricing';
import { getVoucherTimeStatus } from '../utils/vouchers';

export function CollectionPage() {
  const navigate = useNavigate();
  const cartItems = useShopStore((state) => state.cartItems);
  const wishlistIds = useShopStore((state) => state.wishlistIds);
  const activeTab = useShopStore((state) => state.activeCollectionTab);
  const selectedVoucherCode = useShopStore(
    (state) => state.selectedVoucherCode
  );
  const claimedVoucherCodes = useShopStore(
    (state) => state.claimedVoucherCodes
  );
  const authSession = useShopStore((state) => state.authSession);
  const setActiveTab = useShopStore((state) => state.setActiveCollectionTab);
  const updateCartQuantity = useShopStore((state) => state.updateCartQuantity);
  const removeFromCart = useShopStore((state) => state.removeFromCart);
  const toggleCartItemSelected = useShopStore(
    (state) => state.toggleCartItemSelected
  );
  const toggleSelectAllCart = useShopStore(
    (state) => state.toggleSelectAllCart
  );
  const addToCart = useShopStore((state) => state.addToCart);
  const toggleWishlist = useShopStore((state) => state.toggleWishlist);
  const toggleCompare = useShopStore((state) => state.toggleCompare);
  const setSelectedVoucherCode = useShopStore(
    (state) => state.setSelectedVoucherCode
  );
  const showToast = useShopStore((state) => state.showToast);
  const storeSettings = useShopStore((state) => state.storeSettings);
  const effectiveVouchers = useEffectiveVouchers();

  const [checkoutOpen, setCheckoutOpen] = useState<boolean>(false);
  const [voucherInput, setVoucherInput] = useState<string>('');
  const [clockNow, setClockNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!checkoutOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCheckoutOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkoutOpen]);

  const cartProductIds = useMemo(
    () => cartItems.map((entry) => entry.id),
    [cartItems]
  );
  const cartQueries = useProductsByIds(cartProductIds);
  const wishlistQueries = useProductsByIds(wishlistIds);

  const productMap = useMemo(() => {
    const map = new Map<number, Product>();
    cartQueries.forEach((query, index) => {
      const id = cartProductIds[index];
      if (id !== undefined && query.data) {
        map.set(id, query.data);
      }
    });
    return map;
  }, [cartQueries, cartProductIds]);

  const isSelectedCartLoading = cartItems.some(
    (entry, index) => entry.selected && (cartQueries[index]?.isLoading ?? false)
  );

  const allSelected =
    cartItems.length > 0 && cartItems.every((item) => item.selected);

  const summary = useMemo(() => {
    let selectedUnits = 0;
    let originalTotal = 0;
    let discountedSubtotal = 0;

    for (const entry of cartItems) {
      if (!entry.selected) continue;
      const product = productMap.get(entry.id);
      if (!product) continue;

      const originalThb = toThb(product.price);
      const netPriceThb = getDiscountedPriceThb(
        product.price,
        product.discountPercentage
      );
      selectedUnits += entry.quantity;
      originalTotal += originalThb * entry.quantity;
      discountedSubtotal += netPriceThb * entry.quantity;
    }

    const productSavings = Math.max(0, originalTotal - discountedSubtotal);
    const activeVoucher = effectiveVouchers.find(
      (v) => v.code === selectedVoucherCode
    );
    const voucherDiscount = computeVoucherDiscount(
      discountedSubtotal,
      activeVoucher,
      clockNow
    );
    const shippingFee =
      selectedUnits === 0 ||
      discountedSubtotal >= storeSettings.freeShippingMinThb
        ? 0
        : storeSettings.standardShippingThb;
    const grandTotal = Math.max(
      0,
      discountedSubtotal - voucherDiscount + shippingFee
    );

    return {
      selectedUnits,
      originalTotal,
      discountedSubtotal,
      productSavings,
      activeVoucher,
      voucherDiscount,
      shippingFee,
      grandTotal,
    };
  }, [
    cartItems,
    productMap,
    selectedVoucherCode,
    clockNow,
    effectiveVouchers,
    storeSettings.freeShippingMinThb,
    storeSettings.standardShippingThb,
  ]);

  const totalCartUnits = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  const handleToggleVoucher = (code: string) => {
    const voucher = effectiveVouchers.find((v) => v.code === code);
    if (!voucher) return;

    if (selectedVoucherCode === code) {
      setSelectedVoucherCode(null);
      showToast(`ยกเลิกการใช้โค้ด ${code} แล้ว`, 'info');
      return;
    }

    const timeStatus = getVoucherTimeStatus(voucher);
    if (!timeStatus.isActiveNow) {
      showToast(
        `โค้ด ${code} ใช้ได้เฉพาะช่วงเวลา ${timeStatus.windowLabel}`,
        'warning'
      );
      return;
    }

    if (summary.selectedUnits === 0) {
      showToast('กรุณาติ๊กเลือกสินค้าในรถเข็นก่อนใช้โค้ดส่วนลด', 'warning');
      return;
    }

    if (summary.discountedSubtotal < voucher.minSpend) {
      const missing = Math.max(1, voucher.minSpend - summary.discountedSubtotal);
      showToast(
        `โค้ด ${code} ใช้ได้เมื่อช้อปครบ ${formatThb(voucher.minSpend)} (ขาดอีก ${formatThb(missing)})`,
        'warning'
      );
      return;
    }

    const discount = computeVoucherDiscount(summary.discountedSubtotal, voucher);
    setSelectedVoucherCode(code);
    showToast(`ใช้โค้ด ${code} ลดเพิ่ม ${formatThb(discount)} แล้ว`, 'success');
  };

  const handleApplyVoucherCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = voucherInput.trim().toUpperCase();
    if (!normalized) return;

    const matched = effectiveVouchers.find((v) => v.code === normalized);
    if (!matched) {
      showToast(`ไม่พบโค้ดส่วนลด "${normalized}"`, 'warning');
      return;
    }

    if (selectedVoucherCode === matched.code) {
      showToast(`กำลังใช้โค้ด ${matched.code} อยู่แล้ว`, 'info');
      setVoucherInput('');
      return;
    }

    handleToggleVoucher(matched.code);
    setVoucherInput('');
  };

  const handleStartCheckout = () => {
    if (!authSession) {
      showToast('กรุณาเข้าสู่ระบบก่อนทำการสั่งซื้อสินค้า', 'warning');
      navigate('/login?redirect=/checkout');
      return;
    }
    setCheckoutOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header + Segmented Switch */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-white">คอลเลกชันส่วนตัว</h1>
          <p className="mt-1 text-xs text-zinc-400">
            บันทึกเฉพาะ ID ใน LocalStorage (Zustand) และดึงรายละเอียดผ่าน TanStack Query
          </p>
        </div>

        <div
          role="tablist"
          className="inline-flex rounded-xl border border-white/[0.08] bg-[#151318] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cart'}
            onClick={() => setActiveTab('cart')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium transition ${
              activeTab === 'cart'
                ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <ShoppingCart size={14} />
            รถเข็น ({totalCartUnits})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'wishlist'}
            onClick={() => setActiveTab('wishlist')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium transition ${
              activeTab === 'wishlist'
                ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Heart size={14} />
            ที่ถูกใจ ({wishlistIds.length})
          </button>
        </div>
      </div>

      {/* CART TAB */}
      {activeTab === 'cart' && (
        <>
          {cartItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
              <ShoppingBag size={30} className="text-[#F9A8D4]" />
              <h2 className="mt-3 text-base font-semibold text-white">
                รถเข็นของคุณยังว่างอยู่
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                เลือกสินค้าที่สนใจเพื่อเพิ่มลงรถเข็น
              </p>
              <Link
                to="/"
                className="mt-5 rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
              >
                เลือกดูสินค้า
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-8">
                <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#151318] px-4 py-3">
                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-zinc-200">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={(e) => toggleSelectAllCart(e.target.checked)}
                      className="checkbox checkbox-xs border-zinc-500 checked:border-[#F9A8D4] checked:bg-[#F9A8D4] checked:text-[#0D0C0F]"
                    />
                    เลือกทั้งหมด ({cartItems.length} รายการ)
                  </label>
                  <span className="text-xs text-zinc-500">
                    เลือกแล้ว {summary.selectedUnits} ชิ้น
                  </span>
                </div>

                {cartItems.map((entry, index) => {
                  const query = cartQueries[index];

                  if (!query || query.isLoading) {
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#151318] p-4"
                      >
                        <div className="skeleton h-20 w-20 shrink-0 rounded-xl bg-[#1F1C24]" />
                        <div className="flex-1 space-y-2">
                          <div className="skeleton h-4 w-2/3 bg-[#1F1C24]" />
                          <div className="skeleton h-4 w-1/3 bg-[#1F1C24]" />
                        </div>
                      </div>
                    );
                  }

                  if (query.isError || !query.data) {
                    return (
                      <ErrorState
                        key={entry.id}
                        compact
                        title={`โหลดสินค้า #${entry.id} ไม่สำเร็จ`}
                        onRetry={() => {
                          void query.refetch();
                        }}
                      />
                    );
                  }

                  const product = query.data;
                  const originalPriceThb = toThb(product.price);
                  const unitPriceThb = getDiscountedPriceThb(
                    product.price,
                    product.discountPercentage
                  );
                  const lineTotalThb = unitPriceThb * entry.quantity;

                  return (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#151318] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3.5 sm:flex-1">
                        <input
                          type="checkbox"
                          checked={entry.selected}
                          onChange={() => toggleCartItemSelected(entry.id)}
                          aria-label={`เลือก ${product.title}`}
                          className="checkbox checkbox-xs border-zinc-500 checked:border-[#F9A8D4] checked:bg-[#F9A8D4] checked:text-[#0D0C0F]"
                        />
                        <Link
                          to={`/product/${product.id}`}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#FAF6F8] p-2"
                        >
                          <ProductImage
                            src={product.thumbnail}
                            alt={product.title}
                            className="h-full w-full object-contain"
                          />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link
                            to={`/product/${product.id}`}
                            className="line-clamp-2 text-sm font-medium text-zinc-100 hover:text-[#F9A8D4]"
                          >
                            {product.title}
                          </Link>
                          <div className="mt-1.5 flex items-baseline gap-2">
                            <span className="text-sm font-semibold text-[#F9A8D4]">
                              {formatThb(unitPriceThb)}
                            </span>
                            {product.discountPercentage > 0 && (
                              <span className="text-xs text-zinc-500 line-through">
                                {formatThb(originalPriceThb)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 border-t border-white/[0.06] pt-3 sm:border-t-0 sm:pt-0">
                        <div className="inline-flex items-center rounded-xl border border-white/[0.1] bg-[#0D0C0F]">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(entry.id, entry.quantity - 1)
                            }
                            aria-label="ลดจำนวน"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center text-zinc-400 hover:text-[#F9A8D4]"
                          >
                            <Minus size={13} />
                          </button>
                          <span className="flex h-8 w-9 items-center justify-center text-xs font-medium text-white">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(
                                entry.id,
                                Math.min(Math.max(1, product.stock), entry.quantity + 1)
                              )
                            }
                            aria-label="เพิ่มจำนวน"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center text-zinc-400 hover:text-[#F9A8D4]"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <p className="min-w-[78px] text-right text-sm font-semibold text-[#F9A8D4]">
                          {formatThb(lineTotalThb)}
                        </p>

                        <button
                          type="button"
                          onClick={() => removeFromCart(entry.id)}
                          aria-label="ลบออกจากรถเข็น"
                          className="cursor-pointer p-1 text-zinc-500 hover:text-rose-400"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Minimal Order Summary */}
              <aside className="space-y-4 lg:col-span-4">
                <div className="rounded-2xl border border-white/[0.08] bg-[#151318] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                      <Tag size={14} className="text-[#F9A8D4]" />
                      โค้ดส่วนลด
                    </h2>
                    <div className="flex items-center gap-2">
                      {selectedVoucherCode && (
                        <button
                          type="button"
                          onClick={() => handleToggleVoucher(selectedVoucherCode)}
                          className="cursor-pointer text-[11px] text-zinc-400 hover:text-[#F9A8D4]"
                        >
                          ยกเลิกโค้ด
                        </button>
                      )}
                      <Link
                        to="/vouchers"
                        className="text-[11px] font-medium text-[#F9A8D4] hover:underline"
                      >
                        ดูทั้งหมด ({effectiveVouchers.length})
                      </Link>
                    </div>
                  </div>

                  {/* Manual Code Input */}
                  <form
                    onSubmit={handleApplyVoucherCode}
                    className="mb-3 flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) => setVoucherInput(e.target.value)}
                      placeholder="กรอกโค้ด เช่น SHOPIX10"
                      className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-1.5 text-xs text-zinc-100 uppercase placeholder:normal-case placeholder:text-zinc-500 focus:border-[#F9A8D4]/60 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 cursor-pointer rounded-xl bg-[#F9A8D4]/15 px-3 py-1.5 text-xs font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
                    >
                      ใช้โค้ด
                    </button>
                  </form>

                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {[...effectiveVouchers]
                      .sort((a, b) => {
                        const aRank =
                          selectedVoucherCode === a.code
                            ? 2
                            : claimedVoucherCodes.includes(a.code)
                              ? 1
                              : 0;
                        const bRank =
                          selectedVoucherCode === b.code
                            ? 2
                            : claimedVoucherCodes.includes(b.code)
                              ? 1
                              : 0;
                        return bRank - aRank;
                      })
                      .map((voucher) => {
                      const isSelected = selectedVoucherCode === voucher.code;
                      const isClaimed = claimedVoucherCodes.includes(
                        voucher.code
                      );
                      const timeStatus = getVoucherTimeStatus(voucher, clockNow);
                      const isEligible =
                        timeStatus.isActiveNow &&
                        summary.selectedUnits > 0 &&
                        summary.discountedSubtotal >= voucher.minSpend;
                      const isApplied = isSelected && isEligible;
                      const missingAmount = Math.max(
                        0,
                        voucher.minSpend - summary.discountedSubtotal
                      );
                      const previewDiscount = computeVoucherDiscount(
                        summary.discountedSubtotal,
                        voucher
                      );

                      return (
                        <button
                          key={voucher.code}
                          type="button"
                          onClick={() => handleToggleVoucher(voucher.code)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                            isApplied
                              ? 'border-[#F9A8D4] bg-[#F9A8D4]/15'
                              : isEligible
                                ? 'border-white/[0.08] bg-[#0D0C0F] hover:border-[#F9A8D4]/50'
                                : 'border-white/[0.05] bg-[#0D0C0F]/60 opacity-65 hover:border-white/15'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white">
                              <span className="text-[#F9A8D4]">
                                {voucher.code}
                              </span>
                              <span>{voucher.title}</span>
                              {isClaimed && !isApplied && (
                                <span className="rounded-full bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                                  เก็บแล้ว
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 text-[11px] text-zinc-400">
                              {!timeStatus.isActiveNow
                                ? `ใช้ได้ช่วง ${timeStatus.windowLabel} (${timeStatus.statusDetail})`
                                : isApplied && previewDiscount > 0
                                  ? `ลดทันที -${formatThb(previewDiscount)}`
                                  : !isEligible && summary.selectedUnits > 0
                                    ? `ช้อปเพิ่มอีก ${formatThb(missingAmount)}`
                                    : `${voucher.description} • ${timeStatus.windowLabel}`}
                            </p>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                              isApplied
                                ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                                : !timeStatus.isActiveNow
                                  ? 'bg-amber-400/12 text-amber-300'
                                  : isEligible
                                    ? 'bg-[#F9A8D4]/15 text-[#F9A8D4]'
                                    : 'bg-white/[0.06] text-zinc-500'
                            }`}
                          >
                            {isApplied ? (
                              <>
                                <Check size={12} />
                                ใช้แล้ว
                              </>
                            ) : !timeStatus.isActiveNow ? (
                              <>
                                <Clock size={11} />
                                นอกเวลา
                              </>
                            ) : isEligible ? (
                              'ใช้'
                            ) : (
                              'ไม่ถึงขั้นต่ำ'
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sticky top-24 rounded-2xl border border-white/[0.08] bg-[#151318] p-5">
                  <h2 className="pb-3 text-sm font-semibold text-white">
                    สรุปคำสั่งซื้อ
                  </h2>
                  <dl className="space-y-2 border-t border-white/[0.06] pt-3 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <dt>สินค้า ({summary.selectedUnits} ชิ้น)</dt>
                      <dd className="text-zinc-200">
                        {formatThb(summary.originalTotal)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <dt>ส่วนลดสินค้า</dt>
                      <dd className="text-emerald-400">
                        -{formatThb(summary.productSavings)}
                      </dd>
                    </div>
                    {summary.voucherDiscount > 0 && (
                      <div className="flex justify-between text-[#F9A8D4]">
                        <dt>โค้ด {summary.activeVoucher?.code}</dt>
                        <dd>-{formatThb(summary.voucherDiscount)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between text-zinc-400">
                      <dt>ค่าจัดส่ง</dt>
                      <dd className="text-zinc-200">
                        {summary.shippingFee === 0
                          ? 'ฟรี'
                          : formatThb(summary.shippingFee)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-white/[0.06] pt-3 text-sm">
                      <dt className="font-medium text-white">ยอดสุทธิ</dt>
                      <dd className="text-xl font-semibold text-[#F9A8D4]">
                        {formatThb(summary.grandTotal)}
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    disabled={summary.selectedUnits === 0 || isSelectedCartLoading}
                    onClick={handleStartCheckout}
                    className="mt-5 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F9A8D4] text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {!authSession && !isSelectedCartLoading && <LogIn size={16} />}
                    {isSelectedCartLoading
                      ? 'กำลังคำนวณ...'
                      : authSession
                        ? `สั่งซื้อสินค้า (${summary.selectedUnits})`
                        : `เข้าสู่ระบบเพื่อสั่งซื้อ (${summary.selectedUnits})`}
                  </button>
                  {!authSession && (
                    <p className="mt-2 text-center text-[11px] text-zinc-500">
                      ต้องเข้าสู่ระบบก่อนดำเนินการชำระเงิน
                    </p>
                  )}
                </div>
              </aside>
            </div>
          )}
        </>
      )}

      {/* WISHLIST TAB */}
      {activeTab === 'wishlist' && (
        <>
          {wishlistIds.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
              <Heart size={30} className="text-[#F9A8D4]" />
              <h2 className="mt-3 text-base font-semibold text-white">
                ยังไม่มีสินค้าที่ถูกใจ
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                กดปุ่มหัวใจบนสินค้าเพื่อบันทึกไว้ดูภายหลัง
              </p>
              <Link
                to="/"
                className="mt-5 rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
              >
                เลือกดูสินค้า
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {wishlistIds.map((productId, index) => {
                const query = wishlistQueries[index];

                if (!query || query.isLoading) {
                  return (
                    <div
                      key={productId}
                      className="rounded-2xl border border-white/[0.08] bg-[#151318] p-4"
                    >
                      <div className="flex gap-3">
                        <div className="skeleton h-20 w-20 shrink-0 rounded-xl bg-[#1F1C24]" />
                        <div className="flex-1 space-y-2">
                          <div className="skeleton h-4 w-full bg-[#1F1C24]" />
                          <div className="skeleton h-4 w-1/2 bg-[#1F1C24]" />
                        </div>
                      </div>
                    </div>
                  );
                }

                if (query.isError || !query.data) {
                  return (
                    <ErrorState
                      key={productId}
                      compact
                      title={`โหลดสินค้า #${productId} ไม่สำเร็จ`}
                      onRetry={() => {
                        void query.refetch();
                      }}
                    />
                  );
                }

                const product = query.data;
                const originalPriceThb = toThb(product.price);
                const finalPriceThb = getDiscountedPriceThb(
                  product.price,
                  product.discountPercentage
                );

                return (
                  <div
                    key={product.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#151318] p-4"
                  >
                    <div className="flex gap-3.5">
                      <Link
                        to={`/product/${product.id}`}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#FAF6F8] p-2"
                      >
                        <ProductImage
                          src={product.thumbnail}
                          alt={product.title}
                          className="h-full w-full object-contain"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/product/${product.id}`}
                          className="line-clamp-2 text-sm font-medium text-zinc-100 hover:text-[#F9A8D4]"
                        >
                          {product.title}
                        </Link>
                        <div className="mt-1">
                          <StarRating rating={product.rating} size={11} showValue />
                        </div>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-[#F9A8D4]">
                            {formatThb(finalPriceThb)}
                          </span>
                          {product.discountPercentage > 0 && (
                            <span className="text-xs text-zinc-500 line-through">
                              {formatThb(originalPriceThb)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2 border-t border-white/[0.06] pt-3">
                      <button
                        type="button"
                        onClick={() => addToCart(product.id, 1)}
                        className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#F9A8D4] text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
                      >
                        <ShoppingCart size={13} />
                        ใส่รถเข็น
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(product.id)}
                        title="เปรียบเทียบ"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/[0.1] text-zinc-400 hover:text-[#F9A8D4]"
                      >
                        <Scale size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product.id)}
                        title="ลบออก"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/[0.1] text-zinc-400 hover:text-rose-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <dialog
          open
          className="modal modal-open bg-black/75 backdrop-blur-xs"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setCheckoutOpen(false);
            }
          }}
        >
          <div className="modal-box max-w-md rounded-2xl border border-white/[0.1] bg-[#151318] p-6">
            <div className="flex items-center gap-2.5 text-[#F9A8D4]">
              <CheckCircle2 size={22} />
              <h3 className="text-base font-semibold text-white">
                ยืนยันคำสั่งซื้อ
              </h3>
            </div>
            <p className="mt-3 text-sm text-zinc-300">
              สินค้า {summary.selectedUnits} ชิ้น ยอดชำระสุทธิ{' '}
              <strong className="text-[#F9A8D4]">
                {formatThb(summary.grandTotal)}
              </strong>
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              กดยืนยันเพื่อไปยังหน้าชำระเงินด้วย PromptPay QR Code
            </p>
            <div className="modal-action mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="cursor-pointer rounded-xl px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  setCheckoutOpen(false);
                  if (!authSession) {
                    showToast('กรุณาเข้าสู่ระบบก่อนทำการสั่งซื้อสินค้า', 'warning');
                    navigate('/login?redirect=/checkout');
                    return;
                  }
                  navigate('/checkout');
                }}
                className="cursor-pointer rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
              >
                ไปหน้าชำระเงิน QR
              </button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
