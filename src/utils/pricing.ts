import type { Product } from '../types/product';
import type { VoucherDefinition } from '../types/store';
import { isVoucherActiveAt } from './vouchers';

/** อัตราแลกเปลี่ยนคงที่สำหรับแปลงราคาจาก DummyJSON API (USD) เป็นเงินบาท (THB) */
export const USD_TO_THB_RATE = 35;

/** ยอดสั่งซื้อขั้นต่ำสำหรับส่งฟรี (บาท) */
export const FREE_SHIPPING_MIN_THB = 1500;

/** ค่าจัดส่งมาตรฐานเมื่อยอดไม่ถึงขั้นต่ำ (บาท) */
export const STANDARD_SHIPPING_THB = 45;

export function toThb(usdAmount: number): number {
  return Math.round(usdAmount * USD_TO_THB_RATE);
}

export function getDiscountedPrice(price: number, discountPercentage: number): number {
  const clampedDiscount = Math.max(0, Math.min(95, discountPercentage));
  const finalPrice = price * (1 - clampedDiscount / 100);
  return Math.round(finalPrice * 100) / 100;
}

export function getDiscountedPriceThb(
  usdPrice: number,
  discountPercentage: number
): number {
  const clampedDiscount = Math.max(0, Math.min(95, discountPercentage));
  return Math.round(usdPrice * (1 - clampedDiscount / 100) * USD_TO_THB_RATE);
}

export function formatThb(thbAmount: number): string {
  const rounded = Math.round(thbAmount);
  return `฿${new Intl.NumberFormat('th-TH', {
    maximumFractionDigits: 0,
  }).format(rounded)}`;
}

/** แปลงราคา USD จาก API เป็นสกุลเงินบาทพร้อมสัญลักษณ์ ฿ */
export function formatCurrency(usdAmount: number): string {
  return formatThb(toThb(usdAmount));
}

export function formatCategoryLabel(slug: string): string {
  return slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatThaiDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

export function computeVoucherDiscount(
  subtotalThb: number,
  voucher: VoucherDefinition | undefined,
  now: Date = new Date()
): number {
  if (!voucher || subtotalThb < voucher.minSpend || !isVoucherActiveAt(voucher, now)) {
    return 0;
  }
  if (voucher.discountType === 'fixed') {
    return Math.min(subtotalThb, voucher.discountValue);
  }
  const percentAmount = (subtotalThb * voucher.discountValue) / 100;
  const capped = voucher.maxDiscount
    ? Math.min(percentAmount, voucher.maxDiscount)
    : percentAmount;
  return Math.round(capped);
}

export function estimateSoldCount(product: Product): number {
  return Math.max(12, Math.round(product.rating * 140 + (product.id * 37) % 450));
}
