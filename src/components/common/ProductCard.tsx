import { Heart, Scale, ShoppingCart } from 'lucide-react';
import { Link } from 'react-router';
import { useShopStore } from '../../store/useShopStore';
import type { Product } from '../../types/product';
import {
  formatThb,
  getDiscountedPriceThb,
  toThb,
} from '../../utils/pricing';
import { ProductImage } from './ProductImage';
import { StarRating } from './StarRating';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export function ProductCard({ product, compact = false }: ProductCardProps) {
  const isWishlisted = useShopStore((state) =>
    state.wishlistIds.includes(product.id)
  );
  const isCompared = useShopStore((state) =>
    state.compareIds.includes(product.id)
  );
  const addToCart = useShopStore((state) => state.addToCart);
  const toggleWishlist = useShopStore((state) => state.toggleWishlist);
  const toggleCompare = useShopStore((state) => state.toggleCompare);

  const originalPriceThb = toThb(product.price);
  const finalPriceThb = getDiscountedPriceThb(
    product.price,
    product.discountPercentage
  );
  const discountRound = Math.round(product.discountPercentage);

  return (
    <Link
      to={`/product/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151318] transition hover:border-[#F9A8D4]/45"
    >
      {/* Clean Studio Image Box */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#FAF6F8]">
        <ProductImage
          src={product.thumbnail}
          alt={product.title}
          loading="lazy"
          className="h-full w-full object-contain p-4 transition-transform duration-300 group-hover:scale-105"
        />

        {discountRound > 0 && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0D0C0F]/85 px-2 py-0.5 text-[11px] font-semibold text-[#F9A8D4]">
            -{discountRound}%
          </span>
        )}

        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            title={isWishlisted ? 'นำออกจากที่ถูกใจ' : 'บันทึกที่ถูกใจ'}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              toggleWishlist(product.id);
            }}
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition ${
              isWishlisted
                ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                : 'bg-[#0D0C0F]/70 text-zinc-200 hover:bg-[#0D0C0F] hover:text-[#F9A8D4]'
            }`}
          >
            <Heart size={13} className={isWishlisted ? 'fill-current' : ''} />
          </button>

          <button
            type="button"
            title={isCompared ? 'อยู่ในรายการเปรียบเทียบ' : 'เปรียบเทียบสินค้า'}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              toggleCompare(product.id);
            }}
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition ${
              isCompared
                ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                : 'bg-[#0D0C0F]/70 text-zinc-200 hover:bg-[#0D0C0F] hover:text-[#F9A8D4]'
            }`}
          >
            <Scale size={13} />
          </button>
        </div>
      </div>

      {/* Minimal Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <h3 className="line-clamp-2 min-h-[2.4rem] text-xs font-medium text-zinc-100 transition group-hover:text-[#F9A8D4] sm:text-sm">
            {product.title}
          </h3>
          <div className="mt-1.5">
            <StarRating rating={product.rating} size={11} showValue />
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-semibold text-[#F9A8D4]">
              {formatThb(finalPriceThb)}
            </span>
            {discountRound > 0 && (
              <span className="text-xs text-zinc-500 line-through">
                {formatThb(originalPriceThb)}
              </span>
            )}
          </div>

          {!compact && (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                addToCart(product.id, 1);
              }}
              className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] text-xs font-medium text-zinc-200 transition hover:border-[#F9A8D4] hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
            >
              <ShoppingCart size={13} />
              เพิ่มลงรถเข็น
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}
