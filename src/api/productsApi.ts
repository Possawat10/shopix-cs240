import type { CategoryItem, Product, ProductsResponse } from '../types/product';

const API_BASE_URL = 'https://dummyjson.com';
const REQUEST_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  readonly status?: number;
  readonly isNetworkError: boolean;

  constructor(message: string, status?: number, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

function createLinkedSignal(externalSignal?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
  didTimeout: () => boolean;
} {
  const controller = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      window.clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
    didTimeout: () => timedOut,
  };
}

async function fetchJson<T>(url: string, externalSignal?: AbortSignal): Promise<T> {
  const { signal, cleanup, didTimeout } = createLinkedSignal(externalSignal);

  try {
    const response = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new ApiError('ไม่พบข้อมูลสินค้าที่ต้องการ (404)', 404);
      }
      if (response.status >= 500) {
        throw new ApiError(
          `เซิร์ฟเวอร์ DummyJSON ขัดข้องชั่วคราว (${response.status}) กรุณาลองใหม่อีกครั้ง`,
          response.status
        );
      }
      throw new ApiError(
        `ไม่สามารถดึงข้อมูลจากเซิร์ฟเวอร์ได้ (HTTP ${response.status})`,
        response.status
      );
    }

    const data: unknown = await response.json();
    if (data === null || typeof data !== 'object') {
      throw new ApiError('รูปแบบข้อมูลจาก API ไม่ถูกต้อง');
    }

    return data as T;
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (didTimeout()) {
      throw new ApiError(
        'การเชื่อมต่อหมดเวลา (Timeout) กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
        undefined,
        true
      );
    }
    if (externalSignal?.aborted) {
      throw error;
    }
    throw new ApiError(
      'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต',
      undefined,
      true
    );
  } finally {
    cleanup();
  }
}

const FLAGSHIP_CATEGORIES: readonly string[] = [
  'smartphones',
  'laptops',
  'mobile-accessories',
  'tablets',
  'mens-watches',
  'womens-watches',
  'mens-shoes',
  'womens-bags',
  'fragrances',
];

const ALL_CATEGORY_PRIORITY: readonly string[] = [
  ...FLAGSHIP_CATEGORIES,
  'sunglasses',
  'beauty',
  'womens-shoes',
  'womens-jewellery',
  'mens-shirts',
  'womens-dresses',
  'tops',
  'skin-care',
  'sports-accessories',
  'home-decoration',
  'furniture',
  'motorcycle',
  'vehicle',
  'kitchen-accessories',
  'groceries',
];

const CATEGORY_RANK = new Map<string, number>(
  ALL_CATEGORY_PRIORITY.map((slug, idx) => [slug, idx])
);

/**
 * จัดลำดับสินค้าจาก DummyJSON ให้หมวด Flagship (Smartphones, Laptops, Watches,
 * Shoes, Bags, Fragrances) สลับโชว์ขึ้นมาก่อน โดยยังคงครบทุก 194 รายการจาก API
 */
function curateCatalogOrder(products: readonly Product[]): Product[] {
  const buckets = new Map<string, Product[]>();
  for (const product of products) {
    const list = buckets.get(product.category) ?? [];
    list.push(product);
    buckets.set(product.category, list);
  }

  // Sort within each flagship bucket by higher price/rating so hero models lead
  const flagshipQueues: Product[][] = FLAGSHIP_CATEGORIES.map((slug) => {
    const items = buckets.get(slug) ?? [];
    buckets.delete(slug);
    return [...items].sort((a, b) => b.price - a.price || b.rating - a.rating);
  });

  const curated: Product[] = [];
  let hasRemaining = true;
  while (hasRemaining) {
    hasRemaining = false;
    for (const queue of flagshipQueues) {
      const next = queue.shift();
      if (next) {
        curated.push(next);
        hasRemaining = true;
      }
    }
  }

  // Append remaining categories in priority order
  const remainingSlugs = Array.from(buckets.keys()).sort(
    (a, b) => (CATEGORY_RANK.get(a) ?? 999) - (CATEGORY_RANK.get(b) ?? 999)
  );
  for (const slug of remainingSlugs) {
    const items = buckets.get(slug);
    if (items) {
      curated.push(...items);
    }
  }

  return curated;
}

export interface FetchProductsParams {
  limit?: number;
  skip?: number;
  category?: string;
  search?: string;
}

export async function fetchProducts(
  params: FetchProductsParams,
  signal?: AbortSignal
): Promise<ProductsResponse> {
  const limit =
    params.limit === 0
      ? 200
      : Math.max(1, Math.min(200, params.limit ?? 40));
  const skip = Math.max(0, params.skip ?? 0);
  const trimmedSearch = params.search?.trim() ?? '';

  if (trimmedSearch.length > 0) {
    const encoded = encodeURIComponent(trimmedSearch);
    return fetchJson<ProductsResponse>(
      `${API_BASE_URL}/products/search?q=${encoded}&limit=${limit}&skip=${skip}`,
      signal
    );
  }

  if (params.category && params.category !== 'all') {
    const encodedCategory = encodeURIComponent(params.category);
    return fetchJson<ProductsResponse>(
      `${API_BASE_URL}/products/category/${encodedCategory}?limit=${limit}&skip=${skip}`,
      signal
    );
  }

  const fullResponse = await fetchJson<ProductsResponse>(
    `${API_BASE_URL}/products?limit=0`,
    signal
  );
  const curated = curateCatalogOrder(fullResponse.products);
  const sliced = curated.slice(skip, skip + limit);

  return {
    products: sliced,
    total: curated.length,
    skip,
    limit: sliced.length,
  };
}

export async function fetchProductById(
  id: number,
  signal?: AbortSignal
): Promise<Product> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError('รหัสสินค้าไม่ถูกต้อง', 400);
  }
  return fetchJson<Product>(`${API_BASE_URL}/products/${id}`, signal);
}

export async function fetchCategories(signal?: AbortSignal): Promise<CategoryItem[]> {
  const categories = await fetchJson<CategoryItem[]>(
    `${API_BASE_URL}/products/categories`,
    signal
  );
  return [...categories].sort(
    (a, b) =>
      (CATEGORY_RANK.get(a.slug) ?? 999) - (CATEGORY_RANK.get(b.slug) ?? 999)
  );
}
