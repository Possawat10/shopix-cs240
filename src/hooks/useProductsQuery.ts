import { useMemo } from 'react';
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import {
  fetchCategories,
  fetchProductById,
  fetchProducts,
  type FetchProductsParams,
} from '../api/productsApi';
import { useShopStore } from '../store/useShopStore';
import type { CategoryItem, Product, ProductsResponse } from '../types/product';
import type { VoucherDefinition } from '../types/store';
import {
  applyCatalogAdminRules,
  applyProductOverride,
  resolveEffectiveVouchers,
} from '../utils/adminCms';

export const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (params: FetchProductsParams) => [...productKeys.lists(), params] as const,
  details: () => [...productKeys.all, 'detail'] as const,
  detail: (id: number) => [...productKeys.details(), id] as const,
  categories: () => ['categories'] as const,
};

interface UseProductsOptions {
  enabled?: boolean;
  keepPrevious?: boolean;
  includeHidden?: boolean;
}

export function useProductsQuery(
  params: FetchProductsParams,
  options?: UseProductsOptions
) {
  const productOverrides = useShopStore((state) => state.productOverrides);
  const customProducts = useShopStore((state) => state.customProducts);
  const hiddenProductIds = useShopStore((state) => state.hiddenProductIds);

  const query = useQuery<ProductsResponse, Error>({
    queryKey: productKeys.list(params),
    queryFn: ({ signal }) => fetchProducts(params, signal),
    enabled: options?.enabled ?? true,
    placeholderData: options?.keepPrevious ? keepPreviousData : undefined,
    staleTime: 1000 * 60 * 5,
  });

  const mergedData = useMemo(() => {
    if (!query.data) return undefined;
    return applyCatalogAdminRules(
      query.data,
      { productOverrides, customProducts, hiddenProductIds },
      { category: params.category, search: params.search },
      { includeHidden: options?.includeHidden }
    );
  }, [
    query.data,
    productOverrides,
    customProducts,
    hiddenProductIds,
    params.category,
    params.search,
    options?.includeHidden,
  ]);

  return {
    ...query,
    data: mergedData,
  };
}

export function useCategoriesQuery() {
  return useQuery<CategoryItem[], Error>({
    queryKey: productKeys.categories(),
    queryFn: ({ signal }) => fetchCategories(signal),
    staleTime: 1000 * 60 * 15,
  });
}

export function useProductDetailQuery(productId: number) {
  const productOverrides = useShopStore((state) => state.productOverrides);
  const customProduct = useShopStore((state) =>
    state.customProducts.find((p) => p.id === productId)
  );

  const query = useQuery<Product, Error>({
    queryKey: productKeys.detail(productId),
    queryFn: ({ signal }) =>
      customProduct
        ? Promise.resolve(customProduct)
        : fetchProductById(productId, signal),
    enabled: Number.isInteger(productId) && productId > 0,
    initialData: customProduct,
    staleTime: 1000 * 60 * 5,
  });

  const mergedProduct = useMemo(() => {
    const base = customProduct ?? query.data;
    if (!base) return undefined;
    return applyProductOverride(base, productOverrides[productId]);
  }, [customProduct, query.data, productOverrides, productId]);

  return {
    ...query,
    data: mergedProduct,
  };
}

export function useProductsByIds(productIds: readonly number[]) {
  const productOverrides = useShopStore((state) => state.productOverrides);
  const customProducts = useShopStore((state) => state.customProducts);

  const customMap = useMemo(
    () => new Map<number, Product>(customProducts.map((p) => [p.id, p])),
    [customProducts]
  );

  const queries = useQueries({
    queries: productIds.map((id) => {
      const custom = customMap.get(id);
      return {
        queryKey: productKeys.detail(id),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          custom ? Promise.resolve(custom) : fetchProductById(id, signal),
        initialData: custom,
        staleTime: 1000 * 60 * 5,
        enabled: Number.isInteger(id) && id > 0,
      };
    }),
  });

  return useMemo(
    () =>
      queries.map((q, index) => {
        const id = productIds[index];
        const base = (id !== undefined ? customMap.get(id) : undefined) ?? q.data;
        const overridden =
          base && id !== undefined
            ? applyProductOverride(base, productOverrides[id])
            : base;
        return {
          ...q,
          data: overridden,
        };
      }),
    [queries, productIds, customMap, productOverrides]
  );
}

export function useEffectiveVouchers(options?: {
  includeDisabled?: boolean;
}): VoucherDefinition[] {
  const voucherOverrides = useShopStore((state) => state.voucherOverrides);
  const customVouchers = useShopStore((state) => state.customVouchers);
  const disabledVoucherCodes = useShopStore(
    (state) => state.disabledVoucherCodes
  );
  const includeDisabled = options?.includeDisabled ?? false;

  return useMemo(
    () =>
      resolveEffectiveVouchers(
        voucherOverrides,
        customVouchers,
        disabledVoucherCodes,
        { includeDisabled }
      ),
    [voucherOverrides, customVouchers, disabledVoucherCodes, includeDisabled]
  );
}
