import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Home,
  Package,
  PackageCheck,
  Printer,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { ErrorState } from '../components/common/ErrorState';
import { ProductImage } from '../components/common/ProductImage';
import { useProductsByIds } from '../hooks/useProductsQuery';
import { useShopStore } from '../store/useShopStore';
import type { Product } from '../types/product';
import type { OrderRecord, OrderStatus } from '../types/store';
import { formatThb } from '../utils/pricing';

type StatusFilter = 'all' | OrderStatus;

const STATUS_TABS: readonly { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'paid', label: 'ชำระเงินแล้ว' },
  { id: 'packing', label: 'กำลังแพ็ก' },
  { id: 'shipping', label: 'กำลังจัดส่ง' },
  { id: 'delivered', label: 'จัดส่งสำเร็จ' },
];

const TRACKING_STEPS: readonly {
  status: OrderStatus;
  label: string;
  shortLabel: string;
}[] = [
  { status: 'paid', label: 'ชำระเงินแล้ว', shortLabel: 'ชำระแล้ว' },
  { status: 'packing', label: 'กำลังแพ็กสินค้า', shortLabel: 'แพ็กสินค้า' },
  { status: 'shipping', label: 'กำลังจัดส่ง', shortLabel: 'จัดส่ง' },
  { status: 'delivered', label: 'จัดส่งสำเร็จ', shortLabel: 'สำเร็จ' },
];

const STATUS_STEP_INDEX: Record<OrderStatus, number> = {
  paid: 0,
  packing: 1,
  shipping: 2,
  delivered: 3,
};

const STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    badgeClass: string;
    customerHint?: string;
    canCustomerConfirmDelivered?: boolean;
  }
> = {
  paid: {
    label: 'ชำระเงินแล้ว',
    badgeClass: 'bg-[#F9A8D4]/15 text-[#F9A8D4]',
    customerHint: 'รอแอดมินแพ็กสินค้า',
  },
  packing: {
    label: 'กำลังแพ็กสินค้า',
    badgeClass: 'bg-sky-400/15 text-sky-300',
    customerHint: 'ร้านค้ากำลังแพ็กพัสดุ',
  },
  shipping: {
    label: 'กำลังจัดส่ง',
    badgeClass: 'bg-amber-400/15 text-amber-300',
    canCustomerConfirmDelivered: true,
  },
  delivered: {
    label: 'จัดส่งสำเร็จ',
    badgeClass: 'bg-emerald-400/15 text-emerald-300',
  },
};

function formatOrderDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function StepIcon({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'paid':
      return <CheckCircle2 size={14} />;
    case 'packing':
      return <PackageCheck size={14} />;
    case 'shipping':
      return <Truck size={14} />;
    case 'delivered':
      return <Home size={14} />;
  }
}

export function OrdersPage() {
  const navigate = useNavigate();
  const orders = useShopStore((state) => state.orders);
  const updateOrderStatus = useShopStore((state) => state.updateOrderStatus);
  const removeOrder = useShopStore((state) => state.removeOrder);
  const clearOrders = useShopStore((state) => state.clearOrders);
  const addToCart = useShopStore((state) => state.addToCart);
  const setActiveCollectionTab = useShopStore(
    (state) => state.setActiveCollectionTab
  );
  const showToast = useShopStore((state) => state.showToast);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);
  const [receiptOrderCode, setReceiptOrderCode] = useState<string | null>(null);

  useEffect(() => {
    if (!receiptOrderCode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setReceiptOrderCode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [receiptOrderCode]);

  // Decoupled State: Zustand stores ONLY order metadata + product IDs -> TanStack Query resolves product details
  const uniqueProductIds = useMemo(() => {
    const idSet = new Set<number>();
    for (const order of orders) {
      for (const item of order.items) {
        idSet.add(item.id);
      }
    }
    return Array.from(idSet);
  }, [orders]);

  const productQueries = useProductsByIds(uniqueProductIds);
  const failedQuery = productQueries.find((q) => q.isError);

  const productMap = useMemo(() => {
    const map = new Map<number, Product>();
    productQueries.forEach((query, index) => {
      const id = uniqueProductIds[index];
      if (id !== undefined && query.data) {
        map.set(id, query.data);
      }
    });
    return map;
  }, [productQueries, uniqueProductIds]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((order) => order.status === statusFilter);
  }, [orders, statusFilter]);

  const totalSpentThb = useMemo(
    () => orders.reduce((sum, order) => sum + order.totalThb, 0),
    [orders]
  );

  const receiptOrder = useMemo(
    () =>
      receiptOrderCode
        ? (orders.find((o) => o.orderCode === receiptOrderCode) ?? null)
        : null,
    [orders, receiptOrderCode]
  );

  const handleReorder = (order: OrderRecord) => {
    for (const item of order.items) {
      addToCart(item.id, item.quantity);
    }
    setActiveCollectionTab('cart');
    showToast(`เพิ่มสินค้าจากคำสั่งซื้อ ${order.orderCode} ลงรถเข็นแล้ว`, 'success');
    navigate('/collection');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-white">
            ประวัติการสั่งซื้อ & ติดตามพัสดุ
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            สถานะพัสดุอัปเดตเรียลไทม์อัตโนมัติจากระบบแอดมิน • เก็บเฉพาะ ID ใน LocalStorage และดึงรายละเอียดผ่าน TanStack Query
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {orders.length > 0 && (
            <>
              <div className="rounded-xl border border-white/[0.08] bg-[#151318] px-3.5 py-2 text-xs">
                <span className="text-zinc-500">ยอดสั่งซื้อสะสม </span>
                <strong className="ml-1 text-[#F9A8D4]">
                  {formatThb(totalSpentThb)}
                </strong>
              </div>
              {confirmClearAll ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      clearOrders();
                      setConfirmClearAll(false);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-rose-500/90 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
                  >
                    ยืนยันล้างทั้งหมด
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="cursor-pointer rounded-xl border border-white/[0.1] px-3 py-2 text-xs font-medium text-zinc-400 transition hover:text-zinc-100"
                  >
                    ยกเลิก
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.1] px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:border-rose-400/50 hover:text-rose-400"
                >
                  <Trash2 size={14} />
                  ล้างประวัติ
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* API Error State with Retry */}
      {failedQuery && (
        <div className="no-print">
          <ErrorState
            compact
            title="โหลดข้อมูลสินค้าบางรายการในประวัติไม่สำเร็จ"
            message={
              failedQuery.error?.message ??
              'ไม่สามารถดึงรายละเอียดสินค้าจากเซิร์ฟเวอร์ได้'
            }
            onRetry={() => {
              productQueries.forEach((query) => {
                if (query.isError) void query.refetch();
              });
            }}
          />
        </div>
      )}

      {/* Status Filter Tabs */}
      {orders.length > 0 && (
        <div className="no-print flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? orders.length
                : orders.filter((o) => o.status === tab.id).length;
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                    : 'border border-white/[0.08] bg-[#151318] text-zinc-400 hover:border-[#F9A8D4]/40 hover:text-zinc-100'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {orders.length === 0 ? (
        <div className="no-print flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
          <ClipboardList size={32} className="text-[#F9A8D4]" />
          <h2 className="mt-3 text-base font-semibold text-white">
            ยังไม่มีประวัติการสั่งซื้อ
          </h2>
          <p className="mt-1 max-w-sm text-xs text-zinc-400">
            เมื่อคุณชำระเงินผ่านหน้า QR Code คำสั่งซื้อทั้งหมดจะถูกบันทึกไว้ที่นี่อัตโนมัติ
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
            >
              <ShoppingBag size={14} />
              ไปเลือกซื้อสินค้า
            </Link>
            <Link
              to="/collection"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] px-5 py-2 text-xs font-medium text-zinc-200 hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
            >
              เปิดรถเข็น
            </Link>
          </div>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="no-print flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-14 text-center">
          <Package size={28} className="text-zinc-500" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            ยังไม่มีคำสั่งซื้อในสถานะนี้
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className="mt-3 cursor-pointer text-xs font-medium text-[#F9A8D4] hover:underline"
          >
            ดูคำสั่งซื้อทั้งหมด
          </button>
        </div>
      ) : (
        <div className="no-print space-y-5">
          {filteredOrders.map((order) => {
            const meta = STATUS_META[order.status];
            const currentStepIdx = STATUS_STEP_INDEX[order.status];
            const totalUnits = order.items.reduce(
              (sum, item) => sum + item.quantity,
              0
            );

            return (
              <article
                key={order.orderCode}
                className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#151318]"
              >
                {/* Order Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-[#F9A8D4]">
                      {order.orderCode}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {formatOrderDateTime(order.createdAt)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                    >
                      <StepIcon status={order.status} />
                      {meta.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReceiptOrderCode(order.orderCode)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/[0.1] bg-[#0D0C0F] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
                    >
                      <ReceiptText size={13} />
                      ใบเสร็จ
                    </button>
                    <button
                      type="button"
                      onClick={() => removeOrder(order.orderCode)}
                      aria-label={`ลบคำสั่งซื้อ ${order.orderCode}`}
                      className="cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/[0.04] hover:text-rose-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* 4-Step Parcel Tracking Stepper */}
                <div className="border-b border-white/[0.06] bg-[#110F14] px-5 py-4">
                  <div className="relative grid grid-cols-4 gap-2">
                    {/* Background Track Line */}
                    <div className="pointer-events-none absolute top-3.5 right-[12.5%] left-[12.5%] h-0.5 bg-white/[0.08]" />
                    {/* Active Progress Line */}
                    <div
                      className="pointer-events-none absolute top-3.5 left-[12.5%] h-0.5 bg-[#F9A8D4] transition-all duration-300"
                      style={{
                        width: `${(currentStepIdx / (TRACKING_STEPS.length - 1)) * 75}%`,
                      }}
                    />

                    {TRACKING_STEPS.map((step, idx) => {
                      const isCompleted = idx <= currentStepIdx;
                      const isCurrent = idx === currentStepIdx;
                      return (
                        <div
                          key={step.status}
                          className="relative z-10 flex flex-col items-center text-center"
                        >
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs transition ${
                              isCompleted
                                ? 'border-[#F9A8D4] bg-[#F9A8D4] text-[#0D0C0F]'
                                : 'border-white/[0.15] bg-[#151318] text-zinc-500'
                            } ${isCurrent ? 'ring-4 ring-[#F9A8D4]/20' : ''}`}
                          >
                            <StepIcon status={step.status} />
                          </div>
                          <span
                            className={`mt-1.5 text-[10px] font-medium sm:text-[11px] ${
                              isCurrent
                                ? 'text-[#F9A8D4]'
                                : isCompleted
                                  ? 'text-zinc-200'
                                  : 'text-zinc-500'
                            }`}
                          >
                            <span className="sm:hidden">{step.shortLabel}</span>
                            <span className="hidden sm:inline">{step.label}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Order Line Items (resolved from TanStack Query) */}
                <div className="divide-y divide-white/[0.05] px-5 py-2">
                  {order.items.map((item) => {
                    const product = productMap.get(item.id);
                    const queryIdx = uniqueProductIds.indexOf(item.id);
                    const isLoading =
                      queryIdx >= 0 &&
                      (productQueries[queryIdx]?.isLoading ?? false);

                    return (
                      <div
                        key={`${order.orderCode}-${item.id}`}
                        className="flex items-center gap-3.5 py-3"
                      >
                        {isLoading ? (
                          <div className="skeleton h-14 w-14 shrink-0 rounded-xl bg-[#1F1C24]" />
                        ) : (
                          <Link
                            to={`/product/${item.id}`}
                            className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#FAF6F8] p-1.5"
                          >
                            <ProductImage
                              src={product?.thumbnail ?? ''}
                              alt={product?.title ?? `สินค้า #${item.id}`}
                              className="h-full w-full object-contain"
                            />
                          </Link>
                        )}

                        <div className="min-w-0 flex-1">
                          <Link
                            to={`/product/${item.id}`}
                            className="line-clamp-1 text-sm font-medium text-zinc-100 hover:text-[#F9A8D4]"
                          >
                            {product?.title ?? `สินค้า #${item.id}`}
                          </Link>
                          <p className="mt-0.5 text-xs text-zinc-500">
                            {formatThb(item.unitPriceThb)} × {item.quantity} ชิ้น
                          </p>
                        </div>

                        <p className="shrink-0 text-sm font-semibold text-zinc-200">
                          {formatThb(item.unitPriceThb * item.quantity)}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Shipping & Totals Footer */}
                <div className="flex flex-col justify-between gap-4 border-t border-white/[0.06] bg-[#0D0C0F]/60 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="space-y-0.5 text-xs text-zinc-400">
                    <p>
                      ผู้รับ:{' '}
                      <span className="text-zinc-200">{order.customerName}</span>
                      {order.phone ? ` (${order.phone})` : ''}
                    </p>
                    {order.address && (
                      <p className="line-clamp-1 text-zinc-500">
                        {order.address}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-zinc-500">
                      <span>รวม {totalUnits} ชิ้น</span>
                      {order.voucherCode && (
                        <span className="text-[#F9A8D4]">
                          โค้ด {order.voucherCode} (-
                          {formatThb(order.voucherDiscountThb)})
                        </span>
                      )}
                      <span>
                        ค่าส่ง:{' '}
                        {order.shippingFeeThb === 0
                          ? 'ฟรี'
                          : formatThb(order.shippingFeeThb)}
                      </span>
                      {order.slipFileName && (
                        <span>สลิป: {order.slipFileName}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                    <div className="text-right">
                      <p className="text-[11px] text-zinc-500">ยอดสุทธิ</p>
                      <p className="text-lg font-semibold text-[#F9A8D4]">
                        {formatThb(order.totalThb)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {meta.canCustomerConfirmDelivered ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateOrderStatus(order.orderCode, 'delivered')
                          }
                          className="cursor-pointer rounded-xl border border-[#F9A8D4]/45 bg-[#F9A8D4]/12 px-3.5 py-2 text-xs font-medium text-[#F9A8D4] transition hover:bg-[#F9A8D4]/20"
                        >
                          ยืนยันได้รับสินค้า
                        </button>
                      ) : meta.customerHint ? (
                        <span className="rounded-xl border border-white/[0.08] bg-[#151318] px-3 py-2 text-[11px] text-zinc-400">
                          {meta.customerHint}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-3.5 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                      >
                        <RotateCcw size={13} />
                        ซื้อซ้ำ
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`ใบเสร็จคำสั่งซื้อ ${receiptOrder.orderCode}`}
          className="receipt-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setReceiptOrderCode(null);
            }
          }}
        >
          <div className="receipt-sheet w-full max-w-lg overflow-hidden rounded-3xl border border-white/[0.12] bg-[#151318] shadow-2xl">
            {/* Modal Top Controls (hidden when printing) */}
            <div className="no-print flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <ReceiptText size={15} className="text-[#F9A8D4]" />
                ใบเสร็จรับเงิน / สรุปคำสั่งซื้อ
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrderCode(null)}
                aria-label="ปิดหน้าต่างใบเสร็จ"
                className="cursor-pointer rounded-lg p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {/* Receipt Content */}
            <div className="space-y-5 p-6 text-xs">
              <div className="flex items-start justify-between border-b border-dashed border-white/[0.12] pb-4">
                <div>
                  <p className="text-lg font-bold tracking-tight text-white">
                    Shop<span className="text-[#F9A8D4]">ix</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    ใบเสร็จรับเงินอิเล็กทรอนิกส์ (E-Receipt)
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-semibold text-[#F9A8D4]">
                    {receiptOrder.orderCode}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {formatOrderDateTime(receiptOrder.createdAt)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] text-zinc-500">ชื่อผู้รับ</p>
                  <p className="mt-0.5 font-medium text-zinc-100">
                    {receiptOrder.customerName}
                  </p>
                  {receiptOrder.phone && (
                    <p className="text-zinc-400">{receiptOrder.phone}</p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] text-zinc-500">สถานะปัจจุบัน</p>
                  <p className="mt-0.5 font-medium text-[#F9A8D4]">
                    {STATUS_META[receiptOrder.status].label}
                  </p>
                  {receiptOrder.slipFileName && (
                    <p className="truncate text-zinc-400">
                      สลิป: {receiptOrder.slipFileName}
                    </p>
                  )}
                </div>
                {receiptOrder.address && (
                  <div className="sm:col-span-2">
                    <p className="text-[11px] text-zinc-500">ที่อยู่จัดส่ง</p>
                    <p className="mt-0.5 text-zinc-300">
                      {receiptOrder.address}
                    </p>
                  </div>
                )}
              </div>

              {/* Line Items Table */}
              <div>
                <p className="mb-2 text-[11px] font-medium text-zinc-500">
                  รายการสินค้า
                </p>
                <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.06] bg-[#0D0C0F] px-4">
                  {receiptOrder.items.map((item) => {
                    const product = productMap.get(item.id);
                    return (
                      <div
                        key={`rcpt-${item.id}`}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-100">
                            {product?.title ?? `สินค้า #${item.id}`}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {formatThb(item.unitPriceThb)} × {item.quantity}
                          </p>
                        </div>
                        <span className="shrink-0 font-semibold text-zinc-200">
                          {formatThb(item.unitPriceThb * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Totals */}
              <dl className="space-y-1.5 border-t border-dashed border-white/[0.12] pt-4">
                {receiptOrder.voucherCode && (
                  <div className="flex justify-between text-[#F9A8D4]">
                    <dt>ส่วนลดโค้ด ({receiptOrder.voucherCode})</dt>
                    <dd>-{formatThb(receiptOrder.voucherDiscountThb)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-zinc-400">
                  <dt>ค่าจัดส่ง</dt>
                  <dd className="text-zinc-200">
                    {receiptOrder.shippingFeeThb === 0
                      ? 'ฟรี'
                      : formatThb(receiptOrder.shippingFeeThb)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between pt-2 text-sm">
                  <dt className="font-semibold text-white">ยอดชำระสุทธิ</dt>
                  <dd className="text-xl font-bold text-[#F9A8D4]">
                    {formatThb(receiptOrder.totalThb)}
                  </dd>
                </div>
              </dl>

              {/* Action Buttons (hidden when printing) */}
              <div className="no-print flex items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={() => setReceiptOrderCode(null)}
                  className="cursor-pointer rounded-xl border border-white/[0.1] px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white"
                >
                  ปิด
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-4 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                >
                  <Printer size={14} />
                  พิมพ์ / บันทึก PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
