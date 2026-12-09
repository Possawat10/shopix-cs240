import type { AuthSession, RegisteredAccount } from './auth';
import type { Product } from './product';

export type SortOption =
  | 'popular'
  | 'price-asc'
  | 'price-desc'
  | 'rating-desc'
  | 'discount-desc';

export type CollectionTab = 'cart' | 'wishlist';

export interface CartEntry {
  id: number;
  quantity: number;
  selected: boolean;
}

export type OrderStatus = 'paid' | 'packing' | 'shipping' | 'delivered';

export interface UserProductReview {
  id: string;
  productId: number;
  authorUsername: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface OrderLineItem {
  id: number;
  quantity: number;
  unitPriceThb: number;
}

export interface OrderRecord {
  orderCode: string;
  createdAt: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  address: string;
  voucherCode: string | null;
  voucherDiscountThb: number;
  shippingFeeThb: number;
  totalThb: number;
  slipFileName: string | null;
  items: OrderLineItem[];
}

export interface OrderUpdatePatch {
  status?: OrderStatus;
  customerName?: string;
  phone?: string;
  address?: string;
  voucherCode?: string | null;
  voucherDiscountThb?: number;
  shippingFeeThb?: number;
  totalThb?: number;
  slipFileName?: string | null;
}

export interface ProductOverride {
  title?: string;
  description?: string;
  price?: number;
  discountPercentage?: number;
  stock?: number;
  category?: string;
  brand?: string;
  thumbnail?: string;
}

export interface StoreSettings {
  storeName: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  announcementText: string;
  freeShippingMinThb: number;
  standardShippingThb: number;
}

export interface RegisteredAccountPatch {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  address?: string;
  passwordHash?: string;
}

export type VoucherCategory = 'all-store' | 'flash' | 'vip' | 'new-user';

export interface VoucherTimeWindow {
  /** ชั่วโมงเริ่มต้น (0–23), ไม่ระบุ = ใช้ได้ตลอดวัน */
  startHour?: number;
  /** ชั่วโมงสิ้นสุด (0–24), รองรับช่วงข้ามเที่ยงคืน เช่น 20 ถึง 2 */
  endHour?: number;
  label: string;
  expiresAt: string;
}

export interface VoucherDefinition {
  code: string;
  title: string;
  description: string;
  minSpend: number;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  maxDiscount?: number;
  category: VoucherCategory;
  badge: string;
  timeWindow: VoucherTimeWindow;
}

export interface TeamMember {
  id: string;
  fullName: string;
  nickname: string;
  studentId: string;
  role: string;
  responsibilities: string[];
  avatarColor: string;
  initials: string;
  photoUrl?: string;
  photoPosition?: string;
}

export interface ToastNotice {
  id: number;
  message: string;
  variant: 'success' | 'info' | 'warning';
}

export interface ShopClientState {
  cartItems: CartEntry[];
  wishlistIds: number[];
  compareIds: number[];
  recentViewedIds: number[];
  orders: OrderRecord[];
  userReviews: UserProductReview[];
  selectedCategory: string;
  searchQuery: string;
  sortBy: SortOption;
  activeCollectionTab: CollectionTab;
  selectedVoucherCode: string | null;
  claimedVoucherCodes: string[];
  authSession: AuthSession | null;
  registeredAccounts: RegisteredAccount[];
  productOverrides: Record<number, ProductOverride>;
  customProducts: Product[];
  hiddenProductIds: number[];
  voucherOverrides: Record<string, VoucherDefinition>;
  customVouchers: VoucherDefinition[];
  disabledVoucherCodes: string[];
  storeSettings: StoreSettings;
  toast: ToastNotice | null;
}

export interface ShopClientActions {
  addToCart: (productId: number, quantity?: number) => void;
  updateCartQuantity: (productId: number, quantity: number) => void;
  removeFromCart: (productId: number) => void;
  toggleCartItemSelected: (productId: number) => void;
  toggleSelectAllCart: (selected: boolean) => void;
  clearSelectedCartItems: () => void;
  toggleWishlist: (productId: number) => void;
  toggleCompare: (productId: number) => void;
  addMultipleToCompare: (productIds: readonly number[]) => void;
  removeFromCompare: (productId: number) => void;
  clearCompare: () => void;
  recordRecentView: (productId: number) => void;
  clearRecentViewed: () => void;
  addOrder: (order: OrderRecord) => void;
  updateOrderStatus: (orderCode: string, status: OrderStatus) => void;
  updateOrder: (orderCode: string, patch: OrderUpdatePatch) => void;
  removeOrder: (orderCode: string) => void;
  clearOrders: () => void;
  addUserReview: (review: UserProductReview) => void;
  updateUserReview: (
    reviewId: string,
    patch: { rating?: number; comment?: string; authorName?: string }
  ) => void;
  removeUserReview: (reviewId: string) => void;
  setSelectedCategory: (category: string) => void;
  setSearchQuery: (query: string) => void;
  setSortBy: (sort: SortOption) => void;
  setActiveCollectionTab: (tab: CollectionTab) => void;
  setSelectedVoucherCode: (code: string | null) => void;
  claimVoucher: (code: string) => void;
  claimAllVouchers: () => void;
  setAuthSession: (session: AuthSession | null) => void;
  addRegisteredAccount: (account: RegisteredAccount) => void;
  updateRegisteredAccount: (
    accountId: number,
    patch: RegisteredAccountPatch
  ) => void;
  removeRegisteredAccount: (accountId: number) => void;
  setProductOverride: (productId: number, override: ProductOverride) => void;
  clearProductOverride: (productId: number) => void;
  toggleHideProduct: (productId: number) => void;
  addCustomProduct: (product: Omit<Product, 'id'>) => Product;
  updateCustomProduct: (productId: number, patch: ProductOverride) => void;
  removeCustomProduct: (productId: number) => void;
  upsertVoucher: (voucher: VoucherDefinition) => void;
  toggleVoucherDisabled: (code: string) => void;
  removeCustomVoucher: (code: string) => void;
  resetVouchers: () => void;
  updateStoreSettings: (patch: Partial<StoreSettings>) => void;
  resetStoreSettings: () => void;
  logout: () => void;
  showToast: (message: string, variant?: ToastNotice['variant']) => void;
  clearToast: () => void;
}

export type ShopStore = ShopClientState & ShopClientActions;
