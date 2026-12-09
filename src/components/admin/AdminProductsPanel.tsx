import { useMemo, useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_GROUPS, getCategoryThaiLabel } from '../../data/categories';
import { useProductsQuery } from '../../hooks/useProductsQuery';
import { useShopStore } from '../../store/useShopStore';
import type { Product } from '../../types/product';
import { CUSTOM_PRODUCT_ID_START } from '../../utils/adminCms';
import {
  USD_TO_THB_RATE,
  formatThb,
  getDiscountedPriceThb,
  toThb,
} from '../../utils/pricing';
import { ErrorState } from '../common/ErrorState';
import { ProductImage } from '../common/ProductImage';

type ProductFilterScope = 'all' | 'edited' | 'custom' | 'hidden';

interface ProductFormState {
  mode: 'create' | 'edit';
  productId: number | null;
  isCustom: boolean;
  title: string;
  brand: string;
  category: string;
  priceThb: string;
  discountPercentage: string;
  stock: string;
  thumbnail: string;
  description: string;
}

const ALL_CATEGORY_SLUGS: readonly string[] = CATEGORY_GROUPS.flatMap(
  (g) => g.slugs
);

const EMPTY_CREATE_FORM: ProductFormState = {
  mode: 'create',
  productId: null,
  isCustom: true,
  title: '',
  brand: 'Shopix',
  category: 'smartphones',
  priceThb: '9990',
  discountPercentage: '15',
  stock: '25',
  thumbnail: 'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/thumbnail.webp',
  description: 'สินค้าคัดพิเศษโดยทีมงาน Shopix พร้อมรับประกันสินค้าและจัดส่งด่วนทั่วไทย',
};

export function AdminProductsPanel() {
  const productOverrides = useShopStore((state) => state.productOverrides);
  const customProducts = useShopStore((state) => state.customProducts);
  const hiddenProductIds = useShopStore((state) => state.hiddenProductIds);
  const setProductOverride = useShopStore((state) => state.setProductOverride);
  const clearProductOverride = useShopStore(
    (state) => state.clearProductOverride
  );
  const toggleHideProduct = useShopStore((state) => state.toggleHideProduct);
  const addCustomProduct = useShopStore((state) => state.addCustomProduct);
  const updateCustomProduct = useShopStore(
    (state) => state.updateCustomProduct
  );
  const removeCustomProduct = useShopStore(
    (state) => state.removeCustomProduct
  );

  const [search, setSearch] = useState<string>('');
  const [scope, setScope] = useState<ProductFilterScope>('all');
  const [visibleCount, setVisibleCount] = useState<number>(24);
  const [form, setForm] = useState<ProductFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const catalogQuery = useProductsQuery({ limit: 200 }, { includeHidden: true });

  const hiddenSet = useMemo(
    () => new Set(hiddenProductIds),
    [hiddenProductIds]
  );
  const editedCount = Object.keys(productOverrides).length;

  const filteredProducts = useMemo(() => {
    const all = catalogQuery.data?.products ?? [];
    const needle = search.trim().toLowerCase();
    return all.filter((product) => {
      const isCustom = product.id >= CUSTOM_PRODUCT_ID_START;
      const isEdited = Boolean(productOverrides[product.id]);
      const isHidden = hiddenSet.has(product.id);
      if (scope === 'edited' && !isEdited) return false;
      if (scope === 'custom' && !isCustom) return false;
      if (scope === 'hidden' && !isHidden) return false;
      if (!needle) return true;
      return (
        product.title.toLowerCase().includes(needle) ||
        (product.brand ?? '').toLowerCase().includes(needle) ||
        product.category.toLowerCase().includes(needle) ||
        String(product.id).includes(needle)
      );
    });
  }, [catalogQuery.data?.products, search, scope, productOverrides, hiddenSet]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const openEditModal = (product: Product) => {
    setFormError(null);
    setForm({
      mode: 'edit',
      productId: product.id,
      isCustom: product.id >= CUSTOM_PRODUCT_ID_START,
      title: product.title,
      brand: product.brand ?? '',
      category: product.category,
      priceThb: String(toThb(product.price)),
      discountPercentage: String(Math.round(product.discountPercentage)),
      stock: String(product.stock),
      thumbnail: product.thumbnail,
      description: product.description,
    });
  };

  const openCreateModal = () => {
    setFormError(null);
    setForm({ ...EMPTY_CREATE_FORM });
  };

  const handleSubmitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;

    const cleanTitle = form.title.trim();
    const priceThbNum = Number(form.priceThb);
    const discountNum = Number(form.discountPercentage);
    const stockNum = Number(form.stock);

    if (!cleanTitle) {
      setFormError('กรุณากรอกชื่อสินค้า');
      return;
    }
    if (!Number.isFinite(priceThbNum) || priceThbNum < 1) {
      setFormError('กรุณากรอกราคาปกติเป็นตัวเลขมากกว่า 0 บาท');
      return;
    }
    if (!Number.isFinite(discountNum) || discountNum < 0 || discountNum > 95) {
      setFormError('ส่วนลดต้องอยู่ระหว่าง 0% ถึง 95%');
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      setFormError('สต็อกสินค้าต้องเป็น 0 หรือมากกว่า');
      return;
    }

    const priceUsd = Math.round((priceThbNum / USD_TO_THB_RATE) * 1000) / 1000;
    const cleanThumb = form.thumbnail.trim();
    const cleanBrand = form.brand.trim() || 'Shopix';
    const cleanDesc = form.description.trim();

    if (form.mode === 'create') {
      const nowIso = new Date().toISOString();
      addCustomProduct({
        title: cleanTitle,
        brand: cleanBrand,
        category: form.category,
        price: priceUsd,
        discountPercentage: Math.round(discountNum * 10) / 10,
        rating: 4.9,
        stock: Math.floor(stockNum),
        tags: [form.category, cleanBrand.toLowerCase(), 'shopix'],
        sku: `SHX-${Date.now().toString().slice(-6)}`,
        weight: 1,
        dimensions: { width: 15, height: 10, depth: 5 },
        warrantyInformation: 'รับประกันศูนย์ 1 ปี',
        shippingInformation: 'จัดส่งด่วนภายใน 1–2 วันทำการ',
        returnPolicy: 'คืนสินค้าได้ภายใน 7 วัน',
        minimumOrderQuantity: 1,
        meta: {
          createdAt: nowIso,
          updatedAt: nowIso,
          barcode: `885${Date.now().toString().slice(-9)}`,
          qrCode: '',
        },
        thumbnail: cleanThumb,
        images: cleanThumb ? [cleanThumb] : [],
        description: cleanDesc || cleanTitle,
        availabilityStatus:
          stockNum <= 0 ? 'Out of Stock' : stockNum <= 5 ? 'Low Stock' : 'In Stock',
        reviews: [],
      });
      setForm(null);
      return;
    }

    if (form.productId !== null) {
      const patch = {
        title: cleanTitle,
        brand: cleanBrand,
        category: form.category,
        price: priceUsd,
        discountPercentage: Math.round(discountNum * 10) / 10,
        stock: Math.floor(stockNum),
        thumbnail: cleanThumb,
        description: cleanDesc,
      };
      if (form.isCustom) {
        updateCustomProduct(form.productId, patch);
      } else {
        setProductOverride(form.productId, patch);
      }
      setForm(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action & Filter Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#151318] p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: 'all',
                label: `ทั้งหมด (${catalogQuery.data?.products.length ?? 0})`,
              },
              { id: 'custom', label: `สินค้าเพิ่มเอง (${customProducts.length})` },
              { id: 'edited', label: `แก้ไขแล้ว (${editedCount})` },
              { id: 'hidden', label: `ซ่อนอยู่ (${hiddenProductIds.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setScope(tab.id);
                setVisibleCount(24);
              }}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                scope === tab.id
                  ? 'bg-[#F9A8D4] font-semibold text-[#0D0C0F]'
                  : 'border border-white/[0.08] bg-[#0D0C0F] text-zinc-400 hover:border-[#F9A8D4]/40 hover:text-zinc-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-1.5 sm:w-64 sm:flex-initial">
            <Search size={14} className="shrink-0 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(24);
              }}
              placeholder="ค้นหาชื่อสินค้า / แบรนด์ / ID..."
              className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-3.5 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
          >
            <Plus size={15} />
            เพิ่มสินค้าใหม่
          </button>
        </div>
      </div>

      {catalogQuery.isError && (
        <ErrorState
          compact
          title="โหลดแคตตาล็อกสินค้าไม่สำเร็จ"
          message={catalogQuery.error?.message}
          onRetry={() => void catalogQuery.refetch()}
        />
      )}

      {catalogQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="skeleton h-28 rounded-2xl border border-white/[0.06] bg-[#151318]"
            />
          ))}
        </div>
      ) : displayedProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-14 text-center">
          <Package size={28} className="text-zinc-500" />
          <p className="mt-3 text-sm font-semibold text-white">
            ไม่พบสินค้าในเงื่อนไขนี้
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            ลองเปลี่ยนตัวกรอง หรือกดปุ่ม &ldquo;เพิ่มสินค้าใหม่&rdquo; ด้านบน
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {displayedProducts.map((product) => {
              const isCustom = product.id >= CUSTOM_PRODUCT_ID_START;
              const isEdited = Boolean(productOverrides[product.id]);
              const isHidden = hiddenSet.has(product.id);
              const originalThb = toThb(product.price);
              const netThb = getDiscountedPriceThb(
                product.price,
                product.discountPercentage
              );

              return (
                <article
                  key={product.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                    isHidden
                      ? 'border-rose-400/25 bg-[#151318]/60 opacity-75'
                      : 'border-white/[0.08] bg-[#151318] hover:border-[#F9A8D4]/30'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#FAF6F8] p-1.5">
                      <ProductImage
                        src={product.thumbnail}
                        alt={product.title}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-zinc-500">
                          #{product.id}
                        </span>
                        {isCustom && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F9A8D4]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F9A8D4]">
                            <Sparkles size={10} />
                            เพิ่มเอง
                          </span>
                        )}
                        {isEdited && !isCustom && (
                          <span className="rounded-full bg-sky-400/15 px-2 py-0.5 text-[10px] font-medium text-sky-300">
                            แก้ไขแล้ว
                          </span>
                        )}
                        {isHidden && (
                          <span className="rounded-full bg-rose-400/15 px-2 py-0.5 text-[10px] font-medium text-rose-300">
                            ซ่อนจากหน้าร้าน
                          </span>
                        )}
                      </div>
                      <h3 className="truncate text-sm font-semibold text-white">
                        {product.title}
                      </h3>
                      <p className="text-[11px] text-zinc-400">
                        {getCategoryThaiLabel(product.category, product.category)}
                        {product.brand ? ` • ${product.brand}` : ''} • คงเหลือ{' '}
                        <strong
                          className={
                            product.stock <= 0
                              ? 'text-rose-400'
                              : product.stock <= 5
                                ? 'text-amber-300'
                                : 'text-zinc-200'
                          }
                        >
                          {product.stock}
                        </strong>{' '}
                        ชิ้น
                      </p>
                      <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
                        <span className="text-sm font-bold text-[#F9A8D4]">
                          {formatThb(netThb)}
                        </span>
                        {product.discountPercentage > 0 && (
                          <>
                            <span className="text-[11px] text-zinc-500 line-through">
                              {formatThb(originalThb)}
                            </span>
                            <span className="rounded bg-[#F9A8D4]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F9A8D4]">
                              -{Math.round(product.discountPercentage)}%
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-white/[0.06] pt-3">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#F9A8D4]/15 px-3 py-1.5 text-xs font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
                    >
                      <Pencil size={12} />
                      แก้ไขสินค้า
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleHideProduct(product.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#F9A8D4]/40 hover:text-white"
                    >
                      {isHidden ? <Eye size={12} /> : <EyeOff size={12} />}
                      {isHidden ? 'เปิดแสดง' : 'ซ่อน'}
                    </button>

                    {isCustom ? (
                      <button
                        type="button"
                        onClick={() => removeCustomProduct(product.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-400/25 bg-rose-400/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500 hover:text-white"
                      >
                        <Trash2 size={12} />
                        ลบ
                      </button>
                    ) : (
                      isEdited && (
                        <button
                          type="button"
                          onClick={() => clearProductOverride(product.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-amber-400/40 hover:text-amber-300"
                        >
                          <RotateCcw size={12} />
                          คืนค่า API
                        </button>
                      )
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {displayedProducts.length < filteredProducts.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 24)}
                className="cursor-pointer rounded-xl border border-white/[0.12] bg-[#151318] px-5 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
              >
                แสดงสินค้าเพิ่ม ({filteredProducts.length - displayedProducts.length}{' '}
                รายการที่เหลือ)
              </button>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Product Modal */}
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
              <div>
                <h2 className="text-base font-semibold text-white">
                  {form.mode === 'create'
                    ? 'เพิ่มสินค้าใหม่ขึ้นหน้าร้าน'
                    : `แก้ไขสินค้า #${form.productId}`}
                </h2>
                <p className="text-[11px] text-zinc-400">
                  บันทึกแล้วอัปเดตสดทุกหน้าและข้ามแท็บทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForm(null)}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="mt-4 space-y-3.5 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">ชื่อสินค้า *</span>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="เช่น iPhone 16 Pro Max 256GB"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-zinc-400">แบรนด์</span>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="เช่น Apple"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">หมวดหมู่</span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  >
                    {ALL_CATEGORY_SLUGS.map((slug) => (
                      <option key={slug} value={slug}>
                        {getCategoryThaiLabel(slug, slug)} ({slug})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-400">ราคาปกติ (฿) *</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.priceThb}
                    onChange={(e) =>
                      setForm({ ...form, priceThb: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">ส่วนลด (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={95}
                    value={form.discountPercentage}
                    onChange={(e) =>
                      setForm({ ...form, discountPercentage: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-400">สต็อก (ชิ้น)</span>
                  <input
                    type="number"
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              {/* Live Net Price Preview */}
              <div className="flex items-center justify-between rounded-xl border border-[#F9A8D4]/20 bg-[#0D0C0F] px-3.5 py-2 text-[11px]">
                <span className="text-zinc-400">ราคาขายสุทธิบนหน้าร้าน</span>
                <span className="text-sm font-bold text-[#F9A8D4]">
                  {formatThb(
                    Math.max(
                      0,
                      Math.round(
                        (Number(form.priceThb) || 0) *
                          (1 -
                            Math.max(
                              0,
                              Math.min(95, Number(form.discountPercentage) || 0)
                            ) /
                              100)
                      )
                    )
                  )}
                </span>
              </div>

              <label className="block space-y-1">
                <span className="text-zinc-400">URL รูปภาพสินค้า</span>
                <input
                  type="url"
                  value={form.thumbnail}
                  onChange={(e) =>
                    setForm({ ...form, thumbnail: e.target.value })
                  }
                  placeholder="https://..."
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-zinc-400">รายละเอียดสินค้า</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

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
                  {form.mode === 'create' ? 'เพิ่มสินค้าขึ้นหน้าร้าน' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
