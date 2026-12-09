import { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Coins,
  Download,
  FileCheck2,
  Package,
  Printer,
  Receipt,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { ProductImage } from '../common/ProductImage';
import type { Product } from '../../types/product';
import type { OrderRecord, OrderStatus } from '../../types/store';
import { formatThb } from '../../utils/pricing';

type DateRangeFilter = 'all' | 'today' | '7d' | '30d';
type StatusScope = 'all' | 'delivered' | 'active';

interface AdminRevenuePanelProps {
  orders: OrderRecord[];
  productMap: Map<number, Product>;
  onExportToast: (message: string) => void;
}

const DATE_RANGE_OPTIONS: readonly { id: DateRangeFilter; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'today', label: 'วันนี้' },
  { id: '7d', label: '7 วันล่าสุด' },
  { id: '30d', label: '30 วันล่าสุด' },
];

const STATUS_SCOPE_OPTIONS: readonly { id: StatusScope; label: string }[] = [
  { id: 'all', label: 'ทุกสถานะ' },
  { id: 'delivered', label: 'ปิดยอดแล้ว (จัดส่งสำเร็จ)' },
  { id: 'active', label: 'กำลังดำเนินการ' },
];

const STATUS_META: Record<
  OrderStatus,
  { label: string; barClass: string; badgeClass: string }
> = {
  paid: {
    label: 'ชำระแล้ว (รอแพ็ก)',
    barClass: 'bg-[#F9A8D4]',
    badgeClass: 'bg-[#F9A8D4]/15 text-[#F9A8D4]',
  },
  packing: {
    label: 'กำลังแพ็กสินค้า',
    barClass: 'bg-sky-400',
    badgeClass: 'bg-sky-400/15 text-sky-300',
  },
  shipping: {
    label: 'กำลังจัดส่ง',
    barClass: 'bg-amber-400',
    badgeClass: 'bg-amber-400/15 text-amber-300',
  },
  delivered: {
    label: 'จัดส่งสำเร็จ',
    barClass: 'bg-emerald-400',
    badgeClass: 'bg-emerald-400/15 text-emerald-300',
  },
};

const STAGE_ORDER: readonly OrderStatus[] = [
  'delivered',
  'shipping',
  'packing',
  'paid',
];

function computeOrderGross(order: OrderRecord): number {
  return order.items.reduce(
    (sum, item) => sum + item.unitPriceThb * item.quantity,
    0
  );
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(date);
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function toLocalDayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'unknown';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AdminRevenuePanel({
  orders,
  productMap,
  onExportToast,
}: AdminRevenuePanelProps) {
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [statusScope, setStatusScope] = useState<StatusScope>('all');

  const filteredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    return orders.filter((order) => {
      if (statusScope === 'delivered' && order.status !== 'delivered') {
        return false;
      }
      if (statusScope === 'active' && order.status === 'delivered') {
        return false;
      }
      if (dateRange === 'all') return true;
      const orderTs = new Date(order.createdAt).getTime();
      if (Number.isNaN(orderTs)) return true;
      if (dateRange === 'today') return orderTs >= startOfToday;
      if (dateRange === '7d') return orderTs >= startOfToday - 6 * dayMs;
      return orderTs >= startOfToday - 29 * dayMs;
    });
  }, [orders, dateRange, statusScope]);

  const summary = useMemo(() => {
    let grossThb = 0;
    let discountThb = 0;
    let shippingThb = 0;
    let netThb = 0;
    let deliveredNetThb = 0;
    let activeNetThb = 0;
    let totalUnits = 0;
    let slipAttachedCount = 0;
    let voucherUsedCount = 0;

    const byStatus: Record<OrderStatus, { count: number; netThb: number }> = {
      paid: { count: 0, netThb: 0 },
      packing: { count: 0, netThb: 0 },
      shipping: { count: 0, netThb: 0 },
      delivered: { count: 0, netThb: 0 },
    };

    const dailyMap = new Map<
      string,
      { dayKey: string; sampleIso: string; count: number; netThb: number }
    >();

    const productAgg = new Map<
      number,
      { id: number; units: number; revenueThb: number; orderCount: number }
    >();

    const voucherAgg = new Map<
      string,
      { code: string; uses: number; discountThb: number; netRevenueThb: number }
    >();

    for (const order of filteredOrders) {
      const orderGross = computeOrderGross(order);
      grossThb += orderGross;
      discountThb += order.voucherDiscountThb;
      shippingThb += order.shippingFeeThb;
      netThb += order.totalThb;

      if (order.status === 'delivered') {
        deliveredNetThb += order.totalThb;
      } else {
        activeNetThb += order.totalThb;
      }

      if (order.slipFileName) slipAttachedCount += 1;

      const stageBucket = byStatus[order.status];
      stageBucket.count += 1;
      stageBucket.netThb += order.totalThb;

      const dayKey = toLocalDayKey(order.createdAt);
      const dayBucket = dailyMap.get(dayKey);
      if (dayBucket) {
        dayBucket.count += 1;
        dayBucket.netThb += order.totalThb;
      } else {
        dailyMap.set(dayKey, {
          dayKey,
          sampleIso: order.createdAt,
          count: 1,
          netThb: order.totalThb,
        });
      }

      if (order.voucherCode) {
        voucherUsedCount += 1;
        const vBucket = voucherAgg.get(order.voucherCode);
        if (vBucket) {
          vBucket.uses += 1;
          vBucket.discountThb += order.voucherDiscountThb;
          vBucket.netRevenueThb += order.totalThb;
        } else {
          voucherAgg.set(order.voucherCode, {
            code: order.voucherCode,
            uses: 1,
            discountThb: order.voucherDiscountThb,
            netRevenueThb: order.totalThb,
          });
        }
      }

      const seenInOrder = new Set<number>();
      for (const item of order.items) {
        totalUnits += item.quantity;
        const lineTotal = item.unitPriceThb * item.quantity;
        const pBucket = productAgg.get(item.id);
        if (pBucket) {
          pBucket.units += item.quantity;
          pBucket.revenueThb += lineTotal;
          if (!seenInOrder.has(item.id)) {
            pBucket.orderCount += 1;
            seenInOrder.add(item.id);
          }
        } else {
          productAgg.set(item.id, {
            id: item.id,
            units: item.quantity,
            revenueThb: lineTotal,
            orderCount: 1,
          });
          seenInOrder.add(item.id);
        }
      }
    }

    const dailySeries = Array.from(dailyMap.values())
      .sort((a, b) => a.dayKey.localeCompare(b.dayKey))
      .slice(-7);

    const topProducts = Array.from(productAgg.values())
      .sort((a, b) => b.revenueThb - a.revenueThb)
      .slice(0, 6);

    const voucherStats = Array.from(voucherAgg.values()).sort(
      (a, b) => b.discountThb - a.discountThb
    );

    const aovThb =
      filteredOrders.length > 0 ? Math.round(netThb / filteredOrders.length) : 0;

    return {
      grossThb,
      discountThb,
      shippingThb,
      netThb,
      deliveredNetThb,
      activeNetThb,
      totalUnits,
      slipAttachedCount,
      voucherUsedCount,
      aovThb,
      byStatus,
      dailySeries,
      topProducts,
      voucherStats,
    };
  }, [filteredOrders]);

  const maxDailyRevenue = useMemo(
    () =>
      summary.dailySeries.reduce((max, d) => Math.max(max, d.netThb), 1),
    [summary.dailySeries]
  );

  const maxProductRevenue = useMemo(
    () =>
      summary.topProducts.reduce((max, p) => Math.max(max, p.revenueThb), 1),
    [summary.topProducts]
  );

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) return;
    const headers = [
      'เลขคำสั่งซื้อ',
      'วันเวลา',
      'ลูกค้า',
      'เบอร์โทร',
      'สถานะ',
      'จำนวนชิ้น',
      'ยอดสินค้า (บาท)',
      'โค้ดส่วนลด',
      'ส่วนลด (บาท)',
      'ค่าส่ง (บาท)',
      'ยอดรับสุทธิ (บาท)',
      'สลิปการโอน',
    ];
    const rows = filteredOrders.map((order) => {
      const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
      const gross = computeOrderGross(order);
      return [
        order.orderCode,
        formatDateTime(order.createdAt),
        order.customerName,
        order.phone,
        STATUS_META[order.status].label,
        units,
        gross,
        order.voucherCode ?? '-',
        order.voucherDiscountThb,
        order.shippingFeeThb,
        order.totalThb,
        order.slipFileName ?? 'ไม่ได้แนบ',
      ]
        .map(csvEscape)
        .join(',');
    });

    const totalsRow = [
      'รวมทั้งหมด',
      `${filteredOrders.length} รายการ`,
      '',
      '',
      '',
      summary.totalUnits,
      summary.grossThb,
      '',
      summary.discountThb,
      summary.shippingThb,
      summary.netThb,
      `${summary.slipAttachedCount}/${filteredOrders.length} บิล`,
    ]
      .map(csvEscape)
      .join(',');

    // UTF-8 BOM so Thai characters open cleanly in Excel
    const csvContent = '\uFEFF' + [headers.join(','), ...rows, totalsRow].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const todayStamp = toLocalDayKey(new Date().toISOString());
    link.href = url;
    link.download = `shopix-revenue-${todayStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExportToast(`ส่งออกรายงานยอดขาย ${filteredOrders.length} รายการเป็น CSV แล้ว`);
  };

  return (
    <div className="admin-print-sheet space-y-6">
      {/* Filter & Export Bar */}
      <div className="no-print flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#151318] p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[#0D0C0F] p-1">
            {DATE_RANGE_OPTIONS.map((opt) => {
              const active = dateRange === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateRange(opt.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-[#F9A8D4] font-semibold text-[#0D0C0F]'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[#0D0C0F] p-1">
            {STATUS_SCOPE_OPTIONS.map((opt) => {
              const active = statusScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusScope(opt.id)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                    active
                      ? 'bg-white/[0.12] text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filteredOrders.length === 0}
            onClick={handleExportCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-3.5 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={14} />
            ส่งออก CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0D0C0F] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
          >
            <Printer size={14} />
            พิมพ์รายงาน
          </button>
        </div>
      </div>

      {/* 4 Financial Breakdown KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl border border-[#F9A8D4]/25 bg-[#151318] p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>ยอดรับสุทธิทั้งหมด</span>
            <Coins size={16} className="text-[#F9A8D4]" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#F9A8D4]">
            {formatThb(summary.netThb)}
          </p>
          <p className="mt-1.5 text-[11px] text-zinc-400">
            ปิดยอดสำเร็จ{' '}
            <span className="font-medium text-emerald-300">
              {formatThb(summary.deliveredNetThb)}
            </span>
            {' • '}รอดำเนินการ{' '}
            <span className="font-medium text-amber-300">
              {formatThb(summary.activeNetThb)}
            </span>
          </p>
        </div>

        <div className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>ยอดขายสินค้าก่อนหักส่วนลด</span>
            <TrendingUp size={16} className="text-sky-300" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-white">
            {formatThb(summary.grossThb)}
          </p>
          <p className="mt-1.5 text-[11px] text-zinc-400">
            จาก {filteredOrders.length} คำสั่งซื้อ • ขายออกทั้งหมด{' '}
            <span className="font-medium text-zinc-200">
              {summary.totalUnits} ชิ้น
            </span>
          </p>
        </div>

        <div className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>ส่วนลดโค้ด & ค่าจัดส่ง</span>
            <Tag size={16} className="text-rose-300" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-rose-300">
            -{formatThb(summary.discountThb)}
          </p>
          <p className="mt-1.5 text-[11px] text-zinc-400">
            ใช้โค้ด {summary.voucherUsedCount} บิล • ค่าจัดส่งรวม{' '}
            <span className="font-medium text-zinc-200">
              +{formatThb(summary.shippingThb)}
            </span>
          </p>
        </div>

        <div className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>ยอดเฉลี่ยต่อบิล (AOV)</span>
            <FileCheck2 size={16} className="text-emerald-300" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-white">
            {formatThb(summary.aovThb)}
          </p>
          <p className="mt-1.5 text-[11px] text-zinc-400">
            แนบสลิปโอนแล้ว{' '}
            <span className="font-medium text-emerald-300">
              {summary.slipAttachedCount}/{filteredOrders.length} บิล
            </span>
          </p>
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
          <BarChart3 size={30} className="text-zinc-500" />
          <h2 className="mt-3 text-sm font-semibold text-white">
            ยังไม่มีข้อมูลยอดขายในช่วงที่เลือก
          </h2>
          <p className="mt-1 max-w-sm text-xs text-zinc-400">
            เมื่อลูกค้ากดสั่งซื้อสินค้าจากหน้า Checkout ยอดเงินจะถูกรวมเข้ามาที่หน้านี้แบบเรียลไทม์ทันที
          </p>
        </div>
      ) : (
        <>
          {/* Analytics Row 1: Revenue by Stage + Daily Revenue */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Revenue by Stage */}
            <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <CheckCircle2 size={16} className="text-[#F9A8D4]" />
                  สัดส่วนรายได้แยกตามสถานะ
                </h2>
                <span className="text-[11px] text-zinc-500">
                  {filteredOrders.length} บิล
                </span>
              </div>

              {/* Stacked Bar */}
              <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[#0D0C0F]">
                {STAGE_ORDER.map((status) => {
                  const bucket = summary.byStatus[status];
                  const pct =
                    summary.netThb > 0
                      ? (bucket.netThb / summary.netThb) * 100
                      : 0;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={status}
                      style={{ width: `${pct}%` }}
                      title={`${STATUS_META[status].label}: ${formatThb(bucket.netThb)}`}
                      className={`h-full transition-all duration-300 ${STATUS_META[status].barClass}`}
                    />
                  );
                })}
              </div>

              <div className="mt-4 space-y-2.5">
                {STAGE_ORDER.map((status) => {
                  const bucket = summary.byStatus[status];
                  const pct =
                    summary.netThb > 0
                      ? Math.round((bucket.netThb / summary.netThb) * 100)
                      : 0;
                  return (
                    <div
                      key={status}
                      className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#0D0C0F]/80 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${STATUS_META[status].barClass}`}
                        />
                        <span className="text-zinc-200">
                          {STATUS_META[status].label}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          ({bucket.count} บิล)
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-zinc-500">
                          {pct}%
                        </span>
                        <span className="font-semibold text-white">
                          {formatThb(bucket.netThb)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Daily Revenue Bars */}
            <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <BarChart3 size={16} className="text-[#F9A8D4]" />
                  สรุปยอดขายรายวัน (ล่าสุด {summary.dailySeries.length} วัน)
                </h2>
                <span className="text-[11px] text-zinc-500">ยอดรับสุทธิ</span>
              </div>

              <div className="mt-5 space-y-3">
                {summary.dailySeries.map((day) => {
                  const widthPct = Math.max(
                    6,
                    Math.round((day.netThb / maxDailyRevenue) * 100)
                  );
                  return (
                    <div key={day.dayKey} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-300">
                          {formatShortDate(day.sampleIso)}
                          <span className="ml-2 text-[11px] font-normal text-zinc-500">
                            {day.count} ออเดอร์
                          </span>
                        </span>
                        <span className="font-semibold text-[#F9A8D4]">
                          {formatThb(day.netThb)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0D0C0F]">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-[#F9A8D4] to-[#FBCFE8] transition-all duration-300"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Analytics Row 2: Top Products + Voucher Impact */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Top Products */}
            <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Package size={16} className="text-[#F9A8D4]" />
                  สินค้าทำรายได้สูงสุด
                </h2>
                <span className="text-[11px] text-zinc-500">
                  Top {summary.topProducts.length}
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {summary.topProducts.map((entry, idx) => {
                  const product = productMap.get(entry.id);
                  const widthPct = Math.max(
                    8,
                    Math.round((entry.revenueThb / maxProductRevenue) * 100)
                  );
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center gap-3 rounded-2xl border border-white/[0.05] bg-[#0D0C0F]/80 p-2.5"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F9A8D4]/15 font-mono text-[11px] font-bold text-[#F9A8D4]">
                        {idx + 1}
                      </span>
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#FAF6F8] p-1">
                        <ProductImage
                          src={product?.thumbnail ?? ''}
                          alt={product?.title ?? `สินค้า #${entry.id}`}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-medium text-zinc-100">
                            {product?.title ?? `สินค้า #${entry.id}`}
                          </p>
                          <span className="shrink-0 text-xs font-semibold text-[#F9A8D4]">
                            {formatThb(entry.revenueThb)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              style={{ width: `${widthPct}%` }}
                              className="h-full rounded-full bg-[#F9A8D4]"
                            />
                          </div>
                          <span className="shrink-0 text-[10px] text-zinc-500">
                            {entry.units} ชิ้น • {entry.orderCount} บิล
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Voucher Breakdown */}
            <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Tag size={16} className="text-[#F9A8D4]" />
                  สรุปการใช้โค้ดส่วนลด
                </h2>
                <span className="text-[11px] text-zinc-500">
                  รวมลด -{formatThb(summary.discountThb)}
                </span>
              </div>

              {summary.voucherStats.length === 0 ? (
                <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.08] bg-[#0D0C0F]/60 px-4 py-10 text-center text-xs text-zinc-500">
                  ยังไม่มีคำสั่งซื้อที่ใช้โค้ดส่วนลดในช่วงเวลานี้
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {summary.voucherStats.map((voucher) => (
                    <div
                      key={voucher.code}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.05] bg-[#0D0C0F]/80 px-3.5 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-lg border border-[#F9A8D4]/30 bg-[#F9A8D4]/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F9A8D4]">
                          {voucher.code}
                        </span>
                        <span className="text-zinc-400">
                          ใช้แล้ว {voucher.uses} ครั้ง
                        </span>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-rose-300">
                          ลดรวม -{formatThb(voucher.discountThb)}
                        </p>
                        <p className="text-[10px] text-zinc-500">
                          สร้างยอดสุทธิ {formatThb(voucher.netRevenueThb)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Complete Financial Audit Ledger Table */}
          <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#151318]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Receipt size={16} className="text-[#F9A8D4]" />
                  บัญชีตรวจสอบยอดรับเงินทั้งหมด
                </h2>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  แสดงครบทุกบิลพร้อมยอดสินค้า ส่วนลด ค่าส่ง และยอดสุทธิที่ได้รับจริง
                </p>
              </div>
              <span className="rounded-full bg-[#0D0C0F] px-3 py-1 text-xs font-medium text-zinc-300">
                ทั้งหมด {filteredOrders.length} รายการ
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] bg-[#0D0C0F]/70 text-[11px] text-zinc-400">
                    <th className="px-4 py-3 font-medium">เลขคำสั่งซื้อ / เวลา</th>
                    <th className="px-4 py-3 font-medium">ลูกค้า</th>
                    <th className="px-4 py-3 text-right font-medium">ยอดสินค้า</th>
                    <th className="px-4 py-3 text-right font-medium">ส่วนลดโค้ด</th>
                    <th className="px-4 py-3 text-right font-medium">ค่าส่ง</th>
                    <th className="px-4 py-3 text-right font-medium">ยอดรับสุทธิ</th>
                    <th className="px-4 py-3 font-medium">สถานะ / สลิป</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredOrders.map((order) => {
                    const gross = computeOrderGross(order);
                    const units = order.items.reduce(
                      (sum, item) => sum + item.quantity,
                      0
                    );
                    const meta = STATUS_META[order.status];
                    return (
                      <tr
                        key={`ledger-${order.orderCode}`}
                        className="transition hover:bg-white/[0.02]"
                      >
                        <td className="px-4 py-3">
                          <p className="font-mono font-semibold text-[#F9A8D4]">
                            {order.orderCode}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {formatDateTime(order.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-zinc-100">
                            {order.customerName}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {units} ชิ้น{order.phone ? ` • ${order.phone}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right text-zinc-300">
                          {formatThb(gross)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {order.voucherDiscountThb > 0 ? (
                            <div>
                              <span className="font-medium text-rose-300">
                                -{formatThb(order.voucherDiscountThb)}
                              </span>
                              {order.voucherCode && (
                                <p className="font-mono text-[10px] text-zinc-500">
                                  {order.voucherCode}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-zinc-600">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-zinc-300">
                          {order.shippingFeeThb === 0 ? (
                            <span className="text-emerald-300">ฟรี</span>
                          ) : (
                            formatThb(order.shippingFeeThb)
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-[#F9A8D4]">
                          {formatThb(order.totalThb)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <p className="mt-0.5 text-[10px] text-zinc-500">
                            {order.slipFileName
                              ? `สลิป: ${order.slipFileName}`
                              : 'ไม่แนบไฟล์สลิป'}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#F9A8D4]/25 bg-[#0D0C0F] font-semibold">
                    <td colSpan={2} className="px-4 py-3.5 text-zinc-200">
                      รวมทั้งหมด ({filteredOrders.length} รายการ •{' '}
                      {summary.totalUnits} ชิ้น)
                    </td>
                    <td className="px-4 py-3.5 text-right text-white">
                      {formatThb(summary.grossThb)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-rose-300">
                      -{formatThb(summary.discountThb)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-zinc-200">
                      {formatThb(summary.shippingThb)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-sm text-[#F9A8D4]">
                      {formatThb(summary.netThb)}
                    </td>
                    <td className="px-4 py-3.5 text-[11px] font-normal text-zinc-400">
                      แนบสลิป {summary.slipAttachedCount}/
                      {filteredOrders.length}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
