import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  CUSTOM_PRODUCT_ID_START,
  DEFAULT_STORE_SETTINGS,
  isBuiltInVoucherCode,
  resolveEffectiveVouchers,
  sanitizeCodeList,
  sanitizeCustomProducts,
  sanitizeCustomVouchers,
  sanitizeProductOverrides,
  sanitizeStoreSettings,
  sanitizeVoucherOverrides,
} from '../utils/adminCms';
import { isVoucherActiveAt } from '../utils/vouchers';
import type { AuthSession, AuthSource, RegisteredAccount } from '../types/auth';
import type { Product } from '../types/product';
import type {
  CartEntry,
  CollectionTab,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  ShopStore,
  SortOption,
  ToastNotice,
  UserProductReview,
} from '../types/store';

const MAX_COMPARE_ITEMS = 4;
const MAX_RECENT_VIEWED = 8;
const MAX_ORDERS = 50;
const MAX_USER_REVIEWS = 100;
const VALID_ORDER_STATUSES: readonly OrderStatus[] = [
  'paid',
  'packing',
  'shipping',
  'delivered',
];
const VALID_SORTS: readonly SortOption[] = [
  'popular',
  'price-asc',
  'price-desc',
  'rating-desc',
  'discount-desc',
];
const VALID_TABS: readonly CollectionTab[] = ['cart', 'wishlist'];

function makeToast(
  message: string,
  variant: ToastNotice['variant'] = 'success'
): ToastNotice {
  return {
    id: Date.now(),
    message,
    variant,
  };
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function sanitizeIdList(raw: unknown, maxLen?: number): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const result: number[] = [];
  for (const item of raw) {
    if (isPositiveInt(item) && !seen.has(item)) {
      seen.add(item);
      result.push(item);
      if (maxLen !== undefined && result.length >= maxLen) break;
    }
  }
  return result;
}

function sanitizeCartItems(raw: unknown): CartEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const result: CartEntry[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const id = record.id;
    const quantity = record.quantity;
    const selected = record.selected;
    if (!isPositiveInt(id) || seen.has(id)) continue;
    const safeQty =
      typeof quantity === 'number' && Number.isFinite(quantity)
        ? Math.max(1, Math.min(99, Math.floor(quantity)))
        : 1;
    seen.add(id);
    result.push({
      id,
      quantity: safeQty,
      selected: typeof selected === 'boolean' ? selected : true,
    });
  }
  return result;
}

function sanitizeAuthSession(raw: unknown): AuthSession | null {
  if (raw === null || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isPositiveInt(r.userId) || typeof r.accessToken !== 'string') {
    return null;
  }
  const token = r.accessToken.trim();
  if (!token) return null;
  const source: AuthSource = r.source === 'local' ? 'local' : 'dummyjson';
  const username =
    typeof r.username === 'string' && r.username.trim()
      ? r.username.trim()
      : undefined;
  return { userId: r.userId, accessToken: token, source, username };
}

function sanitizeRegisteredAccounts(raw: unknown): RegisteredAccount[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: RegisteredAccount[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    if (
      !isPositiveInt(r.id) ||
      typeof r.username !== 'string' ||
      !r.username.trim() ||
      typeof r.passwordHash !== 'string' ||
      !r.passwordHash.trim()
    ) {
      continue;
    }
    const lowerKey = r.username.trim().toLowerCase();
    if (seen.has(lowerKey)) continue;
    seen.add(lowerKey);
    result.push({
      id: r.id,
      username: r.username.trim(),
      passwordHash: r.passwordHash.trim(),
      firstName:
        typeof r.firstName === 'string' && r.firstName.trim()
          ? r.firstName.trim()
          : r.username.trim(),
      lastName: typeof r.lastName === 'string' ? r.lastName.trim() : '',
      email: typeof r.email === 'string' ? r.email.trim() : '',
      phone: typeof r.phone === 'string' ? r.phone.trim() : '',
      address: typeof r.address === 'string' ? r.address.trim() : '',
      createdAt:
        typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    });
    if (result.length >= 25) break;
  }
  return result;
}

function sanitizeClaimedVouchers(
  raw: unknown,
  validCodes: ReadonlySet<string>
): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const upper = item.trim().toUpperCase();
      if (validCodes.has(upper) && !seen.has(upper)) {
        seen.add(upper);
        result.push(upper);
      }
    }
  }
  return result;
}

function sanitizeUserReviews(raw: unknown): UserProductReview[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: UserProductReview[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    if (
      typeof r.id !== 'string' ||
      !r.id.trim() ||
      seen.has(r.id) ||
      !isPositiveInt(r.productId) ||
      typeof r.comment !== 'string' ||
      !r.comment.trim()
    ) {
      continue;
    }
    const rating =
      typeof r.rating === 'number' && Number.isFinite(r.rating)
        ? Math.max(1, Math.min(5, Math.round(r.rating)))
        : 5;
    seen.add(r.id);
    result.push({
      id: r.id,
      productId: r.productId,
      authorUsername:
        typeof r.authorUsername === 'string' && r.authorUsername.trim()
          ? r.authorUsername.trim()
          : 'member',
      authorName:
        typeof r.authorName === 'string' && r.authorName.trim()
          ? r.authorName.trim()
          : 'สมาชิก Shopix',
      rating,
      comment: r.comment.trim(),
      createdAt:
        typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    });
    if (result.length >= MAX_USER_REVIEWS) break;
  }
  return result;
}

function sanitizeOrderItems(raw: unknown): OrderLineItem[] {
  if (!Array.isArray(raw)) return [];
  const result: OrderLineItem[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (!isPositiveInt(record.id)) continue;
    const qty =
      typeof record.quantity === 'number' && Number.isFinite(record.quantity)
        ? Math.max(1, Math.min(99, Math.floor(record.quantity)))
        : 1;
    const unitPriceThb =
      typeof record.unitPriceThb === 'number' && Number.isFinite(record.unitPriceThb)
        ? Math.max(0, Math.round(record.unitPriceThb))
        : 0;
    result.push({ id: record.id, quantity: qty, unitPriceThb });
  }
  return result;
}

function sanitizeOrders(raw: unknown): OrderRecord[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: OrderRecord[] = [];
  for (const entry of raw) {
    if (entry === null || typeof entry !== 'object') continue;
    const r = entry as Record<string, unknown>;
    if (typeof r.orderCode !== 'string' || !r.orderCode.trim() || seen.has(r.orderCode)) {
      continue;
    }
    const items = sanitizeOrderItems(r.items);
    if (items.length === 0) continue;
    const status: OrderStatus =
      typeof r.status === 'string' &&
      (VALID_ORDER_STATUSES as readonly string[]).includes(r.status)
        ? (r.status as OrderStatus)
        : 'paid';
    seen.add(r.orderCode);
    result.push({
      orderCode: r.orderCode,
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      status,
      customerName: typeof r.customerName === 'string' ? r.customerName : 'ลูกค้า Shopix',
      phone: typeof r.phone === 'string' ? r.phone : '',
      address: typeof r.address === 'string' ? r.address : '',
      voucherCode: typeof r.voucherCode === 'string' ? r.voucherCode : null,
      voucherDiscountThb:
        typeof r.voucherDiscountThb === 'number' && Number.isFinite(r.voucherDiscountThb)
          ? Math.max(0, Math.round(r.voucherDiscountThb))
          : 0,
      shippingFeeThb:
        typeof r.shippingFeeThb === 'number' && Number.isFinite(r.shippingFeeThb)
          ? Math.max(0, Math.round(r.shippingFeeThb))
          : 0,
      totalThb:
        typeof r.totalThb === 'number' && Number.isFinite(r.totalThb)
          ? Math.max(0, Math.round(r.totalThb))
          : 0,
      slipFileName: typeof r.slipFileName === 'string' ? r.slipFileName : null,
      items,
    });
    if (result.length >= MAX_ORDERS) break;
  }
  return result;
}

/**
 * Zustand Client Store (Modern Decoupled SPA Architecture)
 * - เก็บเฉพาะ ID ของสินค้าในคอลเลกชัน และ Client UI State เท่านั้น
 * - ห้ามนำ Object สินค้าทั้งก้อนจาก API มาเก็บซ้ำซ้อนที่นี่
 * - ใช้ persist Middleware เก็บลง LocalStorage พร้อม Defensive Merge กันข้อมูลเสียหาย
 */
export const useShopStore = create<ShopStore>()(
  persist(
    (set) => ({
      cartItems: [],
      wishlistIds: [],
      compareIds: [],
      recentViewedIds: [],
      orders: [],
      userReviews: [],
      selectedCategory: 'all',
      searchQuery: '',
      sortBy: 'popular',
      activeCollectionTab: 'cart',
      selectedVoucherCode: null,
      claimedVoucherCodes: [],
      authSession: null,
      registeredAccounts: [],
      productOverrides: {},
      customProducts: [],
      hiddenProductIds: [],
      voucherOverrides: {},
      customVouchers: [],
      disabledVoucherCodes: [],
      storeSettings: { ...DEFAULT_STORE_SETTINGS },
      toast: null,

      addToCart: (productId, quantity = 1) =>
        set((state) => {
          if (!isPositiveInt(productId)) return state;
          const safeQty = Number.isFinite(quantity)
            ? Math.max(1, Math.min(99, Math.floor(quantity)))
            : 1;
          const existing = state.cartItems.find((item) => item.id === productId);
          if (existing) {
            return {
              cartItems: state.cartItems.map((item) =>
                item.id === productId
                  ? {
                      ...item,
                      quantity: Math.min(99, item.quantity + safeQty),
                      selected: true,
                    }
                  : item
              ),
              toast: makeToast('อัปเดตจำนวนสินค้าในรถเข็นแล้ว', 'success'),
            };
          }
          return {
            cartItems: [
              ...state.cartItems,
              { id: productId, quantity: safeQty, selected: true },
            ],
            toast: makeToast('เพิ่มสินค้าลงรถเข็นเรียบร้อย', 'success'),
          };
        }),

      updateCartQuantity: (productId, quantity) =>
        set((state) => {
          if (!isPositiveInt(productId) || !Number.isFinite(quantity)) {
            return state;
          }
          const floored = Math.floor(quantity);
          if (floored <= 0) {
            return {
              cartItems: state.cartItems.filter((item) => item.id !== productId),
              toast: makeToast('ลบสินค้าออกจากรถเข็นแล้ว', 'info'),
            };
          }
          const clamped = Math.min(99, floored);
          return {
            cartItems: state.cartItems.map((item) =>
              item.id === productId ? { ...item, quantity: clamped } : item
            ),
          };
        }),

      removeFromCart: (productId) =>
        set((state) => ({
          cartItems: state.cartItems.filter((item) => item.id !== productId),
          toast: makeToast('ลบสินค้าออกจากรถเข็นแล้ว', 'info'),
        })),

      toggleCartItemSelected: (productId) =>
        set((state) => ({
          cartItems: state.cartItems.map((item) =>
            item.id === productId ? { ...item, selected: !item.selected } : item
          ),
        })),

      toggleSelectAllCart: (selected) =>
        set((state) => ({
          cartItems: state.cartItems.map((item) => ({ ...item, selected })),
        })),

      clearSelectedCartItems: () =>
        set((state) => ({
          cartItems: state.cartItems.filter((item) => !item.selected),
          selectedVoucherCode: null,
          toast: makeToast('สั่งซื้อสำเร็จ! ขอบคุณที่ช้อปกับ Shopix', 'success'),
        })),

      toggleWishlist: (productId) =>
        set((state) => {
          if (!isPositiveInt(productId)) return state;
          const exists = state.wishlistIds.includes(productId);
          if (exists) {
            return {
              wishlistIds: state.wishlistIds.filter((id) => id !== productId),
              toast: makeToast('นำออกจากสินค้าที่ถูกใจแล้ว', 'info'),
            };
          }
          return {
            wishlistIds: [productId, ...state.wishlistIds],
            toast: makeToast('บันทึกในสินค้าที่ถูกใจแล้ว', 'success'),
          };
        }),

      toggleCompare: (productId) =>
        set((state) => {
          if (!isPositiveInt(productId)) return state;
          const exists = state.compareIds.includes(productId);
          if (exists) {
            return {
              compareIds: state.compareIds.filter((id) => id !== productId),
              toast: makeToast('นำออกจากรายการเปรียบเทียบแล้ว', 'info'),
            };
          }
          if (state.compareIds.length >= MAX_COMPARE_ITEMS) {
            return {
              toast: makeToast(
                `เปรียบเทียบได้สูงสุด ${MAX_COMPARE_ITEMS} รายการ กรุณาลบออกก่อน`,
                'warning'
              ),
            };
          }
          return {
            compareIds: [...state.compareIds, productId],
            toast: makeToast('เพิ่มเข้าหน้าเปรียบเทียบสินค้าแล้ว', 'success'),
          };
        }),

      addMultipleToCompare: (productIds) =>
        set((state) => {
          const merged = sanitizeIdList(
            [...state.compareIds, ...productIds],
            MAX_COMPARE_ITEMS
          );
          return {
            compareIds: merged,
            toast: makeToast(
              `เพิ่มสินค้าเข้าตารางเปรียบเทียบแล้ว (${merged.length}/${MAX_COMPARE_ITEMS})`,
              'success'
            ),
          };
        }),

      removeFromCompare: (productId) =>
        set((state) => ({
          compareIds: state.compareIds.filter((id) => id !== productId),
          toast: makeToast('ลบออกจากตารางเปรียบเทียบแล้ว', 'info'),
        })),

      clearCompare: () =>
        set({
          compareIds: [],
          toast: makeToast('ล้างรายการเปรียบเทียบทั้งหมดแล้ว', 'info'),
        }),

      recordRecentView: (productId) =>
        set((state) => {
          if (!isPositiveInt(productId)) return state;
          const filtered = state.recentViewedIds.filter((id) => id !== productId);
          return {
            recentViewedIds: [productId, ...filtered].slice(0, MAX_RECENT_VIEWED),
          };
        }),

      clearRecentViewed: () =>
        set({
          recentViewedIds: [],
          toast: makeToast('ล้างประวัติการเข้าชมล่าสุดแล้ว', 'info'),
        }),

      addOrder: (order) =>
        set((state) => ({
          orders: [order, ...state.orders].slice(0, MAX_ORDERS),
        })),

      updateOrderStatus: (orderCode, status) =>
        set((state) => ({
          orders: state.orders.map((order) =>
            order.orderCode === orderCode ? { ...order, status } : order
          ),
          toast: makeToast(
            status === 'delivered'
              ? `ยืนยันรับสินค้า ${orderCode} เรียบร้อย`
              : `อัปเดตสถานะคำสั่งซื้อ ${orderCode} แล้ว`,
            'success'
          ),
        })),

      updateOrder: (orderCode, patch) =>
        set((state) => ({
          orders: state.orders.map((order) =>
            order.orderCode === orderCode
              ? {
                  ...order,
                  ...patch,
                  voucherDiscountThb:
                    patch.voucherDiscountThb !== undefined
                      ? Math.max(0, Math.round(patch.voucherDiscountThb))
                      : order.voucherDiscountThb,
                  shippingFeeThb:
                    patch.shippingFeeThb !== undefined
                      ? Math.max(0, Math.round(patch.shippingFeeThb))
                      : order.shippingFeeThb,
                  totalThb:
                    patch.totalThb !== undefined
                      ? Math.max(0, Math.round(patch.totalThb))
                      : order.totalThb,
                }
              : order
          ),
          toast: makeToast(`บันทึกการแก้ไขออเดอร์ ${orderCode} แล้ว`, 'success'),
        })),

      removeOrder: (orderCode) =>
        set((state) => ({
          orders: state.orders.filter((order) => order.orderCode !== orderCode),
          toast: makeToast(`ลบประวัติคำสั่งซื้อ ${orderCode} แล้ว`, 'info'),
        })),

      clearOrders: () =>
        set({
          orders: [],
          toast: makeToast('ล้างประวัติการสั่งซื้อทั้งหมดแล้ว', 'info'),
        }),

      addUserReview: (review) =>
        set((state) => ({
          userReviews: [review, ...state.userReviews].slice(0, MAX_USER_REVIEWS),
          toast: makeToast('ส่งรีวิวสินค้าเรียบร้อยแล้ว ขอบคุณสำหรับความคิดเห็น!', 'success'),
        })),

      updateUserReview: (reviewId, patch) =>
        set((state) => ({
          userReviews: state.userReviews.map((r) =>
            r.id === reviewId
              ? {
                  ...r,
                  rating:
                    patch.rating !== undefined
                      ? Math.max(1, Math.min(5, Math.round(patch.rating)))
                      : r.rating,
                  comment:
                    patch.comment !== undefined && patch.comment.trim()
                      ? patch.comment.trim()
                      : r.comment,
                  authorName:
                    patch.authorName !== undefined && patch.authorName.trim()
                      ? patch.authorName.trim()
                      : r.authorName,
                }
              : r
          ),
          toast: makeToast('อัปเดตรีวิวสินค้าเรียบร้อยแล้ว', 'success'),
        })),

      removeUserReview: (reviewId) =>
        set((state) => ({
          userReviews: state.userReviews.filter((r) => r.id !== reviewId),
          toast: makeToast('ลบรีวิวสินค้าแล้ว', 'info'),
        })),

      setSelectedCategory: (category) =>
        set({
          selectedCategory: category || 'all',
          searchQuery: '',
        }),

      setSearchQuery: (query) =>
        set({
          searchQuery: query,
          selectedCategory: 'all',
        }),

      setSortBy: (sort) => set({ sortBy: sort }),

      setActiveCollectionTab: (tab) => set({ activeCollectionTab: tab }),

      setSelectedVoucherCode: (code) =>
        set((state) => {
          if (code === null) return { selectedVoucherCode: null };
          const upper = code.trim().toUpperCase();
          const activeVouchers = resolveEffectiveVouchers(
            state.voucherOverrides,
            state.customVouchers,
            state.disabledVoucherCodes
          );
          const isValid = activeVouchers.some((v) => v.code === upper);
          if (!isValid) return state;
          const nextClaimed = state.claimedVoucherCodes.includes(upper)
            ? state.claimedVoucherCodes
            : [...state.claimedVoucherCodes, upper];
          return {
            selectedVoucherCode: upper,
            claimedVoucherCodes: nextClaimed,
          };
        }),

      claimVoucher: (code) =>
        set((state) => {
          const normalized = code.trim().toUpperCase();
          const activeVouchers = resolveEffectiveVouchers(
            state.voucherOverrides,
            state.customVouchers,
            state.disabledVoucherCodes
          );
          const matched = activeVouchers.find((v) => v.code === normalized);
          if (!matched) {
            return {
              toast: makeToast(`ไม่พบโค้ดส่วนลด "${normalized}"`, 'warning'),
            };
          }
          const activeNow = isVoucherActiveAt(matched);
          if (state.claimedVoucherCodes.includes(matched.code)) {
            return {
              selectedVoucherCode:
                state.selectedVoucherCode ?? (activeNow ? matched.code : null),
              toast: makeToast(
                activeNow
                  ? `คุณเก็บโค้ด ${matched.code} ไว้แล้ว ใช้ได้ในหน้ารถเข็น`
                  : `คุณเก็บโค้ด ${matched.code} ล่วงหน้าแล้ว (ใช้ได้ช่วง ${matched.timeWindow.label})`,
                'info'
              ),
            };
          }
          return {
            claimedVoucherCodes: [...state.claimedVoucherCodes, matched.code],
            selectedVoucherCode:
              state.selectedVoucherCode ?? (activeNow ? matched.code : null),
            toast: makeToast(
              activeNow
                ? `เก็บโค้ด ${matched.code} แล้ว • ใช้ลดได้ในหน้ารถเข็น`
                : `เก็บโค้ด ${matched.code} ล่วงหน้าแล้ว • เปิดใช้ช่วง ${matched.timeWindow.label}`,
              'success'
            ),
          };
        }),

      claimAllVouchers: () =>
        set((state) => {
          const activeVouchers = resolveEffectiveVouchers(
            state.voucherOverrides,
            state.customVouchers,
            state.disabledVoucherCodes
          );
          const allCodes = activeVouchers.map((v) => v.code);
          const alreadyHasAll = allCodes.every((c) =>
            state.claimedVoucherCodes.includes(c)
          );
          if (alreadyHasAll) {
            return {
              toast: makeToast('คุณเก็บโค้ดส่วนลดครบทุกโค้ดแล้ว', 'info'),
            };
          }
          const firstActive = activeVouchers.find((v) => isVoucherActiveAt(v));
          return {
            claimedVoucherCodes: allCodes,
            selectedVoucherCode:
              state.selectedVoucherCode ?? firstActive?.code ?? null,
            toast: makeToast(
              `เก็บโค้ดส่วนลดครบทั้ง ${allCodes.length} โค้ดแล้ว`,
              'success'
            ),
          };
        }),

      setAuthSession: (session) => set({ authSession: session }),

      addRegisteredAccount: (account) =>
        set((state) => ({
          registeredAccounts: [
            account,
            ...state.registeredAccounts.filter(
              (a) => a.username.toLowerCase() !== account.username.toLowerCase()
            ),
          ].slice(0, 25),
        })),

      updateRegisteredAccount: (accountId, patch) =>
        set((state) => ({
          registeredAccounts: state.registeredAccounts.map((acc) =>
            acc.id === accountId ? { ...acc, ...patch } : acc
          ),
          toast: makeToast('อัปเดตข้อมูลสมาชิกเรียบร้อยแล้ว', 'success'),
        })),

      removeRegisteredAccount: (accountId) =>
        set((state) => ({
          registeredAccounts: state.registeredAccounts.filter(
            (acc) => acc.id !== accountId
          ),
          authSession:
            state.authSession?.userId === accountId ? null : state.authSession,
          toast: makeToast('ลบบัญชีสมาชิกออกจากระบบแล้ว', 'info'),
        })),

      setProductOverride: (productId, override) =>
        set((state) => ({
          productOverrides: {
            ...state.productOverrides,
            [productId]: {
              ...(state.productOverrides[productId] ?? {}),
              ...override,
            },
          },
          toast: makeToast(`บันทึกการแก้ไขสินค้า #${productId} แล้ว`, 'success'),
        })),

      clearProductOverride: (productId) =>
        set((state) => {
          const next = { ...state.productOverrides };
          delete next[productId];
          return {
            productOverrides: next,
            toast: makeToast(`คืนค่าเริ่มต้นจาก API สำหรับสินค้า #${productId} แล้ว`, 'info'),
          };
        }),

      toggleHideProduct: (productId) =>
        set((state) => {
          const isHidden = state.hiddenProductIds.includes(productId);
          return {
            hiddenProductIds: isHidden
              ? state.hiddenProductIds.filter((id) => id !== productId)
              : [...state.hiddenProductIds, productId],
            toast: makeToast(
              isHidden
                ? `เปิดแสดงสินค้า #${productId} บนหน้าร้านแล้ว`
                : `ซ่อนสินค้า #${productId} จากหน้าร้านแล้ว`,
              'info'
            ),
          };
        }),

      addCustomProduct: (productInput) => {
        let created!: Product;
        set((state) => {
          const maxId = state.customProducts.reduce(
            (max, p) => Math.max(max, p.id),
            CUSTOM_PRODUCT_ID_START - 1
          );
          const nextId = maxId + 1;
          created = {
            ...productInput,
            id: nextId,
            images:
              productInput.images.length > 0
                ? productInput.images
                : productInput.thumbnail
                  ? [productInput.thumbnail]
                  : [],
          };
          return {
            customProducts: [created, ...state.customProducts].slice(0, 50),
            toast: makeToast(`เพิ่มสินค้าใหม่ "${created.title}" ขึ้นหน้าร้านแล้ว`, 'success'),
          };
        });
        return created;
      },

      updateCustomProduct: (productId, patch) =>
        set((state) => ({
          customProducts: state.customProducts.map((p) => {
            if (p.id !== productId) return p;
            const nextThumb = patch.thumbnail?.trim() || p.thumbnail;
            const nextStock =
              patch.stock !== undefined ? Math.max(0, Math.floor(patch.stock)) : p.stock;
            return {
              ...p,
              title: patch.title?.trim() || p.title,
              description: patch.description ?? p.description,
              price:
                patch.price !== undefined && patch.price > 0 ? patch.price : p.price,
              discountPercentage:
                patch.discountPercentage !== undefined
                  ? Math.max(0, Math.min(95, patch.discountPercentage))
                  : p.discountPercentage,
              stock: nextStock,
              category: patch.category?.trim() || p.category,
              brand: patch.brand !== undefined ? patch.brand.trim() : p.brand,
              thumbnail: nextThumb,
              images: nextThumb ? [nextThumb] : p.images,
              availabilityStatus:
                nextStock <= 0
                  ? 'Out of Stock'
                  : nextStock <= 5
                    ? 'Low Stock'
                    : 'In Stock',
            };
          }),
          toast: makeToast(`อัปเดตสินค้า #${productId} เรียบร้อยแล้ว`, 'success'),
        })),

      removeCustomProduct: (productId) =>
        set((state) => ({
          customProducts: state.customProducts.filter((p) => p.id !== productId),
          hiddenProductIds: state.hiddenProductIds.filter((id) => id !== productId),
          toast: makeToast(`ลบสินค้ากำหนดเอง #${productId} แล้ว`, 'info'),
        })),

      upsertVoucher: (voucher) =>
        set((state) => {
          const cleanCode = voucher.code.trim().toUpperCase().replace(/\s+/g, '');
          if (!cleanCode) return state;
          const normalized = { ...voucher, code: cleanCode };
          if (isBuiltInVoucherCode(cleanCode)) {
            return {
              voucherOverrides: {
                ...state.voucherOverrides,
                [cleanCode]: normalized,
              },
              toast: makeToast(`บันทึกการแก้ไขโค้ด ${cleanCode} แล้ว`, 'success'),
            };
          }
          const exists = state.customVouchers.some((v) => v.code === cleanCode);
          return {
            customVouchers: exists
              ? state.customVouchers.map((v) => (v.code === cleanCode ? normalized : v))
              : [normalized, ...state.customVouchers].slice(0, 30),
            toast: makeToast(
              exists
                ? `อัปเดตโค้ดส่วนลด ${cleanCode} แล้ว`
                : `สร้างโค้ดส่วนลดใหม่ ${cleanCode} แล้ว`,
              'success'
            ),
          };
        }),

      toggleVoucherDisabled: (code) =>
        set((state) => {
          const upper = code.trim().toUpperCase();
          const isDisabled = state.disabledVoucherCodes.includes(upper);
          return {
            disabledVoucherCodes: isDisabled
              ? state.disabledVoucherCodes.filter((c) => c !== upper)
              : [...state.disabledVoucherCodes, upper],
            selectedVoucherCode:
              !isDisabled && state.selectedVoucherCode === upper
                ? null
                : state.selectedVoucherCode,
            toast: makeToast(
              isDisabled
                ? `เปิดใช้งานโค้ด ${upper} บนหน้าร้านแล้ว`
                : `ปิดใช้งานโค้ด ${upper} ชั่วคราวแล้ว`,
              'info'
            ),
          };
        }),

      removeCustomVoucher: (code) =>
        set((state) => {
          const upper = code.trim().toUpperCase();
          const nextOverrides = { ...state.voucherOverrides };
          delete nextOverrides[upper];
          return {
            customVouchers: state.customVouchers.filter((v) => v.code !== upper),
            voucherOverrides: nextOverrides,
            disabledVoucherCodes: state.disabledVoucherCodes.filter((c) => c !== upper),
            selectedVoucherCode:
              state.selectedVoucherCode === upper ? null : state.selectedVoucherCode,
            toast: makeToast(
              isBuiltInVoucherCode(upper)
                ? `คืนค่าเริ่มต้นโค้ด ${upper} แล้ว`
                : `ลบโค้ด ${upper} ออกจากระบบแล้ว`,
              'info'
            ),
          };
        }),

      resetVouchers: () =>
        set({
          voucherOverrides: {},
          customVouchers: [],
          disabledVoucherCodes: [],
          toast: makeToast('รีเซ็ตโค้ดส่วนลดทั้งหมดเป็นค่าเริ่มต้นแล้ว', 'info'),
        }),

      updateStoreSettings: (patch) =>
        set((state) => ({
          storeSettings: {
            ...state.storeSettings,
            ...patch,
            freeShippingMinThb:
              patch.freeShippingMinThb !== undefined
                ? Math.max(0, Math.round(patch.freeShippingMinThb))
                : state.storeSettings.freeShippingMinThb,
            standardShippingThb:
              patch.standardShippingThb !== undefined
                ? Math.max(0, Math.round(patch.standardShippingThb))
                : state.storeSettings.standardShippingThb,
          },
          toast: makeToast('บันทึกการตั้งค่าหน้าร้านแล้ว (อัปเดตสดทันที)', 'success'),
        })),

      resetStoreSettings: () =>
        set({
          storeSettings: { ...DEFAULT_STORE_SETTINGS },
          toast: makeToast('คืนค่าการตั้งค่าหน้าร้านเป็นค่าเริ่มต้นแล้ว', 'info'),
        }),

      logout: () =>
        set({
          authSession: null,
          toast: makeToast('ออกจากระบบเรียบร้อยแล้ว', 'info'),
        }),

      showToast: (message, variant = 'info') =>
        set({ toast: makeToast(message, variant) }),

      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'shopix-cs240-client-store',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        cartItems: state.cartItems,
        wishlistIds: state.wishlistIds,
        compareIds: state.compareIds,
        recentViewedIds: state.recentViewedIds,
        orders: state.orders,
        userReviews: state.userReviews,
        sortBy: state.sortBy,
        activeCollectionTab: state.activeCollectionTab,
        selectedVoucherCode: state.selectedVoucherCode,
        claimedVoucherCodes: state.claimedVoucherCodes,
        authSession: state.authSession,
        registeredAccounts: state.registeredAccounts,
        productOverrides: state.productOverrides,
        customProducts: state.customProducts,
        hiddenProductIds: state.hiddenProductIds,
        voucherOverrides: state.voucherOverrides,
        customVouchers: state.customVouchers,
        disabledVoucherCodes: state.disabledVoucherCodes,
        storeSettings: state.storeSettings,
      }),
      merge: (persistedState, currentState) => {
        if (persistedState === null || typeof persistedState !== 'object') {
          return currentState;
        }
        const raw = persistedState as Record<string, unknown>;
        const sortCandidate = raw.sortBy;
        const tabCandidate = raw.activeCollectionTab;
        const voucherCandidate = raw.selectedVoucherCode;

        const safeSort: SortOption =
          typeof sortCandidate === 'string' &&
          (VALID_SORTS as readonly string[]).includes(sortCandidate)
            ? (sortCandidate as SortOption)
            : currentState.sortBy;

        const safeTab: CollectionTab =
          typeof tabCandidate === 'string' &&
          (VALID_TABS as readonly string[]).includes(tabCandidate)
            ? (tabCandidate as CollectionTab)
            : currentState.activeCollectionTab;

        const safeVoucherOverrides = sanitizeVoucherOverrides(raw.voucherOverrides);
        const safeCustomVouchers = sanitizeCustomVouchers(raw.customVouchers);
        const safeDisabledVoucherCodes = sanitizeCodeList(raw.disabledVoucherCodes);
        const allValidVouchers = resolveEffectiveVouchers(
          safeVoucherOverrides,
          safeCustomVouchers,
          safeDisabledVoucherCodes,
          { includeDisabled: true }
        );
        const validCodeSet = new Set(allValidVouchers.map((v) => v.code));

        const safeVoucher: string | null =
          typeof voucherCandidate === 'string' &&
          validCodeSet.has(voucherCandidate.trim().toUpperCase())
            ? voucherCandidate.trim().toUpperCase()
            : null;

        return {
          ...currentState,
          cartItems: sanitizeCartItems(raw.cartItems),
          wishlistIds: sanitizeIdList(raw.wishlistIds),
          compareIds: sanitizeIdList(raw.compareIds, MAX_COMPARE_ITEMS),
          recentViewedIds: sanitizeIdList(raw.recentViewedIds, MAX_RECENT_VIEWED),
          orders: sanitizeOrders(raw.orders),
          userReviews: sanitizeUserReviews(raw.userReviews),
          sortBy: safeSort,
          activeCollectionTab: safeTab,
          selectedVoucherCode: safeVoucher,
          claimedVoucherCodes: sanitizeClaimedVouchers(
            raw.claimedVoucherCodes,
            validCodeSet
          ),
          authSession: sanitizeAuthSession(raw.authSession),
          registeredAccounts: sanitizeRegisteredAccounts(raw.registeredAccounts),
          productOverrides: sanitizeProductOverrides(raw.productOverrides),
          customProducts: sanitizeCustomProducts(raw.customProducts),
          hiddenProductIds: sanitizeIdList(raw.hiddenProductIds),
          voucherOverrides: safeVoucherOverrides,
          customVouchers: safeCustomVouchers,
          disabledVoucherCodes: safeDisabledVoucherCodes,
          storeSettings: sanitizeStoreSettings(raw.storeSettings),
        };
      },
    }
  )
);

const STORE_STORAGE_KEY = 'shopix-cs240-client-store';
let crossTabSyncInitialized = false;

/**
 * ซิงก์ Zustand Store ข้ามแท็บ/หน้าต่างในเบราว์เซอร์เดียวกันแบบเรียลไทม์
 * (เช่น แท็บลูกค้าสั่งซื้อ -> แท็บแอดมิน /admin เห็นทันที และแอดมินเปลี่ยนสถานะ -> ลูกค้าเห็นทันที)
 */
export function setupCrossTabStoreSync(): void {
  if (crossTabSyncInitialized || typeof window === 'undefined') return;
  crossTabSyncInitialized = true;
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key === STORE_STORAGE_KEY) {
      void useShopStore.persist.rehydrate();
    }
  });
}
