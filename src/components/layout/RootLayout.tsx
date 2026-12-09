import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Car,
  Check,
  ChevronDown,
  ClipboardList,
  Flame,
  Heart,
  Home,
  Info,
  LayoutGrid,
  LogIn,
  Menu,
  Scale,
  Search,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Watch,
  X,
} from 'lucide-react';
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from 'react-router';
import {
  CATEGORY_GROUPS,
  getCategoryThaiLabel,
  type CategoryGroupId,
} from '../../data/categories';
import { useCurrentUserQuery } from '../../hooks/useAuthQuery';
import { useCategoriesQuery } from '../../hooks/useProductsQuery';
import { useShopStore } from '../../store/useShopStore';
import type { CategoryItem } from '../../types/product';
import { ErrorState } from '../common/ErrorState';
import { ToastBanner } from './ToastBanner';

function GroupIcon({ id }: { id: CategoryGroupId }) {
  switch (id) {
    case 'tech':
      return <Smartphone size={13} />;
    case 'fashion':
      return <Shirt size={13} />;
    case 'watches':
      return <Watch size={13} />;
    case 'beauty':
      return <Sparkles size={13} />;
    case 'home':
      return <Home size={13} />;
    case 'sports-auto':
      return <Car size={13} />;
    case 'other':
    default:
      return <LayoutGrid size={13} />;
  }
}

export function RootLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const searchQuery = useShopStore((state) => state.searchQuery);
  const selectedCategory = useShopStore((state) => state.selectedCategory);
  const setSearchQuery = useShopStore((state) => state.setSearchQuery);
  const setSelectedCategory = useShopStore((state) => state.setSelectedCategory);
  const cartItems = useShopStore((state) => state.cartItems);
  const wishlistIds = useShopStore((state) => state.wishlistIds);
  const compareIds = useShopStore((state) => state.compareIds);
  const ordersCount = useShopStore((state) => state.orders.length);
  const authSession = useShopStore((state) => state.authSession);
  const storeSettings = useShopStore((state) => state.storeSettings);

  const [draftSearch, setDraftSearch] = useState<string>(searchQuery);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [collapsedGroups, setCollapsedGroups] = useState<
    Partial<Record<CategoryGroupId, boolean>>
  >({});

  const categoriesQuery = useCategoriesQuery();
  const currentUserQuery = useCurrentUserQuery();
  const currentUser = currentUserQuery.data;

  const groupedCategories = useMemo(() => {
    const raw = categoriesQuery.data ?? [];
    const bySlug = new Map<string, CategoryItem>(
      raw.map((cat) => [cat.slug, cat])
    );
    const usedSlugs = new Set<string>();
    const needle = categoryFilter.trim().toLowerCase();

    const matchesNeedle = (cat: CategoryItem): boolean => {
      if (!needle) return true;
      const thLabel = getCategoryThaiLabel(cat.slug, cat.name).toLowerCase();
      return (
        cat.name.toLowerCase().includes(needle) ||
        cat.slug.toLowerCase().includes(needle) ||
        thLabel.includes(needle)
      );
    };

    const groups: {
      id: CategoryGroupId;
      labelTh: string;
      items: CategoryItem[];
    }[] = [];

    for (const def of CATEGORY_GROUPS) {
      const items: CategoryItem[] = [];
      for (const slug of def.slugs) {
        const found = bySlug.get(slug);
        if (found) {
          usedSlugs.add(slug);
          if (matchesNeedle(found)) {
            items.push(found);
          }
        }
      }
      if (items.length > 0) {
        groups.push({ id: def.id, labelTh: def.labelTh, items });
      }
    }

    const leftovers = raw.filter(
      (cat) => !usedSlugs.has(cat.slug) && matchesNeedle(cat)
    );
    if (leftovers.length > 0) {
      groups.push({ id: 'other', labelTh: 'หมวดอื่นๆ', items: leftovers });
    }

    return groups;
  }, [categoriesQuery.data, categoryFilter]);

  const toggleGroupCollapse = (id: CategoryGroupId) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    setDraftSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const handleSelectCategory = (slug: string) => {
    setSelectedCategory(slug);
    setDrawerOpen(false);
    setCategoryFilter('');
    if (location.pathname !== '/') {
      navigate('/');
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const totalCartQty = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalCollectionCount = totalCartQty + wishlistIds.length;

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearchQuery(draftSearch.trim());
    if (location.pathname !== '/') {
      navigate('/');
    }
  };

  const handleClearSearch = () => {
    setDraftSearch('');
    setSearchQuery('');
  };

  const handleBrandClick = () => {
    setDraftSearch('');
    setSearchQuery('');
    setSelectedCategory('all');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? 'bg-[#F9A8D4]/15 text-[#F9A8D4]'
        : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[10px] font-medium whitespace-nowrap transition ${
      isActive ? 'text-[#F9A8D4]' : 'text-zinc-500'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#0D0C0F] text-[#F5F3F7]">
      {storeSettings.announcementText && (
        <div className="no-print border-b border-[#F9A8D4]/25 bg-[#F9A8D4]/15 px-4 py-1.5 text-center text-xs font-medium text-[#FBCFE8]">
          {storeSettings.announcementText}
        </div>
      )}

      {/* Minimal Single-Bar Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0D0C0F]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap sm:gap-5">
            {/* Hamburger Menu Button (3 ขีด -> หมวดหมู่สินค้า) */}
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="เปิดเมนูหมวดหมู่สินค้า"
                aria-expanded={drawerOpen}
                className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition ${
                  drawerOpen || selectedCategory !== 'all'
                    ? 'border-[#F9A8D4]/60 bg-[#F9A8D4]/15 text-[#F9A8D4]'
                    : 'border-white/[0.1] bg-[#16141A] text-zinc-300 hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]'
                }`}
              >
                <Menu size={18} />
                {selectedCategory !== 'all' && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#F9A8D4]" />
                )}
              </button>

              {/* Simple Brand Wordmark */}
              <Link
                to="/"
                onClick={handleBrandClick}
                className="flex shrink-0 items-center gap-2 text-white transition hover:opacity-90"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F9A8D4] text-[#0D0C0F]">
                  <ShoppingBag size={17} strokeWidth={2.2} />
                </span>
                <span className="text-lg font-semibold tracking-tight">
                  {storeSettings.storeName.toLowerCase() === 'shopix' ? (
                    <>
                      Shop<span className="text-[#F9A8D4]">ix</span>
                    </>
                  ) : (
                    storeSettings.storeName
                  )}
                </span>
              </Link>
            </div>

            {/* Clean Search Input */}
            <form
              onSubmit={handleSearchSubmit}
              className="order-3 flex w-full items-center rounded-xl border border-white/[0.1] bg-[#16141A] px-3 py-1.5 transition focus-within:border-[#F9A8D4]/60 sm:order-2 sm:max-w-xs sm:flex-1 xl:max-w-sm"
            >
              <Search size={16} className="shrink-0 text-zinc-500" />
              <input
                type="text"
                value={draftSearch}
                onChange={(event) => setDraftSearch(event.target.value)}
                placeholder="ค้นหาสินค้า..."
                className="w-full bg-transparent px-2.5 py-1 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
              {draftSearch && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="ล้างคำค้นหา"
                  className="cursor-pointer rounded-md p-1 text-zinc-500 hover:text-zinc-200"
                >
                  <X size={14} />
                </button>
              )}
            </form>

            {/* Quiet Navigation */}
            <nav
              aria-label="เมนูหลัก"
              className="order-2 ml-auto flex items-center gap-1 sm:order-3"
            >
              <div className="hidden items-center gap-1 lg:flex">
                <NavLink to="/" end className={navLinkClass}>
                  หน้าหลัก
                </NavLink>
                <NavLink to="/flash-sale" className={navLinkClass}>
                  Flash Sale
                </NavLink>
                <NavLink to="/compare" className={navLinkClass}>
                  เปรียบเทียบ
                  {compareIds.length > 0 && (
                    <span className="ml-0.5 text-xs text-[#F9A8D4]">
                      ({compareIds.length})
                    </span>
                  )}
                </NavLink>
                <NavLink to="/orders" className={navLinkClass}>
                  ประวัติสั่งซื้อ
                  {ordersCount > 0 && (
                    <span className="ml-0.5 text-xs text-[#F9A8D4]">
                      ({ordersCount})
                    </span>
                  )}
                </NavLink>
                <NavLink to="/about" className={navLinkClass}>
                  เกี่ยวกับเรา
                </NavLink>
              </div>

              <NavLink
                to="/collection"
                aria-label="รถเข็นและคอลเลกชัน"
                className={({ isActive }) =>
                  `relative ml-1 flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'border-[#F9A8D4] bg-[#F9A8D4] text-[#0D0C0F]'
                      : 'border-white/[0.1] bg-[#16141A] text-zinc-200 hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <ShoppingCart size={16} />
                    <span className="hidden sm:inline">รถเข็น</span>
                    {totalCartQty > 0 && (
                      <span
                        className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-semibold ${
                          isActive
                            ? 'bg-[#0D0C0F] text-[#F9A8D4]'
                            : 'bg-[#F9A8D4] text-[#0D0C0F]'
                        }`}
                      >
                        {totalCartQty > 99 ? '99+' : totalCartQty}
                      </span>
                    )}
                  </>
                )}
              </NavLink>

              <NavLink
                to="/login"
                aria-label={authSession ? 'บัญชีของฉัน' : 'เข้าสู่ระบบ'}
                className={({ isActive }) =>
                  `ml-1 flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'border-[#F9A8D4] bg-[#F9A8D4] text-[#0D0C0F]'
                      : authSession
                        ? 'border-[#F9A8D4]/45 bg-[#F9A8D4]/12 text-[#F9A8D4] hover:border-[#F9A8D4]'
                        : 'border-white/[0.1] bg-[#16141A] text-zinc-200 hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]'
                  }`
                }
              >
                {({ isActive }) =>
                  authSession ? (
                    <>
                      {currentUser?.image ? (
                        <img
                          src={currentUser.image}
                          alt={currentUser.firstName}
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                            isActive
                              ? 'bg-[#0D0C0F] text-[#F9A8D4]'
                              : 'bg-[#F9A8D4] text-[#0D0C0F]'
                          }`}
                        >
                          {(currentUser?.firstName || authSession.username || 'U')
                            .charAt(0)
                            .toUpperCase()}
                        </span>
                      )}
                      <span className="hidden max-w-[76px] truncate sm:inline">
                        {currentUser?.firstName ?? authSession.username ?? 'บัญชี'}
                      </span>
                    </>
                  ) : (
                    <>
                      <LogIn size={15} />
                      <span className="hidden sm:inline">เข้าสู่ระบบ</span>
                    </>
                  )
                }
              </NavLink>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-24 sm:pb-14">
        <Outlet />
      </main>

      {/* Minimal Footer */}
      <footer className="hidden border-t border-white/[0.07] bg-[#0D0C0F] text-zinc-500 sm:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-zinc-200">
              Shop<span className="text-[#F9A8D4]">ix</span>
            </span>
            <span>•</span>
            <span>CS240 Frontend Development (React 19 + Router v7 + Zustand + TanStack Query)</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/" className="hover:text-[#F9A8D4]">
              หน้าหลัก
            </Link>
            <Link to="/flash-sale" className="hover:text-[#F9A8D4]">
              Flash Sale
            </Link>
            <Link to="/vouchers" className="hover:text-[#F9A8D4]">
              โค้ดส่วนลด
            </Link>
            <Link to="/collection" className="hover:text-[#F9A8D4]">
              คอลเลกชัน
            </Link>
            <Link to="/compare" className="hover:text-[#F9A8D4]">
              เปรียบเทียบ
            </Link>
            <Link to="/orders" className="hover:text-[#F9A8D4]">
              ประวัติสั่งซื้อ
            </Link>
            <Link to="/about" className="hover:text-[#F9A8D4]">
              เกี่ยวกับเรา
            </Link>
            <Link to="/admin" className="text-zinc-400 hover:text-[#F9A8D4]">
              แอดมิน
            </Link>
          </div>
        </div>
      </footer>

      {/* Clean Mobile Bottom Nav */}
      <nav
        aria-label="เมนูมือถือ"
        className="fixed right-0 bottom-0 left-0 z-40 flex border-t border-white/[0.08] bg-[#0D0C0F]/95 backdrop-blur-md lg:hidden"
      >
        <NavLink to="/" end className={mobileNavClass}>
          <Home size={18} />
          <span>หน้าหลัก</span>
        </NavLink>
        <NavLink to="/flash-sale" className={mobileNavClass}>
          <Flame size={18} />
          <span>Flash</span>
        </NavLink>
        <NavLink to="/compare" className={mobileNavClass}>
          <div className="relative">
            <Scale size={18} />
            {compareIds.length > 0 && (
              <span className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F9A8D4] px-1 text-[9px] font-bold text-[#0D0C0F]">
                {compareIds.length}
              </span>
            )}
          </div>
          <span>เทียบ</span>
        </NavLink>
        <NavLink to="/collection" className={mobileNavClass}>
          <div className="relative">
            <Heart size={18} />
            {totalCollectionCount > 0 && (
              <span className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F9A8D4] px-1 text-[9px] font-bold text-[#0D0C0F]">
                {totalCollectionCount > 99 ? '99+' : totalCollectionCount}
              </span>
            )}
          </div>
          <span>รถเข็น</span>
        </NavLink>
        <NavLink to="/orders" className={mobileNavClass}>
          <div className="relative">
            <ClipboardList size={18} />
            {ordersCount > 0 && (
              <span className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F9A8D4] px-1 text-[9px] font-bold text-[#0D0C0F]">
                {ordersCount}
              </span>
            )}
          </div>
          <span>ประวัติ</span>
        </NavLink>
        <NavLink to="/about" className={mobileNavClass}>
          <Info size={18} />
          <span>ทีมงาน</span>
        </NavLink>
      </nav>

      {/* Slide-out Category Drawer (3 ขีด) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/70 backdrop-blur-xs"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setDrawerOpen(false);
            }
          }}
        >
          <aside
            aria-label="หมวดหมู่สินค้าทั้งหมด"
            className="animate-drawer-in flex h-full w-72 max-w-[85vw] flex-col border-r border-white/[0.08] bg-[#121015] shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div className="flex items-center gap-2">
                <LayoutGrid size={17} className="text-[#F9A8D4]" />
                <h2 className="text-sm font-semibold text-white">
                  หมวดหมู่สินค้า
                </h2>
                {categoriesQuery.data && (
                  <span className="rounded-full bg-[#F9A8D4]/15 px-2 py-0.5 text-[11px] font-medium text-[#F9A8D4]">
                    {categoriesQuery.data.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="ปิดเมนูหมวดหมู่"
                className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {/* Category Search Filter */}
            <div className="border-b border-white/[0.06] px-4 py-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-1.5 focus-within:border-[#F9A8D4]/60">
                <Search size={14} className="shrink-0 text-zinc-500" />
                <input
                  type="text"
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  placeholder="ค้นหาหมวดหมู่..."
                  className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
                {categoryFilter && (
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('')}
                    aria-label="ล้างคำค้นหาหมวดหมู่"
                    className="cursor-pointer text-zinc-500 hover:text-zinc-200"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Category Items List (Grouped Accordion) */}
            <div className="drawer-scroll flex-1 space-y-3 overflow-y-auto px-3 py-3">
              {!categoryFilter.trim() && (
                <button
                  type="button"
                  onClick={() => handleSelectCategory('all')}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition ${
                    selectedCategory === 'all' && !searchQuery
                      ? 'bg-[#F9A8D4] font-semibold text-[#0D0C0F]'
                      : 'border border-white/[0.06] bg-[#18151D] text-zinc-200 hover:border-[#F9A8D4]/40 hover:text-white'
                  }`}
                >
                  <span>ทั้งหมด (สินค้าทุกรายการ)</span>
                  {selectedCategory === 'all' && !searchQuery && (
                    <Check size={14} />
                  )}
                </button>
              )}

              {categoriesQuery.isLoading ? (
                <div className="space-y-2 px-1 pt-2">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="skeleton h-9 w-full rounded-xl bg-[#1F1C24]"
                    />
                  ))}
                </div>
              ) : categoriesQuery.isError ? (
                <div className="pt-2">
                  <ErrorState
                    compact
                    title="โหลดหมวดหมู่ไม่สำเร็จ"
                    message={categoriesQuery.error.message}
                    onRetry={() => {
                      void categoriesQuery.refetch();
                    }}
                  />
                </div>
              ) : groupedCategories.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-zinc-500">
                  ไม่พบหมวดหมู่ที่ค้นหา
                </p>
              ) : (
                groupedCategories.map((group) => {
                  const isSearching = categoryFilter.trim().length > 0;
                  const hasSelectedChild = group.items.some(
                    (c) => c.slug === selectedCategory
                  );
                  const isCollapsed =
                    !isSearching &&
                    !hasSelectedChild &&
                    Boolean(collapsedGroups[group.id]);

                  return (
                    <div
                      key={group.id}
                      className="rounded-2xl border border-white/[0.06] bg-[#16131B]/70 p-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleGroupCollapse(group.id)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-white/[0.04]"
                      >
                        <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wide text-[#F9A8D4]">
                          <GroupIcon id={group.id} />
                          <span>{group.labelTh}</span>
                          <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                            {group.items.length}
                          </span>
                        </span>
                        <ChevronDown
                          size={14}
                          className={`text-zinc-500 transition-transform duration-200 ${
                            isCollapsed ? '-rotate-90' : ''
                          }`}
                        />
                      </button>

                      {!isCollapsed && (
                        <div className="mt-1 space-y-0.5">
                          {group.items.map((cat) => {
                            const isActive = selectedCategory === cat.slug;
                            const thLabel = getCategoryThaiLabel(
                              cat.slug,
                              cat.name
                            );
                            return (
                              <button
                                key={cat.slug}
                                type="button"
                                onClick={() => handleSelectCategory(cat.slug)}
                                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                                  isActive
                                    ? 'bg-[#F9A8D4] font-semibold text-[#0D0C0F]'
                                    : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white'
                                }`}
                              >
                                <span className="min-w-0 truncate">
                                  {thLabel}
                                  {thLabel !== cat.name && (
                                    <span
                                      className={`ml-1.5 text-[10px] ${
                                        isActive
                                          ? 'text-[#0D0C0F]/70'
                                          : 'text-zinc-500'
                                      }`}
                                    >
                                      {cat.name}
                                    </span>
                                  )}
                                </span>
                                {isActive && <Check size={13} className="shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}

      <ToastBanner />
      <ScrollRestoration />
    </div>
  );
}
