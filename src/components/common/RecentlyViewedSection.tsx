import { useMemo } from 'react';
import { Clock, ShoppingCart, X } from 'lucide-react';
import { Link } from 'react-router';
import { useProductsByIds } from '../../hooks/useProductsQuery';
import { useShopStore } from '../../store/useShopStore';
import {
  formatThb,
  getDiscountedPriceThb,
  toThb,
} from '../../utils/pricing';
import { ProductImage } from './ProductImage';

interface RecentlyViewedSectionProps {
  excludeId?: number;
}

export function RecentlyViewedSection({
  excludeId,
}: RecentlyViewedSectionProps) {
  const recentViewedIds = useShopStore((state) => state.recentViewedIds);
  const clearRecentViewed = useShopStore((state) => state.clearRecentViewed);
  const addToCart = useShopStore((state) => state.addToCart);

  const visibleIds = useMemo(
    () =>
      excludeId === undefined
        ? recentViewedIds
        : recentViewedIds.filter((id) => id !== excludeId),
    [recentViewedIds, excludeId]
  );

  // Decoupled State: Zustand keeps ONLY recentViewedIds -> TanStack Query resolves product details
  const queries = useProductsByIds(visibleIds);

  if (visibleIds.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4 border-t border-white/[0.08] pt-8">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock size={16} className="text-[#F9A8D4]" />
          <h2 className="text-base font-semibold text-white">
            สินค้าที่เพิ่งดูล่าสุด
          </h2>
          <span className="rounded-full bg-[#F9A8D4]/15 px-2 py-0.5 text-[11px] font-medium text-[#F9A8D4]">
            {visibleIds.length}
          </span>
        </div>

        <button
          type="button"
          onClick={clearRecentViewed}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-500 transition hover:bg-white/[0.04] hover:text-zinc-200"
        >
          <X size={13} />
          ล้างประวัติ
        </button>
      </div>

      <div className="no-scrollbar flex gap-3.5 overflow-x-auto pb-2">
        {visibleIds.map((productId, index) => {
          const query = queries[index];

          if (!query || query.isLoading) {
            return (
              <div
                key={productId}
                className="w-44 shrink-0 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#151318]"
              >
                <div className="skeleton aspect-square w-full rounded-none bg-[#1F1C24]" />
                <div className="space-y-2 p-3">
                  <div className="skeleton h-3 w-full bg-[#1F1C24]" />
                  <div className="skeleton h-4 w-16 bg-[#1F1C24]" />
                </div>
              </div>
            );
          }

          if (query.isError || !query.data) {
            return null;
          }

          const product = query.data;
          const originalPriceThb = toThb(product.price);
          const finalPriceThb = getDiscountedPriceThb(
            product.price,
            product.discountPercentage
          );
          const discountRound = Math.round(product.discountPercentage);

          return (
            <Link
              key={product.id}
              to={`/product/${product.id}`}
              className="group flex w-44 shrink-0 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151318] transition hover:border-[#F9A8D4]/45"
            >
              <div className="relative aspect-square bg-[#FAF6F8]">
                <ProductImage
                  src={product.thumbnail}
                  alt={product.title}
                  loading="lazy"
                  className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-105"
                />
                {discountRound > 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-[#0D0C0F]/85 px-2 py-0.5 text-[10px] font-semibold text-[#F9A8D4]">
                    -{discountRound}%
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-3">
                <p className="line-clamp-2 min-h-[2.1rem] text-xs font-medium text-zinc-200 transition group-hover:text-[#F9A8D4]">
                  {product.title}
                </p>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#F9A8D4]">
                      {formatThb(finalPriceThb)}
                    </p>
                    {discountRound > 0 && (
                      <p className="text-[10px] text-zinc-500 line-through">
                        {formatThb(originalPriceThb)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    title="เพิ่มลงรถเข็น"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      addToCart(product.id, 1);
                    }}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.03] text-zinc-300 transition hover:border-[#F9A8D4] hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
                  >
                    <ShoppingCart size={13} />
                  </button>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
