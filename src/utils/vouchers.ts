import type { VoucherDefinition } from '../types/store';

export interface VoucherTimeStatus {
  status: 'active' | 'upcoming' | 'expired';
  isActiveNow: boolean;
  windowLabel: string;
  statusDetail: string;
  expiryLabel: string;
}

function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(1, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} นาที`;
  if (mins === 0) return `${hours} ชม.`;
  return `${hours} ชม. ${mins} น.`;
}

function formatExpiryThai(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(date);
}

export function formatCurrentClockTh(now: Date = new Date()): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} น.`;
}

export function getVoucherTimeStatus(
  voucher: VoucherDefinition,
  now: Date = new Date()
): VoucherTimeStatus {
  const { startHour, endHour, label, expiresAt } = voucher.timeWindow;
  const expiryLabel = formatExpiryThai(expiresAt);
  const expiresMs = new Date(expiresAt).getTime();

  if (!Number.isNaN(expiresMs) && now.getTime() > expiresMs) {
    return {
      status: 'expired',
      isActiveNow: false,
      windowLabel: label,
      statusDetail: `หมดอายุแล้ว (${expiryLabel})`,
      expiryLabel,
    };
  }

  // All-day voucher (no restricted hour range)
  if (startHour === undefined || endHour === undefined) {
    return {
      status: 'active',
      isActiveNow: true,
      windowLabel: label,
      statusDetail: expiryLabel
        ? `ใช้ได้ตลอดวัน • ถึง ${expiryLabel}`
        : 'ใช้ได้ตลอดทั้งวัน',
      expiryLabel,
    };
  }

  const currentMin = now.getHours() * 60 + now.getMinutes();
  const startMin = startHour * 60;
  const endMin = endHour * 60;

  let isActive = false;
  let remainingMin = 0;
  let untilStartMin = 0;

  if (startMin < endMin) {
    // Standard same-day window e.g. 06:00 – 18:00
    isActive = currentMin >= startMin && currentMin < endMin;
    if (isActive) {
      remainingMin = endMin - currentMin;
    } else {
      untilStartMin = (startMin - currentMin + 1440) % 1440;
    }
  } else {
    // Overnight window e.g. 20:00 – 02:00
    isActive = currentMin >= startMin || currentMin < endMin;
    if (isActive) {
      remainingMin =
        currentMin >= startMin
          ? 1440 - currentMin + endMin
          : endMin - currentMin;
    } else {
      untilStartMin = startMin - currentMin;
    }
  }

  if (isActive) {
    return {
      status: 'active',
      isActiveNow: true,
      windowLabel: label,
      statusDetail: `ใช้ได้ตอนนี้ • เหลือ ${formatDurationMinutes(remainingMin)}`,
      expiryLabel,
    };
  }

  return {
    status: 'upcoming',
    isActiveNow: false,
    windowLabel: label,
    statusDetail: `เปิดใช้ในอีก ${formatDurationMinutes(untilStartMin)}`,
    expiryLabel,
  };
}

export function isVoucherActiveAt(
  voucher: VoucherDefinition,
  now: Date = new Date()
): boolean {
  return getVoucherTimeStatus(voucher, now).isActiveNow;
}
