import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Plus,
  Scale,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router';
import { ErrorState } from '../components/common/ErrorState';
import { ProductImage } from '../components/common/ProductImage';
import { StarRating } from '../components/common/StarRating';
import {
  useProductsByIds,
  useProductsQuery,
} from '../hooks/useProductsQuery';
import { useShopStore } from '../store/useShopStore';
import type { Product } from '../types/product';
import {
  formatCategoryLabel,
  formatThb,
  getDiscountedPriceThb,
  toThb,
} from '../utils/pricing';

export function ComparePage() {
  const compareIds = useShopStore((state) => state.compareIds);
  const toggleCompare = useShopStore((state) => state.toggleCompare);
  const addMultipleToCompare = useShopStore(
    (state) => state.addMultipleToCompare
  );
  const removeFromCompare = useShopStore((state) => state.removeFromCompare);
  const clearCompare = useShopStore((state) => state.clearCompare);
  const addToCart = useShopStore((state) => state.addToCart);

  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [pickerFilter, setPickerFilter] = useState<string>('');

  useEffect(() => {
    if (!pickerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pickerOpen]);

  const compareQueries = useProductsByIds(compareIds);
  const catalogQuery = useProductsQuery({
    limit: 194,
    category: 'all',
    search: '',
  });

  const resolvedProducts = useMemo(() => {
    const items: Product[] = [];
    compareQueries.forEach((query) => {
      if (query.data) {
        items.push(query.data);
      }
    });
    return items;
  }, [compareQueries]);

  const isAnyLoading = compareQueries.some((q) => q.isLoading);
  const failedQuery = compareQueries.find((q) => q.isError);

  const highlights = useMemo(() => {
    if (resolvedProducts.length < 2) {
      return {
        bestPriceId: null as number | null,
        bestRatingId: null as number | null,
        bestDiscountId: null as number | null,
      };
    }

    const first = resolvedProducts[0];
    if (!first) {
      return {
        bestPriceId: null as number | null,
        bestRatingId: null as number | null,
        bestDiscountId: null as number | null,
      };
    }

    let bestPriceProduct = first;
    let bestRatingProduct = first;
    let bestDiscountProduct = first;

    for (const item of resolvedProducts) {
      const currentNet = getDiscountedPriceThb(
        item.price,
        item.discountPercentage
      );
      const bestNet = getDiscountedPriceThb(
        bestPriceProduct.price,
        bestPriceProduct.discountPercentage
      );
      if (currentNet < bestNet) bestPriceProduct = item;
      if (item.rating > bestRatingProduct.rating) bestRatingProduct = item;
      if (item.discountPercentage > bestDiscountProduct.discountPercentage) {
        bestDiscountProduct = item;
      }
    }

    return {
      bestPriceId: bestPriceProduct.id,
      bestRatingId: bestRatingProduct.id,
      bestDiscountId: bestDiscountProduct.id,
    };
  }, [resolvedProducts]);

  const pickerProducts = useMemo(() => {
    const list = catalogQuery.data?.products ?? [];
    const needle = pickerFilter.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(
      (item) =>
        item.title.toLowerCase().includes(needle) ||
        item.category.toLowerCase().includes(needle) ||
        (item.brand?.toLowerCase().includes(needle) ?? false)
    );
  }, [catalogQuery.data?.products, pickerFilter]);

  const handleLoadQuickDemo = () => {
    const sampleIds = (catalogQuery.data?.products ?? [])
      .slice(0, 3)
      .map((p) => p.id);
    const fallbackIds = sampleIds.length >= 3 ? sampleIds : [1, 2, 3];
    addMultipleToCompare(fallbackIds);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-white">เปรียบเทียบสินค้า</h1>
          <p className="mt-1 text-xs text-zinc-400">
            เลือกได้สูงสุด 4 รายการ เพื่อเปรียบเทียบราคา ส่วนลด คะแนน และประกันแบบเคียงข้างกัน
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-4 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
          >
            <Plus size={14} />
            เลือกสินค้า ({compareIds.length}/4)
          </button>
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.1] px-3.5 py-2 text-xs font-medium text-zinc-400 hover:text-rose-400"
            >
              <Trash2 size={14} />
              ล้างทั้งหมด
            </button>
          )}
        </div>
      </div>

      {failedQuery && (
        <ErrorState
          title="ไม่สามารถโหลดข้อมูลสินค้าบางรายการได้"
          message={failedQuery.error?.message}
          onRetry={() => {
            compareQueries.forEach((q) => {
              if (q.isError) void q.refetch();
            });
          }}
        />
      )}

      {compareIds.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#151318] px-6 py-16 text-center">
          <Scale size={32} className="text-[#F9A8D4]" />
          <h2 className="mt-3 text-base font-semibold text-white">
            ยังไม่มีสินค้าในตารางเปรียบเทียบ
          </h2>
          <p className="mt-1 max-w-sm text-xs text-zinc-400">
            เลือกสินค้าที่สนใจเพื่อเทียบราคาและรายละเอียดแบบเคียงข้างกัน
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
            >
              <Plus size={14} />
              เลือกสินค้า
            </button>
            <button
              type="button"
              onClick={handleLoadQuickDemo}
              className="cursor-pointer rounded-xl border border-white/[0.12] px-5 py-2 text-xs font-medium text-zinc-200 hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
            >
              เติมตัวอย่าง 3 ชิ้น
            </button>
          </div>
        </div>
      ) : isAnyLoading && resolvedProducts.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 rounded-3xl border border-white/[0.08] bg-[#151318] p-6 sm:grid-cols-3">
          {compareIds.map((id) => (
            <div key={id} className="space-y-3">
              <div className="skeleton aspect-square w-full rounded-2xl bg-[#1F1C24]" />
              <div className="skeleton h-4 w-3/4 bg-[#1F1C24]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-white/[0.08] bg-[#151318]">
          <table className="table w-full min-w-[660px]">
            <thead>
              <tr className="border-b border-white/[0.08] align-top">
                <th className="w-40 text-xs font-medium text-zinc-500">
                  รายการเปรียบเทียบ
                </th>
                {resolvedProducts.map((product) => {
                  const isBestPrice = highlights.bestPriceId === product.id;
                  const isBestRating = highlights.bestRatingId === product.id;
                  return (
                    <th key={product.id} className="min-w-[200px] p-5">
                      <div className="relative flex flex-col items-center text-center">
                        <button
                          type="button"
                          onClick={() => removeFromCompare(product.id)}
                          aria-label={`ลบ ${product.title} ออก`}
                          className="absolute top-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                        >
                          <X size={14} />
                        </button>

                        <Link
                          to={`/product/${product.id}`}
                          className="h-28 w-28 overflow-hidden rounded-2xl bg-[#FAF6F8] p-2.5"
                        >
                          <ProductImage
                            src={product.thumbnail}
                            alt={product.title}
                            className="h-full w-full object-contain"
                          />
                        </Link>

                        <div className="mt-2.5 flex flex-wrap justify-center gap-1">
                          {isBestPrice && (
                            <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
                              ราคาดีสุด
                            </span>
                          )}
                          {isBestRating && (
                            <span className="rounded-full bg-[#F9A8D4]/15 px-2.5 py-0.5 text-[10px] font-medium text-[#F9A8D4]">
                              คะแนนสูงสุด
                            </span>
                          )}
                        </div>

                        <Link
                          to={`/product/${product.id}`}
                          className="mt-2 line-clamp-2 text-sm font-medium text-zinc-100 hover:text-[#F9A8D4]"
                        >
                          {product.title}
                        </Link>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
              <tr>
                <td className="text-zinc-400">ราคาสุทธิ</td>
                {resolvedProducts.map((product) => {
                  const originalThb = toThb(product.price);
                  const netPriceThb = getDiscountedPriceThb(
                    product.price,
                    product.discountPercentage
                  );
                  const isWinner = highlights.bestPriceId === product.id;
                  return (
                    <td
                      key={product.id}
                      className={`text-center ${
                        isWinner ? 'bg-emerald-500/[0.06]' : ''
                      }`}
                    >
                      <span className="text-base font-semibold text-[#F9A8D4]">
                        {formatThb(netPriceThb)}
                      </span>
                      <span className="block text-xs text-zinc-500 line-through">
                        {formatThb(originalThb)}
                      </span>
                    </td>
                  );
                })}
              </tr>

              <tr>
                <td className="text-zinc-400">ส่วนลด</td>
                {resolvedProducts.map((product) => {
                  const isBestDiscount =
                    highlights.bestDiscountId === product.id;
                  return (
                    <td
                      key={product.id}
                      className={`text-center ${
                        isBestDiscount ? 'bg-[#F9A8D4]/[0.06]' : ''
                      }`}
                    >
                      <span className="rounded-full bg-[#F9A8D4]/15 px-2.5 py-0.5 text-xs font-medium text-[#F9A8D4]">
                        -{product.discountPercentage.toFixed(1)}%
                      </span>
                    </td>
                  );
                })}
              </tr>

              <tr>
                <td className="text-zinc-400">คะแนนรีวิว</td>
                {resolvedProducts.map((product) => (
                  <td key={product.id} className="text-center">
                    <div className="flex flex-col items-center">
                      <StarRating rating={product.rating} size={12} showValue />
                      <span className="text-[11px] text-zinc-500">
                        {product.reviews.length} รีวิว
                      </span>
                    </div>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="text-zinc-400">แบรนด์</td>
                {resolvedProducts.map((product) => (
                  <td key={product.id} className="text-center text-zinc-200">
                    {product.brand ?? '-'}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="text-zinc-400">หมวดหมู่</td>
                {resolvedProducts.map((product) => (
                  <td key={product.id} className="text-center text-zinc-300">
                    {formatCategoryLabel(product.category)}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="text-zinc-400">สต็อก</td>
                {resolvedProducts.map((product) => (
                  <td key={product.id} className="text-center text-zinc-200">
                    {product.stock} ชิ้น
                  </td>
                ))}
              </tr>

              <tr>
                <td className="text-zinc-400">การรับประกัน</td>
                {resolvedProducts.map((product) => (
                  <td key={product.id} className="text-center text-xs text-zinc-300">
                    {product.warrantyInformation}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="text-zinc-400">การจัดส่ง</td>
                {resolvedProducts.map((product) => (
                  <td key={product.id} className="text-center text-xs text-zinc-300">
                    {product.shippingInformation}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="text-zinc-400">นโยบายคืนสินค้า</td>
                {resolvedProducts.map((product) => (
                  <td key={product.id} className="text-center text-xs text-zinc-300">
                    {product.returnPolicy}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="text-zinc-400"></td>
                {resolvedProducts.map((product) => (
                  <td key={product.id} className="p-4 text-center">
                    <button
                      type="button"
                      onClick={() => addToCart(product.id, 1)}
                      className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F9A8D4] text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
                    >
                      <ShoppingCart size={13} />
                      ใส่รถเข็น
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Product Picker Modal */}
      {pickerOpen && (
        <dialog
          open
          className="modal modal-open bg-black/75 backdrop-blur-xs"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setPickerOpen(false);
            }
          }}
        >
          <div className="modal-box flex max-h-[82vh] max-w-xl flex-col rounded-2xl border border-white/[0.1] bg-[#151318] p-0">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <h3 className="text-sm font-semibold text-white">
                เลือกสินค้าเพื่อเปรียบเทียบ ({compareIds.length}/4)
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-zinc-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="border-b border-white/[0.06] px-5 py-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2">
                <Search size={15} className="text-zinc-500" />
                <input
                  type="text"
                  value={pickerFilter}
                  onChange={(e) => setPickerFilter(e.target.value)}
                  placeholder="ค้นหาชื่อสินค้า หรือหมวดหมู่..."
                  className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {catalogQuery.isLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="skeleton h-14 w-full rounded-xl bg-[#1F1C24]"
                    />
                  ))}
                </div>
              ) : catalogQuery.isError ? (
                <ErrorState
                  compact
                  onRetry={() => {
                    void catalogQuery.refetch();
                  }}
                />
              ) : (
                pickerProducts.map((item) => {
                  const selected = compareIds.includes(item.id);
                  const netThb = getDiscountedPriceThb(
                    item.price,
                    item.discountPercentage
                  );
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleCompare(item.id)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                        selected
                          ? 'border-[#F9A8D4] bg-[#F9A8D4]/10'
                          : 'border-white/[0.06] bg-[#0D0C0F] hover:border-white/20'
                      }`}
                    >
                      <ProductImage
                        src={item.thumbnail}
                        alt={item.title}
                        className="h-11 w-11 shrink-0 rounded-lg bg-[#FAF6F8] object-contain p-1"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-zinc-100">
                          {item.title}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {formatCategoryLabel(item.category)} •{' '}
                          <span className="text-[#F9A8D4]">
                            {formatThb(netThb)}
                          </span>
                        </p>
                      </div>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                          selected
                            ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                            : 'bg-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {selected ? <Check size={13} /> : <Plus size={13} />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-white/[0.08] px-5 py-3 text-right">
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="cursor-pointer rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
