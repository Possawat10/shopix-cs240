import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Heart,
  LogIn,
  Minus,
  Plus,
  RotateCcw,
  Scale,
  Send,
  ShieldCheck,
  ShoppingCart,
  Star,
  Trash2,
  Truck,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorState } from '../components/common/ErrorState';
import { ProductCard } from '../components/common/ProductCard';
import { ProductImage } from '../components/common/ProductImage';
import { RecentlyViewedSection } from '../components/common/RecentlyViewedSection';
import { StarRating } from '../components/common/StarRating';
import { useCurrentUserQuery } from '../hooks/useAuthQuery';
import {
  useProductDetailQuery,
  useProductsQuery,
} from '../hooks/useProductsQuery';
import { useShopStore } from '../store/useShopStore';
import {
  estimateSoldCount,
  formatCategoryLabel,
  formatThaiDate,
  formatThb,
  getDiscountedPriceThb,
  toThb,
} from '../utils/pricing';

export function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const numericId = Number(id);
  const isValidId = Number.isInteger(numericId) && numericId > 0;

  const productQuery = useProductDetailQuery(numericId);
  const product = productQuery.data;

  const relatedQuery = useProductsQuery(
    {
      category: product?.category ?? 'all',
      limit: 5,
    },
    { enabled: Boolean(product?.category) }
  );

  const [selectedImageIndex, setSelectedImageIndex] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState<string>('');

  const authSession = useShopStore((state) => state.authSession);
  const userReviews = useShopStore((state) => state.userReviews);
  const addUserReview = useShopStore((state) => state.addUserReview);
  const removeUserReview = useShopStore((state) => state.removeUserReview);
  const showToast = useShopStore((state) => state.showToast);
  const currentUserQuery = useCurrentUserQuery();
  const currentUser = currentUserQuery.data;

  const productUserReviews = useMemo(
    () =>
      isValidId
        ? userReviews.filter((r) => r.productId === numericId)
        : [],
    [userReviews, isValidId, numericId]
  );

  const isWishlisted = useShopStore((state) =>
    isValidId ? state.wishlistIds.includes(numericId) : false
  );
  const isCompared = useShopStore((state) =>
    isValidId ? state.compareIds.includes(numericId) : false
  );
  const addToCart = useShopStore((state) => state.addToCart);
  const toggleWishlist = useShopStore((state) => state.toggleWishlist);
  const toggleCompare = useShopStore((state) => state.toggleCompare);
  const setActiveCollectionTab = useShopStore(
    (state) => state.setActiveCollectionTab
  );
  const setSelectedCategory = useShopStore(
    (state) => state.setSelectedCategory
  );
  const setSearchQuery = useShopStore((state) => state.setSearchQuery);
  const recordRecentView = useShopStore((state) => state.recordRecentView);

  useEffect(() => {
    setSelectedImageIndex(0);
    setQuantity(1);
    setReviewRating(5);
    setHoverRating(0);
    setReviewComment('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [numericId]);

  useEffect(() => {
    if (product) {
      recordRecentView(product.id);
    }
  }, [product, recordRecentView]);

  if (!isValidId) {
    return (
      <ErrorState
        title="รหัสสินค้าไม่ถูกต้อง"
        message={`ไม่พบสินค้าที่มีรหัส "${id ?? ''}"`}
        onRetry={() => navigate('/')}
      />
    );
  }

  if (productQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-4 w-48 bg-[#1F1C24]" />
        <div className="grid grid-cols-1 gap-8 rounded-3xl border border-white/[0.08] bg-[#151318] p-6 lg:grid-cols-12">
          <div className="skeleton aspect-square w-full rounded-2xl bg-[#1F1C24] lg:col-span-5" />
          <div className="space-y-4 lg:col-span-7">
            <div className="skeleton h-7 w-2/3 bg-[#1F1C24]" />
            <div className="skeleton h-5 w-40 bg-[#1F1C24]" />
            <div className="skeleton h-16 w-full rounded-2xl bg-[#1F1C24]" />
            <div className="skeleton h-28 w-full rounded-2xl bg-[#1F1C24]" />
          </div>
        </div>
      </div>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <ErrorState
        title="ไม่สามารถโหลดรายละเอียดสินค้าได้"
        message={productQuery.error?.message ?? 'ไม่พบข้อมูลสินค้านี้'}
        onRetry={() => {
          void productQuery.refetch();
        }}
      />
    );
  }

  const galleryImages =
    product.images.length > 0 ? product.images : [product.thumbnail];
  const activeImage =
    galleryImages[selectedImageIndex] ?? galleryImages[0] ?? product.thumbnail;
  const originalPriceThb = toThb(product.price);
  const finalPriceThb = getDiscountedPriceThb(
    product.price,
    product.discountPercentage
  );
  const savedAmountThb = Math.max(0, originalPriceThb - finalPriceThb);
  const discountRound = Math.round(product.discountPercentage);
  const maxQty = Math.min(99, Math.max(1, product.stock));
  const soldCount = estimateSoldCount(product);

  const totalReviewsCount = product.reviews.length + productUserReviews.length;
  const combinedRating = (() => {
    if (productUserReviews.length === 0) return product.rating;
    const apiBaseCount = Math.max(1, product.reviews.length);
    const userSum = productUserReviews.reduce((sum, r) => sum + r.rating, 0);
    return (
      (product.rating * apiBaseCount + userSum) /
      (apiBaseCount + productUserReviews.length)
    );
  })();

  const handleReviewSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!authSession) {
      showToast('กรุณาเข้าสู่ระบบก่อนเขียนรีวิวสินค้า', 'warning');
      navigate(`/login?redirect=/product/${product.id}`);
      return;
    }
    const trimmed = reviewComment.trim();
    if (trimmed.length < 2) {
      showToast('กรุณาพิมพ์ความคิดเห็นอย่างน้อย 2 ตัวอักษร', 'warning');
      return;
    }
    const authorName = currentUser
      ? [currentUser.firstName, currentUser.lastName].filter(Boolean).join(' ')
      : (authSession.username ?? 'สมาชิก Shopix');
    const authorUsername =
      currentUser?.username ?? authSession.username ?? `user${authSession.userId}`;

    addUserReview({
      id: `rev-${product.id}-${Date.now()}`,
      productId: product.id,
      authorUsername,
      authorName: authorName || authorUsername,
      rating: reviewRating,
      comment: trimmed,
      createdAt: new Date().toISOString(),
    });
    setReviewComment('');
    setReviewRating(5);
    setHoverRating(0);
  };

  const relatedProducts = (relatedQuery.data?.products ?? [])
    .filter((item) => item.id !== product.id)
    .slice(0, 4);

  const handleBuyNow = () => {
    addToCart(product.id, quantity);
    setActiveCollectionTab('cart');
    navigate('/collection');
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <div className="flex items-center gap-1.5">
          <Link to="/" className="hover:text-[#F9A8D4]">
            หน้าหลัก
          </Link>
          <ChevronRight size={13} />
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory(product.category);
              navigate('/');
            }}
            className="cursor-pointer transition hover:text-[#F9A8D4]"
          >
            {formatCategoryLabel(product.category)}
          </button>
          <ChevronRight size={13} />
          <span className="max-w-[240px] truncate text-zinc-200">
            {product.title}
          </span>
        </div>

        <Link
          to="/"
          className="inline-flex items-center gap-1 font-medium text-zinc-400 hover:text-[#F9A8D4]"
        >
          <ArrowLeft size={14} />
          กลับหน้าหลัก
        </Link>
      </div>

      {/* Main Product Section */}
      <section className="grid grid-cols-1 gap-8 rounded-3xl border border-white/[0.08] bg-[#151318] p-5 sm:p-8 lg:grid-cols-12">
        {/* Left: Clean Gallery */}
        <div className="space-y-3 lg:col-span-5">
          <div className="aspect-square w-full overflow-hidden rounded-2xl bg-[#FAF6F8]">
            <ProductImage
              src={activeImage}
              alt={product.title}
              loading="eager"
              className="h-full w-full object-contain p-6"
            />
          </div>

          {galleryImages.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {galleryImages.map((imgUrl, index) => (
                <button
                  key={`${imgUrl}-${index}`}
                  type="button"
                  onClick={() => setSelectedImageIndex(index)}
                  className={`aspect-square cursor-pointer overflow-hidden rounded-xl border bg-[#FAF6F8] p-1.5 transition ${
                    index === selectedImageIndex
                      ? 'border-[#F9A8D4]'
                      : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <ProductImage
                    src={imgUrl}
                    alt={`${product.title} ภาพที่ ${index + 1}`}
                    className="h-full w-full object-contain"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Clean Details */}
        <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#F9A8D4]">
                {product.brand ?? formatCategoryLabel(product.category)}
              </p>
              <h1 className="text-2xl font-semibold text-white sm:text-3xl">
                {product.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <StarRating rating={combinedRating} size={14} showValue />
              <span>•</span>
              <span>{totalReviewsCount} รีวิว</span>
              <span>•</span>
              <span>ขายแล้ว {soldCount} ชิ้น</span>
            </div>

            {/* Quiet Price Block */}
            <div className="rounded-2xl bg-[#0D0C0F] px-5 py-4">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-semibold text-[#F9A8D4]">
                  {formatThb(finalPriceThb)}
                </span>
                {discountRound > 0 && (
                  <>
                    <span className="text-sm text-zinc-500 line-through">
                      {formatThb(originalPriceThb)}
                    </span>
                    <span className="rounded-full bg-[#F9A8D4]/15 px-2.5 py-0.5 text-xs font-medium text-[#F9A8D4]">
                      ลด {discountRound}% (ประหยัด {formatThb(savedAmountThb)})
                    </span>
                  </>
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-zinc-300">
              {product.description}
            </p>

            {/* Logistics */}
            <div className="space-y-2 border-y border-white/[0.07] py-4 text-xs text-zinc-300">
              <div className="flex items-center gap-2.5">
                <Truck size={15} className="shrink-0 text-[#F9A8D4]" />
                <span>{product.shippingInformation}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck size={15} className="shrink-0 text-[#F9A8D4]" />
                <span>{product.warrantyInformation}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <RotateCcw size={15} className="shrink-0 text-[#F9A8D4]" />
                <span>{product.returnPolicy}</span>
              </div>
            </div>

            {/* Quantity & Quick Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-xl border border-white/[0.1] bg-[#0D0C0F]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="ลดจำนวน"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center text-zinc-300 hover:text-[#F9A8D4]"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="flex h-9 w-10 items-center justify-center text-sm font-medium text-white">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    aria-label="เพิ่มจำนวน"
                    className="flex h-9 w-9 cursor-pointer items-center justify-center text-zinc-300 hover:text-[#F9A8D4]"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <span className="text-xs text-zinc-400">
                  คงเหลือ {product.stock} ชิ้น
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    isWishlisted
                      ? 'border-[#F9A8D4] bg-[#F9A8D4]/15 text-[#F9A8D4]'
                      : 'border-white/[0.1] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Heart
                    size={14}
                    className={isWishlisted ? 'fill-current' : ''}
                  />
                  ถูกใจ
                </button>
                <button
                  type="button"
                  onClick={() => toggleCompare(product.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    isCompared
                      ? 'border-[#F9A8D4] bg-[#F9A8D4]/15 text-[#F9A8D4]'
                      : 'border-white/[0.1] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Scale size={14} />
                  เปรียบเทียบ
                </button>
              </div>
            </div>
          </div>

          {/* Primary CTAs */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={product.stock === 0}
              onClick={() => addToCart(product.id, quantity)}
              className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#F9A8D4]/50 bg-[#F9A8D4]/10 text-sm font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4]/20 disabled:opacity-40"
            >
              <ShoppingCart size={16} />
              เพิ่มลงรถเข็น
            </button>
            <button
              type="button"
              disabled={product.stock === 0}
              onClick={handleBuyNow}
              className="flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl bg-[#F9A8D4] text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8] disabled:opacity-40"
            >
              ซื้อเลย
            </button>
          </div>
        </div>
      </section>

      {/* Specs & Reviews */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6 lg:col-span-5">
          <h2 className="mb-4 text-sm font-semibold text-white">ข้อมูลจำเพาะ</h2>
          <dl className="divide-y divide-white/[0.06] text-xs">
            <div className="flex justify-between py-2.5">
              <dt className="text-zinc-500">หมวดหมู่</dt>
              <dd className="text-zinc-200">{formatCategoryLabel(product.category)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-zinc-500">แบรนด์</dt>
              <dd className="text-zinc-200">{product.brand ?? '-'}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-zinc-500">SKU</dt>
              <dd className="text-zinc-200">{product.sku}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-zinc-500">ขนาด (ก × ส × ล)</dt>
              <dd className="text-zinc-200">
                {product.dimensions.width} × {product.dimensions.height} ×{' '}
                {product.dimensions.depth} cm
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-zinc-500">น้ำหนัก</dt>
              <dd className="text-zinc-200">{product.weight} หน่วย</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              รีวิวจากผู้ซื้อ ({totalReviewsCount})
            </h2>
            <span className="text-xs font-medium text-[#F9A8D4]">
              ★ {combinedRating.toFixed(1)} / 5
            </span>
          </div>

          {/* Interactive Review Composer (Login-Gated Client State -> Zustand Persist) */}
          <div className="mb-5 rounded-2xl border border-white/[0.07] bg-[#0D0C0F] p-4">
            {authSession ? (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-300">
                    เขียนรีวิวในชื่อ{' '}
                    <strong className="text-[#F9A8D4]">
                      {currentUser
                        ? [currentUser.firstName, currentUser.lastName]
                            .filter(Boolean)
                            .join(' ')
                        : (authSession.username ?? 'สมาชิก Shopix')}
                    </strong>
                  </span>

                  <div
                    className="flex items-center gap-1"
                    role="radiogroup"
                    aria-label="ให้คะแนนดาวสินค้า"
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverRating || reviewRating);
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setReviewRating(star)}
                          aria-label={`ให้ ${star} ดาว`}
                          className="cursor-pointer p-0.5 transition hover:scale-110"
                        >
                          <Star
                            size={16}
                            className={
                              active
                                ? 'fill-[#F9A8D4] text-[#F9A8D4]'
                                : 'text-zinc-600'
                            }
                          />
                        </button>
                      );
                    })}
                    <span className="ml-1 text-[11px] font-medium text-[#F9A8D4]">
                      {reviewRating}/5
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value)}
                    placeholder="แบ่งปันประสบการณ์ใช้งานสินค้านี้..."
                    maxLength={280}
                    className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-[#151318] px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F9A8D4] px-4 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                  >
                    <Send size={13} />
                    ส่งรีวิว
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-400">
                  เข้าสู่ระบบเพื่อเขียนรีวิวและให้คะแนนดาวสินค้านี้
                </p>
                <Link
                  to={`/login?redirect=/product/${product.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F9A8D4]/45 bg-[#F9A8D4]/12 px-3.5 py-1.5 text-xs font-semibold text-[#F9A8D4] transition hover:bg-[#F9A8D4] hover:text-[#0D0C0F]"
                >
                  <LogIn size={13} />
                  เข้าสู่ระบบเพื่อรีวิว
                </Link>
              </div>
            )}
          </div>

          <div className="divide-y divide-white/[0.06]">
            {/* User-submitted reviews (Zustand Persist) */}
            {productUserReviews.map((review) => {
              const isOwnReview =
                Boolean(authSession) &&
                (currentUser?.username === review.authorUsername ||
                  authSession?.username === review.authorUsername);
              return (
                <div
                  key={review.id}
                  className="py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white">
                        {review.authorName}
                      </span>
                      <span className="rounded-full bg-[#F9A8D4]/15 px-2 py-0.5 text-[10px] font-medium text-[#F9A8D4]">
                        {isOwnReview ? 'รีวิวของคุณ' : 'สมาชิก Shopix'}
                      </span>
                      <StarRating rating={review.rating} size={11} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-zinc-500">
                        {formatThaiDate(review.createdAt)}
                      </span>
                      {isOwnReview && (
                        <button
                          type="button"
                          onClick={() => removeUserReview(review.id)}
                          aria-label="ลบรีวิวของคุณ"
                          className="cursor-pointer rounded p-1 text-zinc-500 transition hover:bg-white/[0.05] hover:text-rose-400"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-sm text-zinc-200">{review.comment}</p>
                </div>
              );
            })}

            {/* Server State reviews from DummyJSON API */}
            {product.reviews.map((review, index) => (
              <div
                key={`${review.reviewerEmail}-${index}`}
                className="py-3.5 first:pt-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-zinc-100">
                      {review.reviewerName}
                    </span>
                    <StarRating rating={review.rating} size={11} />
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    {formatThaiDate(review.date)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-zinc-300">{review.comment}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-white">สินค้าที่เกี่ยวข้อง</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} compact />
            ))}
          </div>
        </section>
      )}
      {/* Recently Viewed Products */}
      <RecentlyViewedSection excludeId={product.id} />
    </div>
  );
}
