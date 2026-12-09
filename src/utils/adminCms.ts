import { SHOPIX_VOUCHERS } from '../data/vouchers';
import type { Product, ProductsResponse } from '../types/product';
import type {
  ProductOverride,
  StoreSettings,
  VoucherCategory,
  VoucherDefinition,
} from '../types/store';
import { FREE_SHIPPING_MIN_THB, STANDARD_SHIPPING_THB } from './pricing';

export const CUSTOM_PRODUCT_ID_START = 10001;

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'Shopix',
  heroBadge: '',
  heroTitle: 'ดีลที่คัดมาแล้ว ในราคาที่ตรงไปตรงมา',
  heroSubtitle:
    'เปรียบเทียบราคา ค้นหาสินค้าที่ใช่ และเช็กโค้ดส่วนลดแบบเรียลไทม์จากแคตตาล็อกสินค้าครบทุกหมวดหมู่',
  announcementText: '',
  freeShippingMinThb: FREE_SHIPPING_MIN_THB,
  standardShippingThb: STANDARD_SHIPPING_THB,
};

const VALID_VOUCHER_CATEGORIES: readonly VoucherCategory[] = [
  'all-store',
  'flash',
  'vip',
  'new-user',
];

export function isBuiltInVoucherCode(code: string): boolean {
  const upper = code.trim().toUpperCase();
  return SHOPIX_VOUCHERS.some((v) => v.code === upper);
}

export function resolveEffectiveVouchers(
  voucherOverrides: Record<string, VoucherDefinition>,
  customVouchers: readonly VoucherDefinition[],
  disabledVoucherCodes: readonly string[],
  options?: { includeDisabled?: boolean }
): VoucherDefinition[] {
  const disabledSet = new Set(disabledVoucherCodes.map((c) => c.toUpperCase()));
  const includeDisabled = options?.includeDisabled ?? false;

  const mergedBuiltIns = SHOPIX_VOUCHERS.map((base) => {
    const override = voucherOverrides[base.code];
    return override ? { ...override, code: base.code } : base;
  });

  const builtInSet = new Set(SHOPIX_VOUCHERS.map((v) => v.code));
  const mergedCustom = customVouchers.filter(
    (v) => !builtInSet.has(v.code.toUpperCase())
  );

  const combined = [...mergedCustom, ...mergedBuiltIns];
  if (includeDisabled) return combined;
  return combined.filter((v) => !disabledSet.has(v.code.toUpperCase()));
}

export function applyProductOverride(
  product: Product,
  override?: ProductOverride
): Product {
  if (!override) return product;
  const nextThumb = override.thumbnail?.trim() || product.thumbnail;
  const nextImages =
    override.thumbnail?.trim() && override.thumbnail.trim() !== product.thumbnail
      ? [override.thumbnail.trim(), ...product.images.filter((img) => img !== override.thumbnail?.trim())]
      : product.images;

  return {
    ...product,
    title: override.title?.trim() || product.title,
    description: override.description ?? product.description,
    price:
      typeof override.price === 'number' && Number.isFinite(override.price) && override.price > 0
        ? override.price
        : product.price,
    discountPercentage:
      typeof override.discountPercentage === 'number' &&
      Number.isFinite(override.discountPercentage)
        ? Math.max(0, Math.min(95, override.discountPercentage))
        : product.discountPercentage,
    stock:
      typeof override.stock === 'number' && Number.isFinite(override.stock)
        ? Math.max(0, Math.floor(override.stock))
        : product.stock,
    category: override.category?.trim() || product.category,
    brand: override.brand !== undefined ? override.brand.trim() : product.brand,
    thumbnail: nextThumb,
    images: nextImages,
    availabilityStatus:
      typeof override.stock === 'number'
        ? override.stock <= 0
          ? 'Out of Stock'
          : override.stock <= 5
            ? 'Low Stock'
            : 'In Stock'
        : product.availabilityStatus,
  };
}

export function applyCatalogAdminRules(
  apiData: ProductsResponse,
  state: {
    productOverrides: Record<number, ProductOverride>;
    customProducts: readonly Product[];
    hiddenProductIds: readonly number[];
  },
  params: { category?: string; search?: string },
  options?: { includeHidden?: boolean }
): ProductsResponse {
  const hiddenSet = new Set(state.hiddenProductIds);
  const includeHidden = options?.includeHidden ?? false;
  const catFilter = params.category && params.category !== 'all' ? params.category : null;
  const searchNeedle = params.search?.trim().toLowerCase() || '';

  const matchesFilters = (p: Product): boolean => {
    if (!includeHidden && hiddenSet.has(p.id)) return false;
    if (catFilter && p.category !== catFilter) return false;
    if (searchNeedle) {
      const hay = `${p.title} ${p.brand ?? ''} ${p.category} ${p.description}`.toLowerCase();
      if (!hay.includes(searchNeedle)) return false;
    }
    return true;
  };

  const transformedApi = apiData.products
    .map((p) => applyProductOverride(p, state.productOverrides[p.id]))
    .filter(matchesFilters);

  const matchingCustom = state.customProducts
    .map((p) => applyProductOverride(p, state.productOverrides[p.id]))
    .filter(matchesFilters);

  const combined = [...matchingCustom, ...transformedApi];
  return {
    ...apiData,
    products: combined,
    total: combined.length,
    limit: combined.length,
  };
}

function sanitizeOverrideObj(raw: unknown): ProductOverride | null {
  if (raw === null || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const out: ProductOverride = {};
  if (typeof r.title === 'string' && r.title.trim()) out.title = r.title.trim();
  if (typeof r.description === 'string') out.description = r.description;
  if (typeof r.price === 'number' && Number.isFinite(r.price) && r.price > 0) {
    out.price = Math.round(r.price * 100) / 100;
  }
  if (
    typeof r.discountPercentage === 'number' &&
    Number.isFinite(r.discountPercentage)
  ) {
    out.discountPercentage = Math.max(0, Math.min(95, r.discountPercentage));
  }
  if (typeof r.stock === 'number' && Number.isFinite(r.stock)) {
    out.stock = Math.max(0, Math.floor(r.stock));
  }
  if (typeof r.category === 'string' && r.category.trim()) {
    out.category = r.category.trim();
  }
  if (typeof r.brand === 'string') out.brand = r.brand.trim();
  if (typeof r.thumbnail === 'string' && r.thumbnail.trim()) {
    out.thumbnail = r.thumbnail.trim();
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function sanitizeProductOverrides(
  raw: unknown
): Record<number, ProductOverride> {
  if (raw === null || typeof raw !== 'object') return {};
  const result: Record<number, ProductOverride> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(key);
    if (!Number.isInteger(id) || id <= 0) continue;
    const cleaned = sanitizeOverrideObj(value);
    if (cleaned) result[id] = cleaned;
  }
  return result;
}

export function sanitizeCustomProducts(raw: unknown): Product[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const result: Product[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    if (
      typeof r.id !== 'number' ||
      !Number.isInteger(r.id) ||
      r.id < CUSTOM_PRODUCT_ID_START ||
      seen.has(r.id) ||
      typeof r.title !== 'string' ||
      !r.title.trim() ||
      typeof r.price !== 'number' ||
      !Number.isFinite(r.price) ||
      r.price <= 0
    ) {
      continue;
    }
    seen.add(r.id);
    const thumb = typeof r.thumbnail === 'string' ? r.thumbnail.trim() : '';
    const images = Array.isArray(r.images)
      ? r.images.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : thumb
        ? [thumb]
        : [];
    const stock =
      typeof r.stock === 'number' && Number.isFinite(r.stock)
        ? Math.max(0, Math.floor(r.stock))
        : 20;
    const category =
      typeof r.category === 'string' && r.category.trim()
        ? r.category.trim()
        : 'smartphones';
    const nowIso = new Date().toISOString();
    result.push({
      id: r.id,
      title: r.title.trim(),
      description: typeof r.description === 'string' ? r.description : '',
      category,
      price: Math.round(r.price * 100) / 100,
      discountPercentage:
        typeof r.discountPercentage === 'number' && Number.isFinite(r.discountPercentage)
          ? Math.max(0, Math.min(95, r.discountPercentage))
          : 0,
      rating:
        typeof r.rating === 'number' && Number.isFinite(r.rating)
          ? Math.max(1, Math.min(5, r.rating))
          : 4.8,
      stock,
      tags: Array.isArray(r.tags)
        ? r.tags.filter((t): t is string => typeof t === 'string')
        : [category, 'shopix'],
      brand: typeof r.brand === 'string' ? r.brand.trim() : 'Shopix',
      sku:
        typeof r.sku === 'string' && r.sku.trim()
          ? r.sku.trim()
          : `SHX-SKU-${r.id}`,
      weight: typeof r.weight === 'number' && Number.isFinite(r.weight) ? r.weight : 1,
      dimensions: { width: 15, height: 10, depth: 5 },
      warrantyInformation:
        typeof r.warrantyInformation === 'string' && r.warrantyInformation.trim()
          ? r.warrantyInformation.trim()
          : 'รับประกันศูนย์ 1 ปี',
      shippingInformation:
        typeof r.shippingInformation === 'string' && r.shippingInformation.trim()
          ? r.shippingInformation.trim()
          : 'จัดส่งด่วนภายใน 1–2 วันทำการ',
      returnPolicy:
        typeof r.returnPolicy === 'string' && r.returnPolicy.trim()
          ? r.returnPolicy.trim()
          : 'คืนสินค้าได้ภายใน 7 วัน',
      minimumOrderQuantity: 1,
      meta: {
        createdAt: nowIso,
        updatedAt: nowIso,
        barcode: `8850000${r.id}`,
        qrCode: '',
      },
      thumbnail: thumb,
      images: images.length > 0 ? images : thumb ? [thumb] : [],
      availabilityStatus:
        stock <= 0 ? 'Out of Stock' : stock <= 5 ? 'Low Stock' : 'In Stock',
      reviews: [],
    });
    if (result.length >= 50) break;
  }
  return result;
}

export function sanitizeVoucherDefinition(raw: unknown): VoucherDefinition | null {
  if (raw === null || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.code !== 'string' || !r.code.trim()) return null;
  const code = r.code.trim().toUpperCase().replace(/\s+/g, '');
  if (!code) return null;

  const discountType = r.discountType === 'percent' ? 'percent' : 'fixed';
  const discountValue =
    typeof r.discountValue === 'number' && Number.isFinite(r.discountValue)
      ? Math.max(1, discountType === 'percent' ? Math.min(95, r.discountValue) : Math.round(r.discountValue))
      : 50;
  const minSpend =
    typeof r.minSpend === 'number' && Number.isFinite(r.minSpend)
      ? Math.max(0, Math.round(r.minSpend))
      : 0;
  const maxDiscount =
    typeof r.maxDiscount === 'number' && Number.isFinite(r.maxDiscount) && r.maxDiscount > 0
      ? Math.round(r.maxDiscount)
      : undefined;
  const category: VoucherCategory =
    typeof r.category === 'string' &&
    (VALID_VOUCHER_CATEGORIES as readonly string[]).includes(r.category)
      ? (r.category as VoucherCategory)
      : 'all-store';

  const twRaw =
    r.timeWindow !== null && typeof r.timeWindow === 'object'
      ? (r.timeWindow as Record<string, unknown>)
      : {};
  const startHour =
    typeof twRaw.startHour === 'number' && Number.isInteger(twRaw.startHour) && twRaw.startHour >= 0 && twRaw.startHour <= 23
      ? twRaw.startHour
      : undefined;
  const endHour =
    typeof twRaw.endHour === 'number' && Number.isInteger(twRaw.endHour) && twRaw.endHour >= 0 && twRaw.endHour <= 24
      ? twRaw.endHour
      : undefined;

  return {
    code,
    title:
      typeof r.title === 'string' && r.title.trim()
        ? r.title.trim()
        : discountType === 'percent'
          ? `ลด ${discountValue}%`
          : `ลดทันที ฿${discountValue}`,
    description: typeof r.description === 'string' ? r.description.trim() : '',
    minSpend,
    discountType,
    discountValue,
    maxDiscount,
    category,
    badge:
      typeof r.badge === 'string' && r.badge.trim() ? r.badge.trim() : 'โค้ดร้านค้า',
    timeWindow: {
      startHour,
      endHour,
      label:
        typeof twRaw.label === 'string' && twRaw.label.trim()
          ? twRaw.label.trim()
          : startHour !== undefined && endHour !== undefined
            ? `${String(startHour).padStart(2, '0')}:00 – ${String(endHour).padStart(2, '0')}:00 น.`
            : 'ใช้ได้ตลอด 24 ชม.',
      expiresAt:
        typeof twRaw.expiresAt === 'string' && twRaw.expiresAt.trim()
          ? twRaw.expiresAt.trim()
          : '2027-12-31T23:59:59+07:00',
    },
  };
}

export function sanitizeVoucherOverrides(
  raw: unknown
): Record<string, VoucherDefinition> {
  if (raw === null || typeof raw !== 'object') return {};
  const result: Record<string, VoucherDefinition> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const cleaned = sanitizeVoucherDefinition(value);
    if (cleaned) {
      result[key.toUpperCase()] = { ...cleaned, code: key.toUpperCase() };
    }
  }
  return result;
}

export function sanitizeCustomVouchers(raw: unknown): VoucherDefinition[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: VoucherDefinition[] = [];
  for (const item of raw) {
    const cleaned = sanitizeVoucherDefinition(item);
    if (!cleaned || seen.has(cleaned.code)) continue;
    seen.add(cleaned.code);
    result.push(cleaned);
    if (result.length >= 30) break;
  }
  return result;
}

export function sanitizeCodeList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      const code = item.trim().toUpperCase();
      if (!seen.has(code)) {
        seen.add(code);
        result.push(code);
      }
    }
  }
  return result;
}

export function sanitizeStoreSettings(raw: unknown): StoreSettings {
  if (raw === null || typeof raw !== 'object') return { ...DEFAULT_STORE_SETTINGS };
  const r = raw as Record<string, unknown>;
  return {
    storeName:
      typeof r.storeName === 'string' && r.storeName.trim()
        ? r.storeName.trim()
        : DEFAULT_STORE_SETTINGS.storeName,
    heroBadge: typeof r.heroBadge === 'string' ? r.heroBadge.trim() : '',
    heroTitle:
      typeof r.heroTitle === 'string' && r.heroTitle.trim()
        ? r.heroTitle.trim()
        : DEFAULT_STORE_SETTINGS.heroTitle,
    heroSubtitle:
      typeof r.heroSubtitle === 'string' && r.heroSubtitle.trim()
        ? r.heroSubtitle.trim()
        : DEFAULT_STORE_SETTINGS.heroSubtitle,
    announcementText:
      typeof r.announcementText === 'string' ? r.announcementText.trim() : '',
    freeShippingMinThb:
      typeof r.freeShippingMinThb === 'number' &&
      Number.isFinite(r.freeShippingMinThb) &&
      r.freeShippingMinThb >= 0
        ? Math.round(r.freeShippingMinThb)
        : DEFAULT_STORE_SETTINGS.freeShippingMinThb,
    standardShippingThb:
      typeof r.standardShippingThb === 'number' &&
      Number.isFinite(r.standardShippingThb) &&
      r.standardShippingThb >= 0
        ? Math.round(r.standardShippingThb)
        : DEFAULT_STORE_SETTINGS.standardShippingThb,
  };
}
