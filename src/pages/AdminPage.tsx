import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  Lock,
  LogOut,
  Package,
  PackageCheck,
  Pencil,
  Search,
  Shield,
  SlidersHorizontal,
  Store,
  Ticket,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { AdminProductsPanel } from '../components/admin/AdminProductsPanel';
import { AdminRevenuePanel } from '../components/admin/AdminRevenuePanel';
import { AdminSiteControlPanel } from '../components/admin/AdminSiteControlPanel';
import { AdminVouchersPanel } from '../components/admin/AdminVouchersPanel';
import { ErrorState } from '../components/common/ErrorState';
import { ProductImage } from '../components/common/ProductImage';
import { useProductsByIds } from '../hooks/useProductsQuery';
import { useShopStore } from '../store/useShopStore';
import type { Product } from '../types/product';
import type { OrderRecord, OrderStatus } from '../types/store';
import {
  clearAdminTabSession,
  getAdminTabSession,
  saveAdminTabSession,
  verifyAdminCredentials,
  type AdminTabSession,
} from '../utils/adminAuth';
import { formatThb } from '../utils/pricing';

type AdminFilter = 'all' | OrderStatus;
type AdminSection = 'orders' | 'revenue' | 'products' | 'vouchers' | 'site';

interface OrderEditDraft {
  orderCode: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  address: string;
  voucherCode: string;
  voucherDiscountThb: string;
  shippingFeeThb: string;
  totalThb: string;
  slipFileName: string;
  itemsGrossThb: number;
}

const VALID_ADMIN_SECTIONS: readonly AdminSection[] = [
  'orders',
  'revenue',
  'products',
  'vouchers',
  'site',
];

const ADMIN_TABS: readonly { id: AdminFilter; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'paid', label: 'รอแพ็ก' },
  { id: 'packing', label: 'กำลังแพ็ก' },
  { id: 'shipping', label: 'กำลังจัดส่ง' },
  { id: 'delivered', label: 'จัดส่งสำเร็จ' },
];

const ORDER_STAGES: readonly {
  status: OrderStatus;
  label: string;
  badgeClass: string;
  nextStatus?: OrderStatus;
  nextActionLabel?: string;
}[] = [
  {
    status: 'paid',
    label: 'รอแพ็กสินค้า',
    badgeClass: 'bg-[#F9A8D4]/15 text-[#F9A8D4]',
    nextStatus: 'packing',
    nextActionLabel: 'เริ่มแพ็กสินค้า',
  },
  {
    status: 'packing',
    label: 'กำลังแพ็กสินค้า',
    badgeClass: 'bg-sky-400/15 text-sky-300',
    nextStatus: 'shipping',
    nextActionLabel: 'ส่งมอบขนส่ง',
  },
  {
    status: 'shipping',
    label: 'กำลังจัดส่ง',
    badgeClass: 'bg-amber-400/15 text-amber-300',
    nextStatus: 'delivered',
    nextActionLabel: 'ปิดงาน (จัดส่งสำเร็จ)',
  },
  {
    status: 'delivered',
    label: 'จัดส่งสำเร็จ',
    badgeClass: 'bg-emerald-400/15 text-emerald-300',
  },
];

const STAGE_MAP: Record<OrderStatus, (typeof ORDER_STAGES)[number]> = {
  paid: ORDER_STAGES[0]!,
  packing: ORDER_STAGES[1]!,
  shipping: ORDER_STAGES[2]!,
  delivered: ORDER_STAGES[3]!,
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function StageIcon({ status }: { status: OrderStatus }) {
  switch (status) {
    case 'paid':
      return <CheckCircle2 size={13} />;
    case 'packing':
      return <PackageCheck size={13} />;
    case 'shipping':
      return <Truck size={13} />;
    case 'delivered':
      return <Home size={13} />;
  }
}

export function AdminPage() {
  const [adminSession, setAdminSession] = useState<AdminTabSession | null>(() =>
    getAdminTabSession()
  );
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeSection: AdminSection =
    rawTab && (VALID_ADMIN_SECTIONS as readonly string[]).includes(rawTab)
      ? (rawTab as AdminSection)
      : 'orders';
  const [statusFilter, setStatusFilter] = useState<AdminFilter>('all');
  const [orderSearch, setOrderSearch] = useState<string>('');
  const [editingOrder, setEditingOrder] = useState<OrderEditDraft | null>(null);
  const [confirmClearOrders, setConfirmClearOrders] = useState<boolean>(false);

  const setActiveSection = (section: AdminSection) => {
    if (section === 'orders') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: section }, { replace: true });
    }
  };

  const orders = useShopStore((state) => state.orders);
  const userReviews = useShopStore((state) => state.userReviews);
  const updateOrderStatus = useShopStore((state) => state.updateOrderStatus);
  const updateOrder = useShopStore((state) => state.updateOrder);
  const removeOrder = useShopStore((state) => state.removeOrder);
  const clearOrders = useShopStore((state) => state.clearOrders);
  const showToast = useShopStore((state) => state.showToast);

  const uniqueProductIds = useMemo(() => {
    const idSet = new Set<number>();
    for (const order of orders) {
      for (const item of order.items) {
        idSet.add(item.id);
      }
    }
    for (const rev of userReviews) {
      idSet.add(rev.productId);
    }
    return Array.from(idSet);
  }, [orders, userReviews]);

  const productQueries = useProductsByIds(adminSession ? uniqueProductIds : []);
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

  const stats = useMemo(() => {
    let revenue = 0;
    let paid = 0;
    let packing = 0;
    let shipping = 0;
    let delivered = 0;
    for (const order of orders) {
      revenue += order.totalThb;
      if (order.status === 'paid') paid += 1;
      else if (order.status === 'packing') packing += 1;
      else if (order.status === 'shipping') shipping += 1;
      else delivered += 1;
    }
    return { revenue, total: orders.length, paid, packing, shipping, delivered };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const needle = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!needle) return true;
      return (
        order.orderCode.toLowerCase().includes(needle) ||
        order.customerName.toLowerCase().includes(needle) ||
        order.phone.toLowerCase().includes(needle)
      );
    });
  }, [orders, statusFilter, orderSearch]);

  const handleAdminLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError(null);
    if (!username.trim() || !password) {
      setLoginError('กรุณากรอกชื่อผู้ใช้และรหัสผ่านแอดมิน');
      return;
    }
    setSubmitting(true);
    try {
      const valid = await verifyAdminCredentials(username, password);
      if (!valid) {
        setLoginError('ชื่อผู้ใช้หรือรหัสผ่านแอดมินไม่ถูกต้อง');
        return;
      }
      const nextSession = saveAdminTabSession(username);
      setAdminSession(nextSession);
      setPassword('');
      showToast('เข้าสู่ระบบผู้ดูแล Shopix Admin แล้ว', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminLogout = () => {
    clearAdminTabSession();
    setAdminSession(null);
    setPassword('');
    showToast('ออกจากโหมดแอดมินแล้ว', 'info');
  };

  const openOrderEditor = (order: OrderRecord) => {
    const itemsGrossThb = order.items.reduce(
      (sum, item) => sum + item.unitPriceThb * item.quantity,
      0
    );
    setEditingOrder({
      orderCode: order.orderCode,
      status: order.status,
      customerName: order.customerName,
      phone: order.phone,
      address: order.address,
      voucherCode: order.voucherCode ?? '',
      voucherDiscountThb: String(order.voucherDiscountThb),
      shippingFeeThb: String(order.shippingFeeThb),
      totalThb: String(order.totalThb),
      slipFileName: order.slipFileName ?? '',
      itemsGrossThb,
    });
  };

  const handleSaveOrderEdit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingOrder) return;
    updateOrder(editingOrder.orderCode, {
      status: editingOrder.status,
      customerName: editingOrder.customerName.trim() || 'ลูกค้า Shopix',
      phone: editingOrder.phone.trim(),
      address: editingOrder.address.trim(),
      voucherCode: editingOrder.voucherCode.trim()
        ? editingOrder.voucherCode.trim().toUpperCase()
        : null,
      voucherDiscountThb: Math.max(
        0,
        Number(editingOrder.voucherDiscountThb) || 0
      ),
      shippingFeeThb: Math.max(0, Number(editingOrder.shippingFeeThb) || 0),
      totalThb: Math.max(0, Number(editingOrder.totalThb) || 0),
      slipFileName: editingOrder.slipFileName.trim() || null,
    });
    setEditingOrder(null);
  };

  // Per-tab Admin Login Gate
  if (!adminSession) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-[#F9A8D4]"
          >
            <ArrowLeft size={14} />
            กลับหน้าร้านค้า
          </Link>
        </div>

        <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F9A8D4]/15 text-[#F9A8D4]">
              <Shield size={22} />
            </span>
            <div>
              <h1 className="text-xl font-semibold text-white">
                Shopix <span className="text-[#F9A8D4]">Admin</span>
              </h1>
              <p className="text-xs text-zinc-400">
                ระบบหลังบ้านจัดการออเดอร์และจัดส่งพัสดุ
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-[#F9A8D4]/25 bg-[#0D0C0F] px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-400">
            เซสชันแอดมินแยกอิสระต่อแท็บ (<code className="text-[#F9A8D4]">sessionStorage</code>)
            สามารถเปิดคู่กับหน้าลูกค้าอีกหน้าต่างเพื่อดูสถานะพัสดุซิงก์เรียลไทม์ได้
          </div>

          <form onSubmit={(e) => void handleAdminLogin(e)} className="mt-5 space-y-4">
            <label className="block space-y-1.5 text-xs">
              <span className="text-zinc-400">ชื่อผู้ดูแลระบบ</span>
              <div className="flex items-center rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 focus-within:border-[#F9A8D4]/60">
                <User size={15} className="shrink-0 text-zinc-500" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอกชื่อผู้ดูแลระบบ"
                  className="w-full bg-transparent px-2.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                />
              </div>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="text-zinc-400">รหัสผ่านแอดมิน</span>
              <div className="flex items-center rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 focus-within:border-[#F9A8D4]/60">
                <Lock size={15} className="shrink-0 text-zinc-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่าน"
                  className="w-full bg-transparent px-2.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="cursor-pointer p-1 text-zinc-500 hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {loginError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                <AlertCircle size={15} className="shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F9A8D4] text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8] disabled:opacity-50"
            >
              <Shield size={16} />
              {submitting ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่โหมดแอดมิน'}
            </button>
          </form>

          <p className="mt-4 text-center font-mono text-[11px] text-zinc-500">
            Admin Default: admin / admin1234
          </p>
        </section>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-3xl border border-[#F9A8D4]/25 bg-[#151318] p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9A8D4]/15 px-3 py-1 text-xs font-semibold text-[#F9A8D4]">
                <Shield size={13} />
                Admin Mode (@{adminSession.username})
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/12 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                ซิงก์เรียลไทม์ข้ามแท็บ
              </span>
            </div>
            <h1 className="text-2xl font-semibold text-white">
              แผงควบคุมจัดการคำสั่งซื้อ <span className="text-[#F9A8D4]">Shopix Admin</span>
            </h1>
            <p className="text-xs text-zinc-400">
              จัดการออเดอร์ ตรวจสอบยอดขาย แก้ไขสินค้า/ราคา/สต็อก โค้ดส่วนลด ข้อความหน้าร้าน รีวิว และบัญชีสมาชิกได้ครบทุกส่วนแบบเรียลไทม์
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0D0C0F] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
            >
              <Store size={14} />
              เปิดแท็บหน้าร้าน (/)
            </a>
            <a
              href="/orders"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F9A8D4]/45 bg-[#F9A8D4]/12 px-3 py-2 text-xs font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
            >
              <ExternalLink size={14} />
              แท็บลูกค้า (/orders)
            </a>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0D0C0F] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-rose-400/50 hover:text-rose-400"
            >
              <LogOut size={14} />
              ออกจากแอดมิน
            </button>
          </div>
        </div>

        {/* 5 Full-Control CMS Section Switcher */}
        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-white/[0.08] bg-[#0D0C0F] p-1">
            <button
              type="button"
              onClick={() => setActiveSection('orders')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeSection === 'orders'
                  ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <ClipboardList size={14} />
              จัดการออเดอร์ ({stats.total})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('revenue')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeSection === 'revenue'
                  ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <BarChart3 size={14} />
              ตรวจสอบยอดขายทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('products')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeSection === 'products'
                  ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Package size={14} />
              จัดการสินค้า
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('vouchers')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeSection === 'vouchers'
                  ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Ticket size={14} />
              โค้ดส่วนลด
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('site')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeSection === 'site'
                  ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <SlidersHorizontal size={14} />
              หน้าร้าน & สมาชิก
            </button>
          </div>
          <span className="text-[11px] text-zinc-500">
            ยอดรับสุทธิสะสม{' '}
            <strong className="text-[#F9A8D4]">{formatThb(stats.revenue)}</strong>
          </span>
        </div>

        {/* KPI Cards */}
        <div className="no-print mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <button
            type="button"
            onClick={() => setActiveSection('revenue')}
            className="cursor-pointer rounded-2xl border border-[#F9A8D4]/20 bg-[#0D0C0F] p-3.5 text-left transition hover:border-[#F9A8D4]/60"
          >
            <p className="text-[11px] text-zinc-400">ยอดขายรวม • ดูรายละเอียด</p>
            <p className="mt-1 text-lg font-semibold text-[#F9A8D4]">
              {formatThb(stats.revenue)}
            </p>
          </button>
          <div className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5">
            <p className="text-[11px] text-zinc-500">ออเดอร์ทั้งหมด</p>
            <p className="mt-1 text-lg font-semibold text-white">
              {stats.total}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5">
            <p className="text-[11px] text-zinc-500">รอแพ็กสินค้า</p>
            <p className="mt-1 text-lg font-semibold text-[#F9A8D4]">
              {stats.paid}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5">
            <p className="text-[11px] text-zinc-500">กำลังแพ็ก / จัดส่ง</p>
            <p className="mt-1 text-lg font-semibold text-amber-300">
              {stats.packing + stats.shipping}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5 sm:col-span-1">
            <p className="text-[11px] text-zinc-500">จัดส่งสำเร็จ</p>
            <p className="mt-1 text-lg font-semibold text-emerald-300">
              {stats.delivered}
            </p>
          </div>
        </div>
      </section>

      {failedQuery && (
        <ErrorState
          compact
          title="โหลดข้อมูลสินค้าในคำสั่งซื้อไม่สำเร็จ"
          message={failedQuery.error?.message}
          onRetry={() => {
            productQueries.forEach((q) => {
              if (q.isError) void q.refetch();
            });
          }}
        />
      )}

      {activeSection === 'revenue' ? (
        <AdminRevenuePanel
          orders={orders}
          productMap={productMap}
          onExportToast={(msg) => showToast(msg, 'success')}
        />
      ) : activeSection === 'products' ? (
        <AdminProductsPanel />
      ) : activeSection === 'vouchers' ? (
        <AdminVouchersPanel />
      ) : activeSection === 'site' ? (
        <AdminSiteControlPanel productMap={productMap} />
      ) : (
        <>
          {/* Filter & Search Toolbar */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {ADMIN_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? orders.length
                : orders.filter((o) => o.status === tab.id).length;
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                    : 'border border-white/[0.08] bg-[#151318] text-zinc-400 hover:border-[#F9A8D4]/40 hover:text-zinc-100'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-white/[0.1] bg-[#151318] px-3 py-1.5 sm:w-64 sm:flex-initial">
            <Search size={14} className="shrink-0 text-zinc-500" />
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="ค้นหาเลข SHX- หรือชื่อลูกค้า..."
              className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>

          {orders.length > 0 &&
            (confirmClearOrders ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    clearOrders();
                    setConfirmClearOrders(false);
                  }}
                  className="cursor-pointer rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
                >
                  ยืนยันล้างทั้งหมด
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOrders(false)}
                  className="cursor-pointer rounded-xl border border-white/[0.12] px-2.5 py-1.5 text-xs text-zinc-400 hover:text-white"
                >
                  ยกเลิก
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearOrders(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/[0.1] bg-[#151318] px-3 py-1.5 text-xs text-zinc-400 transition hover:border-rose-400/40 hover:text-rose-300"
              >
                <Trash2 size={13} />
                ล้างทั้งหมด
              </button>
            ))}
        </div>
      </div>

      {/* Orders Management Queue */}
      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
          <Package size={30} className="text-zinc-500" />
          <h2 className="mt-3 text-sm font-semibold text-white">
            {orders.length === 0
              ? 'ยังไม่มีคำสั่งซื้อเข้ามา'
              : 'ไม่พบคำสั่งซื้อในเงื่อนไขนี้'}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-zinc-400">
            ลองเปิดแท็บลูกค้าแล้วสั่งซื้อสินค้า คำสั่งซื้อใหม่จะเด้งขึ้นมาที่หน้านี้โดยอัตโนมัติ
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const stage = STAGE_MAP[order.status];
            const totalUnits = order.items.reduce(
              (sum, item) => sum + item.quantity,
              0
            );

            return (
              <article
                key={order.orderCode}
                className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#151318]"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-semibold text-[#F9A8D4]">
                      {order.orderCode}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {formatDateTime(order.createdAt)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${stage.badgeClass}`}
                    >
                      <StageIcon status={order.status} />
                      {stage.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openOrderEditor(order)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0D0C0F] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
                    >
                      <Pencil size={12} />
                      แก้ไขบิล
                    </button>
                    <button
                      type="button"
                      onClick={() => removeOrder(order.orderCode)}
                      aria-label={`ลบคำสั่งซื้อ ${order.orderCode}`}
                      className="cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/[0.05] hover:text-rose-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Items */}
                <div className="divide-y divide-white/[0.05] px-5 py-2">
                  {order.items.map((item) => {
                    const product = productMap.get(item.id);
                    const qIdx = uniqueProductIds.indexOf(item.id);
                    const isLoading =
                      qIdx >= 0 && (productQueries[qIdx]?.isLoading ?? false);
                    return (
                      <div
                        key={`adm-${order.orderCode}-${item.id}`}
                        className="flex items-center gap-3 py-2.5"
                      >
                        {isLoading ? (
                          <div className="skeleton h-12 w-12 shrink-0 rounded-xl bg-[#1F1C24]" />
                        ) : (
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#FAF6F8] p-1">
                            <ProductImage
                              src={product?.thumbnail ?? ''}
                              alt={product?.title ?? `สินค้า #${item.id}`}
                              className="h-full w-full object-contain"
                            />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-zinc-100">
                            {product?.title ?? `สินค้า #${item.id}`}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {formatThb(item.unitPriceThb)} × {item.quantity} ชิ้น
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-zinc-200">
                          {formatThb(item.unitPriceThb * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Customer Info + Admin Status Controls */}
                <div className="flex flex-col justify-between gap-4 border-t border-white/[0.06] bg-[#0D0C0F]/70 px-5 py-4 lg:flex-row lg:items-center">
                  <div className="space-y-0.5 text-xs text-zinc-400">
                    <p>
                      ลูกค้า:{' '}
                      <strong className="font-medium text-zinc-100">
                        {order.customerName}
                      </strong>
                      {order.phone ? ` • ${order.phone}` : ''}
                    </p>
                    {order.address && (
                      <p className="line-clamp-1 text-zinc-500">
                        ที่อยู่: {order.address}
                      </p>
                    )}
                    <p className="text-[11px] text-zinc-500">
                      {totalUnits} ชิ้น • ยอดสุทธิ{' '}
                      <strong className="text-[#F9A8D4]">
                        {formatThb(order.totalThb)}
                      </strong>
                      {order.slipFileName ? ` • สลิป: ${order.slipFileName}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Direct Stage Switcher Pills */}
                    <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-[#151318] p-1">
                      {ORDER_STAGES.map((st) => {
                        const isCur = order.status === st.status;
                        return (
                          <button
                            key={st.status}
                            type="button"
                            onClick={() =>
                              updateOrderStatus(order.orderCode, st.status)
                            }
                            className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                              isCur
                                ? 'bg-[#F9A8D4] font-semibold text-[#0D0C0F]'
                                : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
                            }`}
                          >
                            {st.status === 'paid'
                              ? 'ชำระแล้ว'
                              : st.status === 'packing'
                                ? 'แพ็กสินค้า'
                                : st.status === 'shipping'
                                  ? 'จัดส่ง'
                                  : 'สำเร็จ'}
                          </button>
                        );
                      })}
                    </div>

                    {/* Primary Next-Step CTA */}
                    {stage.nextStatus && stage.nextActionLabel && (
                      <button
                        type="button"
                        onClick={() =>
                          updateOrderStatus(
                            order.orderCode,
                            stage.nextStatus as OrderStatus
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-3.5 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                      >
                        <StageIcon status={stage.nextStatus} />
                        {stage.nextActionLabel}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Full Order Edit Modal */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setEditingOrder(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/[0.12] bg-[#151318] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h2 className="text-base font-semibold text-white">
                  แก้ไขรายละเอียดคำสั่งซื้อ{' '}
                  <span className="font-mono text-[#F9A8D4]">
                    {editingOrder.orderCode}
                  </span>
                </h2>
                <p className="text-[11px] text-zinc-400">
                  ปรับชื่อ/ที่อยู่ ยอดส่วนลด ค่าส่ง ยอดสุทธิ หรือสถานะพัสดุได้ทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSaveOrderEdit}
              className="mt-4 space-y-3.5 text-xs"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-zinc-400">ชื่อผู้รับ</span>
                  <input
                    type="text"
                    required
                    value={editingOrder.customerName}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        customerName: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">เบอร์โทร</span>
                  <input
                    type="text"
                    value={editingOrder.phone}
                    onChange={(e) =>
                      setEditingOrder({ ...editingOrder, phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-zinc-400">ที่อยู่จัดส่ง</span>
                <textarea
                  rows={2}
                  value={editingOrder.address}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, address: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-zinc-400">สถานะคำสั่งซื้อ</span>
                  <select
                    value={editingOrder.status}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        status: e.target.value as OrderStatus,
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  >
                    <option value="paid">รอแพ็กสินค้า (ชำระแล้ว)</option>
                    <option value="packing">กำลังแพ็กสินค้า</option>
                    <option value="shipping">กำลังจัดส่ง</option>
                    <option value="delivered">จัดส่งสำเร็จ</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">โค้ดส่วนลดที่ใช้</span>
                  <input
                    type="text"
                    value={editingOrder.voucherCode}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        voucherCode: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="เว้นว่าง = ไม่ใช้โค้ด"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 font-mono uppercase text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-400">ส่วนลด (฿)</span>
                  <input
                    type="number"
                    min={0}
                    value={editingOrder.voucherDiscountThb}
                    onChange={(e) => {
                      const disc = Math.max(0, Number(e.target.value) || 0);
                      const ship = Math.max(
                        0,
                        Number(editingOrder.shippingFeeThb) || 0
                      );
                      setEditingOrder({
                        ...editingOrder,
                        voucherDiscountThb: e.target.value,
                        totalThb: String(
                          Math.max(0, editingOrder.itemsGrossThb - disc + ship)
                        ),
                      });
                    }}
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">ค่าส่ง (฿)</span>
                  <input
                    type="number"
                    min={0}
                    value={editingOrder.shippingFeeThb}
                    onChange={(e) => {
                      const ship = Math.max(0, Number(e.target.value) || 0);
                      const disc = Math.max(
                        0,
                        Number(editingOrder.voucherDiscountThb) || 0
                      );
                      setEditingOrder({
                        ...editingOrder,
                        shippingFeeThb: e.target.value,
                        totalThb: String(
                          Math.max(0, editingOrder.itemsGrossThb - disc + ship)
                        ),
                      });
                    }}
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">ยอดสุทธิ (฿)</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingOrder.totalThb}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        totalThb: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-[#F9A8D4]/40 bg-[#0D0C0F] px-3 py-2 font-semibold text-[#F9A8D4] focus:border-[#F9A8D4] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-zinc-400">ชื่อไฟล์สลิปการโอน</span>
                <input
                  type="text"
                  value={editingOrder.slipFileName}
                  onChange={(e) =>
                    setEditingOrder({
                      ...editingOrder,
                      slipFileName: e.target.value,
                    })
                  }
                  placeholder="เช่น kplus-slip-001.jpg"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="cursor-pointer rounded-xl border border-white/[0.12] px-4 py-2 text-xs text-zinc-300 hover:text-white"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
                >
                  บันทึกการแก้ไขบิล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
