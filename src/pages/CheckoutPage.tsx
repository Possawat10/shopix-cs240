import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  LogIn,
  QrCode,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Upload,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { ErrorState } from '../components/common/ErrorState';
import { ProductImage } from '../components/common/ProductImage';
import { PAYMENT_QR_CONFIG } from '../data/payment';
import { useCurrentUserQuery } from '../hooks/useAuthQuery';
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

interface CompletedOrderSnapshot {
  orderCode: string;
  itemCount: number;
  totalPaidThb: number;
  paidAtLabel: string;
  customerName: string;
}

function usePaymentTimer(): {
  minutes: string;
  seconds: string;
  expired: boolean;
  resetTimer: () => void;
} {
  const [secondsLeft, setSecondsLeft] = useState<number>(15 * 60);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return {
    minutes: String(Math.floor(secondsLeft / 60)).padStart(2, '0'),
    seconds: String(secondsLeft % 60).padStart(2, '0'),
    expired: secondsLeft === 0,
    resetTimer: () => setSecondsLeft(15 * 60),
  };
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const authSession = useShopStore((state) => state.authSession);
  const cartItems = useShopStore((state) => state.cartItems);
  const selectedVoucherCode = useShopStore(
    (state) => state.selectedVoucherCode
  );
  const clearSelectedCartItems = useShopStore(
    (state) => state.clearSelectedCartItems
  );
  const addOrder = useShopStore((state) => state.addOrder);
  const showToast = useShopStore((state) => state.showToast);
  const storeSettings = useShopStore((state) => state.storeSettings);
  const effectiveVouchers = useEffectiveVouchers();

  const selectedEntries = useMemo(
    () => cartItems.filter((item) => item.selected),
    [cartItems]
  );
  const selectedIds = useMemo(
    () => selectedEntries.map((item) => item.id),
    [selectedEntries]
  );

  // Decoupled State: Zustand holds IDs -> TanStack Query resolves product details
  const itemQueries = useProductsByIds(selectedIds);

  const productMap = useMemo(() => {
    const map = new Map<number, Product>();
    itemQueries.forEach((query, index) => {
      const id = selectedIds[index];
      if (id !== undefined && query.data) {
        map.set(id, query.data);
      }
    });
    return map;
  }, [itemQueries, selectedIds]);

  const isAnyLoading = itemQueries.some((q) => q.isLoading);
  const failedQuery = itemQueries.find((q) => q.isError);

  const summary = useMemo(() => {
    let selectedUnits = 0;
    let originalTotal = 0;
    let discountedSubtotal = 0;

    for (const entry of selectedEntries) {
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
      activeVoucher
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
    selectedEntries,
    productMap,
    selectedVoucherCode,
    effectiveVouchers,
    storeSettings.freeShippingMinThb,
    storeSettings.standardShippingThb,
  ]);

  // Shipping form (pure client UI state — auto-filled when logged in via TanStack Query GET /auth/me)
  const currentUserQuery = useCurrentUserQuery();
  const currentUser = currentUserQuery.data;
  const autofilledUserIdRef = useRef<number | null>(null);

  const [customerName, setCustomerName] = useState<string>('ลูกค้า Shopix');
  const [phone, setPhone] = useState<string>('081-234-5678');
  const [address, setAddress] = useState<string>(
    'มหาวิทยาลัยกรุงเทพ วิทยาเขตรังสิต จ.ปทุมธานี 12120'
  );

  useEffect(() => {
    if (!currentUser || autofilledUserIdRef.current === currentUser.id) return;
    autofilledUserIdRef.current = currentUser.id;
    const fullName = [currentUser.firstName, currentUser.lastName]
      .filter(Boolean)
      .join(' ');
    if (fullName) {
      setCustomerName(fullName);
    }
    if (currentUser.phone) {
      setPhone(currentUser.phone);
    }
    const addr = currentUser.address;
    const formattedAddr = [
      addr?.address,
      addr?.city,
      addr?.state,
      addr?.postalCode,
    ]
      .filter(Boolean)
      .join(', ');
    if (formattedAddr) {
      setAddress(formattedAddr);
    }
  }, [currentUser]);

  const [slipFileName, setSlipFileName] = useState<string | null>(null);
  const [slipPreviewUrl, setSlipPreviewUrl] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] =
    useState<CompletedOrderSnapshot | null>(null);

  const slipInputRef = useRef<HTMLInputElement | null>(null);
  const paymentTimer = usePaymentTimer();

  useEffect(() => {
    return () => {
      if (slipPreviewUrl) {
        URL.revokeObjectURL(slipPreviewUrl);
      }
    };
  }, [slipPreviewUrl]);

  const handleSlipFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const nextUrl = URL.createObjectURL(file);
    setSlipPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setSlipFileName(file.name);
    showToast(`แนบสลิป "${file.name}" แล้ว`, 'info');
    event.target.value = '';
  };

  const handleRemoveSlip = () => {
    setSlipPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setSlipFileName(null);
  };

  const handleConfirmPaid = () => {
    if (!authSession) {
      showToast('กรุณาเข้าสู่ระบบก่อนยืนยันคำสั่งซื้อ', 'warning');
      navigate('/login?redirect=/checkout');
      return;
    }

    const safeName = customerName.trim();
    const safePhone = phone.trim();
    const safeAddress = address.trim();

    if (!safeName || !safePhone || !safeAddress) {
      showToast('กรุณากรอกชื่อผู้รับ เบอร์โทร และที่อยู่จัดส่งให้ครบ', 'warning');
      return;
    }

    if (paymentTimer.expired) {
      showToast('QR หมดเวลาแล้ว กรุณากดรีเฟรชเวลาใหม่ก่อนยืนยัน', 'warning');
      return;
    }

    const randomSuffix = String(Math.floor(100000 + Math.random() * 900000));
    const orderCode = `SHX-${randomSuffix}`;
    const nowIso = new Date().toISOString();

    const orderItems = selectedEntries
      .map((entry) => {
        const product = productMap.get(entry.id);
        if (!product) return null;
        return {
          id: entry.id,
          quantity: entry.quantity,
          unitPriceThb: getDiscountedPriceThb(
            product.price,
            product.discountPercentage
          ),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    addOrder({
      orderCode,
      createdAt: nowIso,
      status: 'paid',
      customerName: safeName,
      phone: safePhone,
      address: safeAddress,
      voucherCode:
        summary.voucherDiscount > 0 ? (summary.activeVoucher?.code ?? null) : null,
      voucherDiscountThb: summary.voucherDiscount,
      shippingFeeThb: summary.shippingFee,
      totalThb: summary.grandTotal,
      slipFileName,
      items: orderItems,
    });

    const snapshot: CompletedOrderSnapshot = {
      orderCode,
      itemCount: summary.selectedUnits,
      totalPaidThb: summary.grandTotal,
      paidAtLabel: new Intl.DateTimeFormat('th-TH', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(nowIso)),
      customerName: safeName,
    };
    setCompletedOrder(snapshot);
    clearSelectedCartItems();
  };

  // Order completed screen
  if (completedOrder) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-white/[0.08] bg-[#151318] p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F9A8D4]/15 text-[#F9A8D4]">
          <CheckCircle2 size={30} />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-white">
          ชำระเงินเรียบร้อยแล้ว
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          ขอบคุณคุณ {completedOrder.customerName} ที่สั่งซื้อสินค้ากับ Shopix
        </p>

        <dl className="mt-6 space-y-2.5 rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-4 text-left text-xs">
          <div className="flex justify-between">
            <dt className="text-zinc-500">หมายเลขคำสั่งซื้อ</dt>
            <dd className="font-mono font-semibold text-[#F9A8D4]">
              {completedOrder.orderCode}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-zinc-500">จำนวนสินค้า</dt>
            <dd className="text-zinc-200">{completedOrder.itemCount} ชิ้น</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-zinc-500">ยอดชำระสุทธิ</dt>
            <dd className="font-semibold text-[#F9A8D4]">
              {formatThb(completedOrder.totalPaidThb)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-zinc-500">เวลาทำรายการ</dt>
            <dd className="text-zinc-300">{completedOrder.paidAtLabel}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link
            to="/"
            className="flex h-10 flex-1 items-center justify-center rounded-xl bg-[#F9A8D4] text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
          >
            กลับไปช้อปต่อ
          </Link>
          <Link
            to="/orders"
            className="flex h-10 flex-1 items-center justify-center rounded-xl border border-white/[0.12] text-sm font-medium text-zinc-200 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
          >
            ดูประวัติการสั่งซื้อ
          </Link>
        </div>
      </div>
    );
  }

  // Login guard: require authentication before placing an order
  if (!authSession) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F9A8D4]/15 text-[#F9A8D4]">
          <LogIn size={26} />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-white">
          กรุณาเข้าสู่ระบบก่อนสั่งซื้อสินค้า
        </h1>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-400">
          กรุณาเข้าสู่ระบบหรือสมัครสมาชิกเพื่อดำเนินการชำระเงิน บันทึกประวัติคำสั่งซื้อ และเติมที่อยู่จัดส่งอัตโนมัติ
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link
            to="/login?redirect=/checkout"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-5 py-2.5 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
          >
            <LogIn size={14} />
            เข้าสู่ระบบเพื่อสั่งซื้อ
          </Link>
          <Link
            to="/collection"
            className="rounded-xl border border-white/[0.12] px-5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
          >
            กลับไปที่รถเข็น
          </Link>
        </div>
      </div>
    );
  }

  // Empty selection guard
  if (selectedEntries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
        <ShoppingBag size={30} className="text-[#F9A8D4]" />
        <h1 className="mt-3 text-base font-semibold text-white">
          ยังไม่มีรายการที่เลือกสำหรับชำระเงิน
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          กรุณากลับไปเลือกสินค้าในรถเข็นก่อนดำเนินการชำระเงิน
        </p>
        <Link
          to="/collection"
          className="mt-5 rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
        >
          กลับไปที่รถเข็น
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/collection"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-[#F9A8D4]"
        >
          <ArrowLeft size={14} />
          กลับไปหน้ารถเข็น
        </Link>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F9A8D4]/12 px-3 py-1 text-xs font-medium text-[#F9A8D4] tabular-nums">
            <Clock size={13} />
            {paymentTimer.expired
              ? 'QR หมดเวลาแล้ว'
              : `ชำระเงินภายใน ${paymentTimer.minutes}:${paymentTimer.seconds}`}
          </div>
          {paymentTimer.expired && (
            <button
              type="button"
              onClick={paymentTimer.resetTimer}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#F9A8D4]/40 px-2.5 py-1 text-[11px] font-medium text-[#F9A8D4] transition hover:bg-[#F9A8D4]/15"
            >
              <RotateCcw size={12} />
              รีเฟรชเวลา
            </button>
          )}
        </div>
      </div>

      {/* Page Heading */}
      <div className="border-b border-white/[0.08] pb-4">
        <h1 className="text-2xl font-semibold text-white">
          ชำระเงินด้วย QR Code
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          สแกน PromptPay QR เพื่อชำระเงินและแนบสลิปก่อนกดยืนยันคำสั่งซื้อ
        </p>
      </div>

      {failedQuery && (
        <ErrorState
          compact
          title="โหลดข้อมูลสินค้าบางรายการไม่สำเร็จ"
          onRetry={() => {
            itemQueries.forEach((q) => {
              if (q.isError) void q.refetch();
            });
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Shipping Info + Selected Items Summary */}
        <div className="space-y-5 lg:col-span-7">
          {/* Shipping Address */}
          <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                ข้อมูลการจัดส่ง
              </h2>
              {currentUser ? (
                <span className="rounded-full bg-[#F9A8D4]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#F9A8D4]">
                  เติมอัตโนมัติจาก @{currentUser.username}
                </span>
              ) : (
                <Link
                  to="/login"
                  className="text-[11px] font-medium text-zinc-400 transition hover:text-[#F9A8D4]"
                >
                  เข้าสู่ระบบเพื่อเติมที่อยู่อัตโนมัติ
                </Link>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-zinc-400">ชื่อผู้รับ</span>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-sm text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-zinc-400">เบอร์โทรศัพท์</span>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-sm text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="text-zinc-400">ที่อยู่จัดส่ง</span>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-sm text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Items in Order */}
          <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                รายการสินค้า ({summary.selectedUnits} ชิ้น)
              </h2>
              <span className="text-xs text-zinc-500">
                ดึงจาก TanStack Query Cache
              </span>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {selectedEntries.map((entry, index) => {
                const query = itemQueries[index];
                if (!query || query.isLoading) {
                  return (
                    <div key={entry.id} className="flex items-center gap-3 py-3">
                      <div className="skeleton h-14 w-14 rounded-xl bg-[#1F1C24]" />
                      <div className="flex-1 space-y-2">
                        <div className="skeleton h-3.5 w-2/3 bg-[#1F1C24]" />
                        <div className="skeleton h-3 w-1/3 bg-[#1F1C24]" />
                      </div>
                    </div>
                  );
                }

                const product = query.data;
                if (!product) return null;

                const unitThb = getDiscountedPriceThb(
                  product.price,
                  product.discountPercentage
                );

                return (
                  <div
                    key={entry.id}
                    className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#FAF6F8] p-1.5">
                      <ProductImage
                        src={product.thumbnail}
                        alt={product.title}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {product.title}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {formatThb(unitThb)} × {entry.quantity} ชิ้น
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-[#F9A8D4]">
                      {formatThb(unitThb * entry.quantity)}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Totals Breakdown */}
            <dl className="mt-4 space-y-2 border-t border-white/[0.07] pt-4 text-xs">
              <div className="flex justify-between text-zinc-400">
                <dt>ยอดรวมสินค้า</dt>
                <dd className="text-zinc-200">{formatThb(summary.originalTotal)}</dd>
              </div>
              <div className="flex justify-between text-zinc-400">
                <dt>ส่วนลดสินค้า</dt>
                <dd className="text-emerald-400">
                  -{formatThb(summary.productSavings)}
                </dd>
              </div>
              {summary.voucherDiscount > 0 && (
                <div className="flex justify-between text-[#F9A8D4]">
                  <dt>โค้ดส่วนลด ({summary.activeVoucher?.code})</dt>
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
              <div className="flex items-baseline justify-between border-t border-white/[0.07] pt-3 text-sm">
                <dt className="font-medium text-white">ยอดที่ต้องชำระ</dt>
                <dd className="text-2xl font-semibold text-[#F9A8D4]">
                  {formatThb(summary.grandTotal)}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Right: QR Code Payment Panel */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-white/[0.08] bg-[#151318] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode size={18} className="text-[#F9A8D4]" />
                <h2 className="text-sm font-semibold text-white">
                  {PAYMENT_QR_CONFIG.bankLabel}
                </h2>
              </div>
              <span className="rounded-full bg-[#F9A8D4]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#F9A8D4]">
                {formatThb(summary.grandTotal)}
              </span>
            </div>

            {/* QR Frame */}
            <div className="mt-5 flex flex-col items-center rounded-2xl bg-white p-3">
              <img
                src={PAYMENT_QR_CONFIG.qrImageUrl}
                alt="QR Code สำหรับชำระเงิน"
                className="w-full max-w-[290px] rounded-xl object-contain"
              />
            </div>

            <div className="mt-3 text-center">
              <p className="text-xs font-medium text-zinc-200">
                {PAYMENT_QR_CONFIG.accountName}
              </p>
              <p className="text-[11px] text-zinc-500">
                {PAYMENT_QR_CONFIG.accountNumber}
              </p>
            </div>

            {/* Optional Slip Upload + Preview */}
            <div className="mt-4 space-y-2.5 border-t border-white/[0.07] pt-4">
              <input
                ref={slipInputRef}
                type="file"
                accept="image/*"
                onChange={handleSlipFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => slipInputRef.current?.click()}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-dashed border-white/[0.15] bg-[#0D0C0F] px-3.5 py-2.5 text-xs text-zinc-400 transition hover:border-[#F9A8D4]/50 hover:text-zinc-200"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Upload size={14} className="shrink-0 text-[#F9A8D4]" />
                  <span className="truncate">
                    {slipFileName
                      ? `สลิป: ${slipFileName}`
                      : 'แนบสลิปการโอนเงิน (ไม่บังคับ)'}
                  </span>
                </span>
                <span className="shrink-0 text-[#F9A8D4]">
                  {slipFileName ? 'เปลี่ยนรูป' : 'เลือกไฟล์'}
                </span>
              </button>

              {slipPreviewUrl && (
                <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#0D0C0F] p-2.5">
                  <img
                    src={slipPreviewUrl}
                    alt="ตัวอย่างสลิปการโอนเงิน"
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-zinc-200">
                      {slipFileName}
                    </p>
                    <p className="text-[11px] text-emerald-400">
                      แนบสลิปพร้อมตรวจสอบแล้ว
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveSlip}
                    aria-label="ลบสลิปที่แนบ"
                    className="cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-rose-400"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Confirm Payment Button */}
            <button
              type="button"
              disabled={isAnyLoading || summary.selectedUnits === 0 || paymentTimer.expired}
              onClick={handleConfirmPaid}
              className="mt-5 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F9A8D4] text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShieldCheck size={16} />
              {isAnyLoading
                ? 'กำลังคำนวณยอด...'
                : paymentTimer.expired
                  ? 'QR หมดเวลาแล้ว (กดรีเฟรชเวลาด้านบน)'
                  : `ยืนยันการชำระเงิน (${formatThb(summary.grandTotal)})`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
