import { useState, type FormEvent } from 'react';
import {
  Clock,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { useEffectiveVouchers } from '../../hooks/useProductsQuery';
import { useShopStore } from '../../store/useShopStore';
import type { VoucherCategory, VoucherDefinition } from '../../types/store';
import { isBuiltInVoucherCode } from '../../utils/adminCms';
import { formatThb } from '../../utils/pricing';
import { getVoucherTimeStatus } from '../../utils/vouchers';

interface VoucherFormState {
  isEditingExisting: boolean;
  code: string;
  title: string;
  description: string;
  discountType: 'fixed' | 'percent';
  discountValue: string;
  maxDiscount: string;
  minSpend: string;
  category: VoucherCategory;
  badge: string;
  allDay: boolean;
  startHour: string;
  endHour: string;
  windowLabel: string;
  expiresAt: string;
}

const EMPTY_VOUCHER_FORM: VoucherFormState = {
  isEditingExisting: false,
  code: '',
  title: '',
  description: 'โค้ดส่วนลดพิเศษจากแอดมิน Shopix',
  discountType: 'fixed',
  discountValue: '250',
  maxDiscount: '',
  minSpend: '1000',
  category: 'all-store',
  badge: 'โค้ดแอดมิน',
  allDay: true,
  startHour: '10',
  endHour: '22',
  windowLabel: 'ใช้ได้ตลอด 24 ชม.',
  expiresAt: '2027-12-31T23:59:59+07:00',
};

const CATEGORY_LABELS: Record<VoucherCategory, string> = {
  'all-store': 'ใช้ได้ทั้งร้าน',
  flash: 'Flash & รอบดึก',
  vip: 'ลดหนัก VIP',
  'new-user': 'ลูกค้าใหม่',
};

export function AdminVouchersPanel() {
  const vouchers = useEffectiveVouchers({ includeDisabled: true });
  const voucherOverrides = useShopStore((state) => state.voucherOverrides);
  const disabledVoucherCodes = useShopStore(
    (state) => state.disabledVoucherCodes
  );
  const upsertVoucher = useShopStore((state) => state.upsertVoucher);
  const toggleVoucherDisabled = useShopStore(
    (state) => state.toggleVoucherDisabled
  );
  const removeCustomVoucher = useShopStore(
    (state) => state.removeCustomVoucher
  );
  const resetVouchers = useShopStore((state) => state.resetVouchers);

  const [form, setForm] = useState<VoucherFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateModal = () => {
    setFormError(null);
    setForm({ ...EMPTY_VOUCHER_FORM });
  };

  const openEditModal = (voucher: VoucherDefinition) => {
    setFormError(null);
    const allDay =
      voucher.timeWindow.startHour === undefined ||
      voucher.timeWindow.endHour === undefined;
    setForm({
      isEditingExisting: true,
      code: voucher.code,
      title: voucher.title,
      description: voucher.description,
      discountType: voucher.discountType,
      discountValue: String(voucher.discountValue),
      maxDiscount:
        voucher.maxDiscount !== undefined ? String(voucher.maxDiscount) : '',
      minSpend: String(voucher.minSpend),
      category: voucher.category,
      badge: voucher.badge,
      allDay,
      startHour: String(voucher.timeWindow.startHour ?? 10),
      endHour: String(voucher.timeWindow.endHour ?? 22),
      windowLabel: voucher.timeWindow.label,
      expiresAt: voucher.timeWindow.expiresAt,
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;

    const cleanCode = form.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode || cleanCode.length < 3) {
      setFormError('กรุณากรอกรหัสโค้ดอย่างน้อย 3 ตัวอักษร (เช่น SUPER250)');
      return;
    }
    const discountVal = Number(form.discountValue);
    const minSpendVal = Number(form.minSpend);
    const maxDiscVal = form.maxDiscount.trim()
      ? Number(form.maxDiscount)
      : undefined;

    if (!Number.isFinite(discountVal) || discountVal <= 0) {
      setFormError('มูลค่าส่วนลดต้องมากกว่า 0');
      return;
    }
    if (form.discountType === 'percent' && discountVal > 95) {
      setFormError('ส่วนลดแบบ % ต้องไม่เกิน 95%');
      return;
    }
    if (!Number.isFinite(minSpendVal) || minSpendVal < 0) {
      setFormError('ยอดสั่งซื้อขั้นต่ำต้องเป็น 0 หรือมากกว่า');
      return;
    }

    const startH = form.allDay ? undefined : Number(form.startHour);
    const endH = form.allDay ? undefined : Number(form.endHour);

    if (
      !form.allDay &&
      (startH === undefined ||
        endH === undefined ||
        !Number.isInteger(startH) ||
        !Number.isInteger(endH) ||
        startH < 0 ||
        startH > 23 ||
        endH < 0 ||
        endH > 24)
    ) {
      setFormError('ช่วงเวลาต้องเป็นชั่วโมง 0–23 (เริ่มต้น) และ 0–24 (สิ้นสุด)');
      return;
    }

    const computedLabel = form.allDay
      ? 'ใช้ได้ตลอด 24 ชม.'
      : form.windowLabel.trim() ||
        `${String(startH).padStart(2, '0')}:00 – ${String(endH).padStart(2, '0')}:00 น.`;

    const payload: VoucherDefinition = {
      code: cleanCode,
      title:
        form.title.trim() ||
        (form.discountType === 'percent'
          ? `ลด ${discountVal}%`
          : `ลดทันที ${formatThb(discountVal)}`),
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue: Math.round(discountVal),
      maxDiscount:
        form.discountType === 'percent' &&
        maxDiscVal !== undefined &&
        Number.isFinite(maxDiscVal) &&
        maxDiscVal > 0
          ? Math.round(maxDiscVal)
          : undefined,
      minSpend: Math.round(minSpendVal),
      category: form.category,
      badge: form.badge.trim() || 'โค้ดร้านค้า',
      timeWindow: {
        startHour: startH,
        endHour: endH,
        label: computedLabel,
        expiresAt: form.expiresAt.trim() || '2027-12-31T23:59:59+07:00',
      },
    };

    upsertVoucher(payload);
    setForm(null);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#151318] p-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Ticket size={16} className="text-[#F9A8D4]" />
            จัดการโค้ดส่วนลดทั้งหมด ({vouchers.length} โค้ด)
          </h2>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            สร้างโค้ดใหม่ แก้ไขส่วนลด/ขั้นต่ำ/ช่วงเวลา หรือเปิด-ปิดใช้งานได้ทันที (อัปเดตสดหน้ารถเข็นและหน้ารวมโค้ด)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetVouchers}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0D0C0F] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-amber-400/50 hover:text-amber-300"
          >
            <RotateCcw size={13} />
            รีเซ็ตค่าเริ่มต้น
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-3.5 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
          >
            <Plus size={14} />
            สร้างโค้ดใหม่
          </button>
        </div>
      </div>

      {/* Vouchers Grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {vouchers.map((voucher) => {
          const isDisabled = disabledVoucherCodes.includes(voucher.code);
          const isBuiltIn = isBuiltInVoucherCode(voucher.code);
          const isEdited = Boolean(voucherOverrides[voucher.code]);
          const timeStatus = getVoucherTimeStatus(voucher);
          const valueLabel =
            voucher.discountType === 'percent'
              ? `ลด ${voucher.discountValue}%${voucher.maxDiscount ? ` (สูงสุด ${formatThb(voucher.maxDiscount)})` : ''}`
              : `ลดทันที ${formatThb(voucher.discountValue)}`;

          return (
            <article
              key={voucher.code}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                isDisabled
                  ? 'border-rose-400/20 bg-[#151318]/50 opacity-70'
                  : 'border-white/[0.08] bg-[#151318]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg border border-[#F9A8D4]/35 bg-[#F9A8D4]/15 px-2.5 py-1 font-mono text-xs font-bold text-[#F9A8D4]">
                      {voucher.code}
                    </span>
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-zinc-300">
                      {CATEGORY_LABELS[voucher.category]}
                    </span>
                    {!isBuiltIn && (
                      <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                        โค้ดสร้างเอง
                      </span>
                    )}
                    {isBuiltIn && isEdited && (
                      <span className="rounded-full bg-sky-400/15 px-2 py-0.5 text-[10px] font-medium text-sky-300">
                        แก้ไขแล้ว
                      </span>
                    )}
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                      isDisabled
                        ? 'bg-rose-400/15 text-rose-300'
                        : timeStatus.isActiveNow
                          ? 'bg-emerald-400/15 text-emerald-300'
                          : 'bg-amber-400/15 text-amber-300'
                    }`}
                  >
                    {isDisabled
                      ? 'ปิดใช้งาน'
                      : timeStatus.isActiveNow
                        ? 'เปิดใช้ตอนนี้'
                        : 'นอกรอบเวลา'}
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {voucher.title}{' '}
                    <span className="font-normal text-[#F9A8D4]">
                      • {valueLabel}
                    </span>
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {voucher.description || 'ไม่มีคำอธิบายเพิ่มเติม'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                  <span>
                    ขั้นต่ำ{' '}
                    <strong className="text-zinc-300">
                      {voucher.minSpend === 0
                        ? 'ไม่มีขั้นต่ำ'
                        : formatThb(voucher.minSpend)}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={11} className="text-[#F9A8D4]" />
                    {voucher.timeWindow.label}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-white/[0.06] pt-3">
                <button
                  type="button"
                  onClick={() => openEditModal(voucher)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#F9A8D4]/15 px-3 py-1.5 text-xs font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
                >
                  <Pencil size={12} />
                  แก้ไข
                </button>

                <button
                  type="button"
                  onClick={() => toggleVoucherDisabled(voucher.code)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    isDisabled
                      ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400 hover:text-[#0D0C0F]'
                      : 'border-white/[0.1] bg-[#0D0C0F] text-zinc-300 hover:border-rose-400/40 hover:text-rose-300'
                  }`}
                >
                  <Power size={12} />
                  {isDisabled ? 'เปิดใช้งาน' : 'ปิดชั่วคราว'}
                </button>

                {(!isBuiltIn || isEdited) && (
                  <button
                    type="button"
                    onClick={() => removeCustomVoucher(voucher.code)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-400/25 bg-rose-400/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500 hover:text-white"
                  >
                    {isBuiltIn ? <RotateCcw size={12} /> : <Trash2 size={12} />}
                    {isBuiltIn ? 'คืนค่าเดิม' : 'ลบ'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Create / Edit Voucher Modal */}
      {form && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setForm(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/[0.12] bg-[#151318] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="text-base font-semibold text-white">
                {form.isEditingExisting
                  ? `แก้ไขโค้ด ${form.code}`
                  : 'สร้างโค้ดส่วนลดใหม่'}
              </h2>
              <button
                type="button"
                onClick={() => setForm(null)}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-zinc-400">รหัสโค้ด *</span>
                  <input
                    type="text"
                    required
                    disabled={form.isEditingExisting}
                    value={form.code}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="เช่น FOX500"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 font-mono uppercase text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none disabled:opacity-60"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">หมวดหมู่โค้ด</span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as VoucherCategory,
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  >
                    <option value="all-store">ใช้ได้ทั้งร้าน</option>
                    <option value="flash">Flash & รอบดึก</option>
                    <option value="vip">ลดหนัก VIP</option>
                    <option value="new-user">ลูกค้าใหม่</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-zinc-400">ชื่อหัวข้อโค้ด</span>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="เช่น ลดพิเศษ ฿250 ทุกบิล"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-400">ประเภทส่วนลด</span>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discountType: e.target.value as 'fixed' | 'percent',
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  >
                    <option value="fixed">ลดเป็นบาท (฿)</option>
                    <option value="percent">ลดเป็นเปอร์เซ็นต์ (%)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">
                    {form.discountType === 'percent' ? 'ส่วนลด (%)' : 'ลด (฿)'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={form.discountType === 'percent' ? 95 : 100000}
                    required
                    value={form.discountValue}
                    onChange={(e) =>
                      setForm({ ...form, discountValue: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">ขั้นต่ำ (฿)</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.minSpend}
                    onChange={(e) =>
                      setForm({ ...form, minSpend: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              {form.discountType === 'percent' && (
                <label className="block space-y-1">
                  <span className="text-zinc-400">
                    ลดสูงสุดไม่เกิน (฿ — เว้นว่างได้)
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={form.maxDiscount}
                    onChange={(e) =>
                      setForm({ ...form, maxDiscount: e.target.value })
                    }
                    placeholder="เช่น 1000"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-zinc-400">คำอธิบายเงื่อนไข</span>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              {/* Time Window Controls */}
              <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#0D0C0F] p-3.5">
                <label className="flex cursor-pointer items-center gap-2 text-zinc-200">
                  <input
                    type="checkbox"
                    checked={form.allDay}
                    onChange={(e) =>
                      setForm({ ...form, allDay: e.target.checked })
                    }
                    className="checkbox checkbox-xs border-white/25 checked:border-[#F9A8D4] checked:bg-[#F9A8D4]"
                  />
                  <span>เปิดใช้ได้ตลอด 24 ชม. (ไม่จำกัดรอบเวลา)</span>
                </label>

                {!form.allDay && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <label className="block space-y-1">
                      <span className="text-zinc-400">เริ่ม (ชั่วโมง 0–23)</span>
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={form.startHour}
                        onChange={(e) =>
                          setForm({ ...form, startHour: e.target.value })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-[#151318] px-3 py-1.5 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-zinc-400">สิ้นสุด (ชั่วโมง 0–24)</span>
                      <input
                        type="number"
                        min={0}
                        max={24}
                        value={form.endHour}
                        onChange={(e) =>
                          setForm({ ...form, endHour: e.target.value })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-[#151318] px-3 py-1.5 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                      />
                    </label>
                  </div>
                )}
              </div>

              {formError && (
                <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-300">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setForm(null)}
                  className="cursor-pointer rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                >
                  บันทึกโค้ดส่วนลด
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
