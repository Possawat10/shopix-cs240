import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ShoppingCart,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useEffectiveVouchers } from '../hooks/useProductsQuery';
import { useShopStore } from '../store/useShopStore';
import type { VoucherCategory } from '../types/store';
import { formatThb } from '../utils/pricing';
import {
  formatCurrentClockTh,
  getVoucherTimeStatus,
} from '../utils/vouchers';

type VoucherFilter = 'all' | 'active-now' | 'claimed' | VoucherCategory;

const FILTER_TABS: readonly { id: VoucherFilter; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'active-now', label: 'ใช้ได้ตอนนี้' },
  { id: 'all-store', label: 'ใช้ได้ทั้งร้าน' },
  { id: 'flash', label: 'Flash & รอบดึก' },
  { id: 'vip', label: 'ลดหนัก VIP' },
  { id: 'new-user', label: 'ลูกค้าใหม่' },
  { id: 'claimed', label: 'เก็บไว้แล้ว' },
];

export function VouchersPage() {
  const navigate = useNavigate();
  const claimedVoucherCodes = useShopStore((state) => state.claimedVoucherCodes);
  const selectedVoucherCode = useShopStore((state) => state.selectedVoucherCode);
  const claimVoucher = useShopStore((state) => state.claimVoucher);
  const claimAllVouchers = useShopStore((state) => state.claimAllVouchers);
  const setSelectedVoucherCode = useShopStore(
    (state) => state.setSelectedVoucherCode
  );
  const setActiveCollectionTab = useShopStore(
    (state) => state.setActiveCollectionTab
  );
  const showToast = useShopStore((state) => state.showToast);
  const vouchers = useEffectiveVouchers();

  const [activeFilter, setActiveFilter] = useState<VoucherFilter>('all');
  const [codeInput, setCodeInput] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  // Live clock update every 30s to refresh active/upcoming voucher windows
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const claimedActiveCount = useMemo(
    () => vouchers.filter((v) => claimedVoucherCodes.includes(v.code)).length,
    [vouchers, claimedVoucherCodes]
  );

  const allClaimed =
    vouchers.length > 0 && claimedActiveCount === vouchers.length;

  const activeNowCount = useMemo(
    () => vouchers.filter((v) => getVoucherTimeStatus(v, now).isActiveNow).length,
    [vouchers, now]
  );

  const filteredVouchers = useMemo(() => {
    if (activeFilter === 'all') return vouchers;
    if (activeFilter === 'active-now') {
      return vouchers.filter((v) => getVoucherTimeStatus(v, now).isActiveNow);
    }
    if (activeFilter === 'claimed') {
      return vouchers.filter((v) => claimedVoucherCodes.includes(v.code));
    }
    return vouchers.filter((v) => v.category === activeFilter);
  }, [activeFilter, vouchers, claimedVoucherCodes, now]);

  const handleManualClaim = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) return;
    claimVoucher(cleaned);
    setCodeInput('');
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

  const handleUseInCart = (code: string) => {
    const voucher = vouchers.find((v) => v.code === code);
    if (!voucher) return;
    const timeStatus = getVoucherTimeStatus(voucher, now);
    if (!timeStatus.isActiveNow) {
      showToast(
        `โค้ด ${code} ใช้ได้เฉพาะช่วงเวลา ${timeStatus.windowLabel}`,
        'warning'
      );
      return;
    }
    setSelectedVoucherCode(code);
    setActiveCollectionTab('cart');
    showToast(`เลือกใช้โค้ด ${code} ในหน้ารถเข็นแล้ว`, 'success');
    navigate('/collection');
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-[#F9A8D4]"
        >
          <ArrowLeft size={14} />
          กลับหน้าหลัก
        </Link>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#151318] px-3 py-1 text-xs text-zinc-300 tabular-nums">
          <Clock size={13} className="text-[#F9A8D4]" />
          <span>เวลาปัจจุบัน {formatCurrentClockTh(now)}</span>
          <span className="text-zinc-600">•</span>
          <span className="text-[#F9A8D4]">
            ใช้ได้ตอนนี้ {activeNowCount}/{vouchers.length}
          </span>
        </div>
      </div>

      {/* Hero Header */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9A8D4]/15 px-3 py-1 text-xs font-medium text-[#F9A8D4]">
              <Ticket size={13} />
              ศูนย์รวมโค้ดส่วนลด Shopix
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              เก็บโค้ดส่วนลดได้สูงสุด{' '}
              <span className="text-[#F9A8D4]">฿2,000</span>
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              แต่ละโค้ดมีช่วงเวลาเปิดใช้งานจริงตามเวลาปัจจุบัน สามารถกดเก็บล่วงหน้าไว้ในเครื่อง
              (Zustand + LocalStorage) แล้วใช้ลดราคาได้ทันทีเมื่อถึงรอบเวลา
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:min-w-[340px]">
            <form onSubmit={handleManualClaim} className="flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(event) => setCodeInput(event.target.value)}
                placeholder="กรอกรหัสโค้ด เช่น PINK15, VIP20"
                aria-label="กรอกรหัสโค้ดส่วนลด"
                className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 py-2 text-xs text-zinc-100 uppercase placeholder:normal-case placeholder:text-zinc-500 focus:border-[#F9A8D4]/60 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 cursor-pointer rounded-xl bg-[#F9A8D4]/15 px-4 py-2 text-xs font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
              >
                รับโค้ด
              </button>
            </form>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-[#0D0C0F] px-4 py-2.5">
              <div className="text-xs text-zinc-400">
                เก็บแล้ว{' '}
                <strong className="text-[#F9A8D4] tabular-nums">
                  {claimedActiveCount} / {vouchers.length}
                </strong>{' '}
                โค้ด
              </div>
              {allClaimed ? (
                <Link
                  to="/collection"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-3.5 py-1.5 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                >
                  <ShoppingCart size={13} />
                  ไปใช้ในรถเข็น
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={claimAllVouchers}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-3.5 py-1.5 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                >
                  <Sparkles size={13} />
                  เก็บโค้ดทั้งหมด
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {FILTER_TABS.map((tab) => {
          const count =
            tab.id === 'all'
              ? vouchers.length
              : tab.id === 'active-now'
                ? activeNowCount
                : tab.id === 'claimed'
                  ? claimedActiveCount
                  : vouchers.filter((v) => v.category === tab.id).length;
          const isActive = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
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

      {/* Voucher Tickets Grid */}
      {filteredVouchers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-14 text-center">
          <Ticket size={28} className="text-zinc-500" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            ยังไม่มีโค้ดส่วนลดในหมวดนี้
          </p>
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className="mt-3 cursor-pointer text-xs font-medium text-[#F9A8D4] hover:underline"
          >
            ดูโค้ดทั้งหมด ({vouchers.length})
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredVouchers.map((voucher) => {
            const isClaimed = claimedVoucherCodes.includes(voucher.code);
            const isActiveSelected = selectedVoucherCode === voucher.code;
            const timeStatus = getVoucherTimeStatus(voucher, now);
            const badgeValue =
              voucher.discountType === 'percent'
                ? `${voucher.discountValue}%`
                : formatThb(voucher.discountValue);

            return (
              <article
                key={voucher.code}
                className={`flex items-stretch overflow-hidden rounded-2xl border transition ${
                  !timeStatus.isActiveNow
                    ? 'border-white/[0.06] bg-[#131116]'
                    : isClaimed
                      ? 'border-[#F9A8D4]/45 bg-[#1B161F]'
                      : 'border-white/[0.08] bg-[#151318] hover:border-[#F9A8D4]/35'
                }`}
              >
                {/* Left Ticket Stub */}
                <div
                  className={`flex w-24 shrink-0 flex-col items-center justify-center border-r border-dashed border-white/[0.12] px-2 py-4 text-center ${
                    timeStatus.isActiveNow
                      ? 'bg-[#F9A8D4]/10'
                      : 'bg-white/[0.03]'
                  }`}
                >
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      timeStatus.isActiveNow
                        ? 'bg-[#0D0C0F]/70 text-[#F9A8D4]'
                        : 'bg-white/[0.06] text-zinc-400'
                    }`}
                  >
                    {voucher.badge}
                  </span>
                  <span
                    className={`mt-2 text-xl font-bold ${
                      timeStatus.isActiveNow ? 'text-[#F9A8D4]' : 'text-zinc-300'
                    }`}
                  >
                    {badgeValue}
                  </span>
                  <span className="mt-0.5 text-[10px] text-zinc-400">
                    {voucher.minSpend === 0
                      ? 'ไม่มีขั้นต่ำ'
                      : `ขั้นต่ำ ${formatThb(voucher.minSpend)}`}
                  </span>
                </div>

                {/* Right Ticket Details */}
                <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        {voucher.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(voucher.code)}
                        title={`คัดลอกโค้ด ${voucher.code}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] text-zinc-400 transition hover:bg-white/[0.05] hover:text-[#F9A8D4]"
                      >
                        {copiedCode === voucher.code ? (
                          <>
                            <Check size={12} className="text-emerald-400" />
                            <span className="text-emerald-400">คัดลอกแล้ว</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            คัดลอก
                          </>
                        )}
                      </button>
                    </div>

                    <h2 className="mt-1.5 text-sm font-semibold text-zinc-100">
                      {voucher.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {voucher.description}
                    </p>

                    {/* Active Time Window Pill */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                          timeStatus.isActiveNow
                            ? 'bg-emerald-400/12 text-emerald-300'
                            : 'bg-amber-400/12 text-amber-300'
                        }`}
                      >
                        <Clock size={11} />
                        ช่วงเวลา: {timeStatus.windowLabel}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                    <span
                      className={`text-[11px] ${
                        timeStatus.isActiveNow
                          ? isClaimed
                            ? 'font-medium text-emerald-400'
                            : 'text-zinc-400'
                          : 'text-amber-300/90'
                      }`}
                    >
                      {isClaimed && timeStatus.isActiveNow
                        ? isActiveSelected
                          ? 'เลือกใช้อยู่'
                          : timeStatus.statusDetail
                        : timeStatus.statusDetail}
                    </span>

                    {isClaimed ? (
                      timeStatus.isActiveNow ? (
                        <button
                          type="button"
                          onClick={() => handleUseInCart(voucher.code)}
                          className="shrink-0 cursor-pointer rounded-xl border border-[#F9A8D4]/45 bg-[#F9A8D4]/12 px-3 py-1.5 text-xs font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
                        >
                          ใช้ในรถเข็น
                        </button>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300">
                          <Check size={12} />
                          รอเวลาใช้
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => claimVoucher(voucher.code)}
                        className={`shrink-0 cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                          timeStatus.isActiveNow
                            ? 'bg-[#F9A8D4] text-[#0D0C0F] hover:bg-[#FBCFE8]'
                            : 'border border-white/[0.14] bg-white/[0.06] text-zinc-200 hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]'
                        }`}
                      >
                        {timeStatus.isActiveNow ? 'เก็บโค้ด' : 'เก็บล่วงหน้า'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
