import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ClipboardList,
  Eye,
  EyeOff,
  Heart,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingCart,
  Ticket,
  User,
  UserPlus,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorState } from '../components/common/ErrorState';
import {
  useCurrentUserQuery,
  useLoginMutation,
  useRegisterMutation,
} from '../hooks/useAuthQuery';
import { useShopStore } from '../store/useShopStore';

type AuthMode = 'login' | 'register';

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,24}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : null;

  const authSession = useShopStore((state) => state.authSession);
  const logout = useShopStore((state) => state.logout);
  const cartCount = useShopStore((state) =>
    state.cartItems.reduce((sum, item) => sum + item.quantity, 0)
  );
  const wishlistCount = useShopStore((state) => state.wishlistIds.length);
  const vouchersCount = useShopStore((state) => state.claimedVoucherCodes.length);
  const ordersCount = useShopStore((state) => state.orders.length);

  const loginMutation = useLoginMutation();
  const registerMutation = useRegisterMutation();
  const userQuery = useCurrentUserQuery();

  const [mode, setMode] = useState<AuthMode>('login');

  // Login form state (starts empty — user creates/enters own credentials)
  const [loginUsername, setLoginUsername] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);

  // Register form state
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [regUsername, setRegUsername] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regAddress, setRegAddress] = useState<string>('');
  const [regPassword, setRegPassword] = useState<string>('');
  const [regConfirmPassword, setRegConfirmPassword] = useState<string>('');
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);
  const [formValidationError, setFormValidationError] = useState<string | null>(
    null
  );

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFormValidationError(null);
    loginMutation.reset();
    registerMutation.reset();
  };

  const handleLoginSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormValidationError(null);
    const trimmedUser = loginUsername.trim();
    if (!trimmedUser || !loginPassword) {
      setFormValidationError('กรุณากรอกชื่อผู้ใช้และรหัสผ่านให้ครบ');
      return;
    }
    loginMutation.mutate(
      { username: trimmedUser, password: loginPassword },
      {
        onSuccess: () => {
          setRegPassword('');
          setRegConfirmPassword('');
          setMode('login');
          if (safeRedirect) {
            navigate(safeRedirect, { replace: true });
          }
        },
      }
    );
  };

  const handleRegisterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormValidationError(null);

    const cleanFirst = firstName.trim();
    const cleanUser = regUsername.trim();
    const cleanEmail = regEmail.trim();

    if (!cleanFirst) {
      setFormValidationError('กรุณากรอกชื่อจริง');
      return;
    }
    if (!USERNAME_PATTERN.test(cleanUser)) {
      setFormValidationError(
        'ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษ ตัวเลข หรือ _ ความยาว 3–24 ตัวอักษร'
      );
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setFormValidationError('รูปแบบอีเมลไม่ถูกต้อง');
      return;
    }
    if (regPassword.length < 6) {
      setFormValidationError('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setFormValidationError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    registerMutation.mutate(
      {
        firstName: cleanFirst,
        lastName: lastName.trim(),
        username: cleanUser,
        email: cleanEmail,
        password: regPassword,
        phone: regPhone.trim(),
        address: regAddress.trim(),
      },
      {
        onSuccess: () => {
          setRegPassword('');
          setRegConfirmPassword('');
          setMode('login');
          if (safeRedirect) {
            navigate(safeRedirect, { replace: true });
          }
        },
      }
    );
  };

  const handleLogout = () => {
    logout();
    setMode('login');
    setLoginPassword('');
    setRegPassword('');
    setRegConfirmPassword('');
    setFormValidationError(null);
    loginMutation.reset();
    registerMutation.reset();
  };

  // Logged-in Member Profile View
  if (authSession) {
    const profile = userQuery.data;
    const fullName = profile
      ? [profile.firstName, profile.lastName].filter(Boolean).join(' ')
      : '';
    const avatarInitial = (
      profile?.firstName ||
      profile?.username ||
      'U'
    )
      .charAt(0)
      .toUpperCase();
    const formattedAddress = profile
      ? [
          profile.address.address,
          profile.address.city,
          profile.address.state,
          profile.address.postalCode,
        ]
          .filter(Boolean)
          .join(', ')
      : '';

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-[#F9A8D4]"
          >
            <ArrowLeft size={14} />
            กลับหน้าหลัก
          </Link>
        </div>

        {userQuery.isLoading ? (
          <div className="space-y-4 rounded-3xl border border-white/[0.08] bg-[#151318] p-8">
            <div className="flex items-center gap-4">
              <div className="skeleton h-20 w-20 rounded-full bg-[#1F1C24]" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-5 w-48 bg-[#1F1C24]" />
                <div className="skeleton h-3.5 w-32 bg-[#1F1C24]" />
              </div>
            </div>
            <div className="skeleton h-24 w-full rounded-2xl bg-[#1F1C24]" />
          </div>
        ) : userQuery.isError || !profile ? (
          <div className="space-y-4">
            <ErrorState
              title="ไม่สามารถโหลดข้อมูลบัญชีผู้ใช้ได้"
              message={
                userQuery.error?.message ??
                'เซสชันอาจหมดอายุ กรุณาลองใหม่หรือเข้าสู่ระบบอีกครั้ง'
              }
              onRetry={() => {
                void userQuery.refetch();
              }}
            />
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-medium text-zinc-300 hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
              >
                <LogOut size={14} />
                ออกจากระบบและล็อกอินใหม่
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Profile Hero Card */}
            <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  {profile.image ? (
                    <img
                      src={profile.image}
                      alt={fullName}
                      className="h-20 w-20 rounded-full border-2 border-[#F9A8D4]/70 bg-[#0D0C0F] object-cover ring-4 ring-[#F9A8D4]/12"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#F9A8D4] text-2xl font-bold text-[#0D0C0F] ring-4 ring-[#F9A8D4]/20">
                      {avatarInitial}
                    </div>
                  )}
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                      <ShieldCheck size={12} />
                      เข้าสู่ระบบสมาชิก Shopix แล้ว
                    </span>
                    <h1 className="mt-1.5 text-xl font-semibold text-white sm:text-2xl">
                      {fullName || profile.username}
                    </h1>
                    <p className="text-xs text-zinc-400">
                      @{profile.username} • Member ID #{profile.id}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0D0C0F] px-4 py-2 text-xs font-medium text-zinc-300 transition hover:border-rose-400/50 hover:text-rose-400"
                >
                  <LogOut size={14} />
                  ออกจากระบบ
                </button>
              </div>

              {/* Account Stats */}
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Link
                  to="/collection"
                  className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5 transition hover:border-[#F9A8D4]/40"
                >
                  <ShoppingCart size={15} className="text-[#F9A8D4]" />
                  <p className="mt-2 text-lg font-semibold text-white">
                    {cartCount}
                  </p>
                  <p className="text-[11px] text-zinc-500">สินค้าในรถเข็น</p>
                </Link>
                <Link
                  to="/collection"
                  className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5 transition hover:border-[#F9A8D4]/40"
                >
                  <Heart size={15} className="text-[#F9A8D4]" />
                  <p className="mt-2 text-lg font-semibold text-white">
                    {wishlistCount}
                  </p>
                  <p className="text-[11px] text-zinc-500">รายการที่ถูกใจ</p>
                </Link>
                <Link
                  to="/vouchers"
                  className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5 transition hover:border-[#F9A8D4]/40"
                >
                  <Ticket size={15} className="text-[#F9A8D4]" />
                  <p className="mt-2 text-lg font-semibold text-white">
                    {vouchersCount}
                  </p>
                  <p className="text-[11px] text-zinc-500">โค้ดที่เก็บไว้</p>
                </Link>
                <Link
                  to="/orders"
                  className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5 transition hover:border-[#F9A8D4]/40"
                >
                  <ClipboardList size={15} className="text-[#F9A8D4]" />
                  <p className="mt-2 text-lg font-semibold text-white">
                    {ordersCount}
                  </p>
                  <p className="text-[11px] text-zinc-500">ประวัติสั่งซื้อ</p>
                </Link>
              </div>
            </section>

            {/* Contact & Auto-fill Shipping Info */}
            <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-4">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    ข้อมูลบัญชีและที่อยู่จัดส่งเริ่มต้น
                  </h2>
                  <p className="text-xs text-zinc-400">
                    นำไปเติมอัตโนมัติในหน้าชำระเงินเมื่อกดสั่งซื้อสินค้า
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/checkout')}
                  className="cursor-pointer rounded-xl bg-[#F9A8D4] px-3.5 py-1.5 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                >
                  ไปหน้าชำระเงิน
                </button>
              </div>

              <dl className="mt-4 space-y-3 text-xs">
                <div className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-[#0D0C0F] px-4 py-3">
                  <Mail size={15} className="mt-0.5 shrink-0 text-[#F9A8D4]" />
                  <div>
                    <dt className="text-zinc-500">อีเมล</dt>
                    <dd className="mt-0.5 font-medium text-zinc-200">
                      {profile.email || 'ไม่ได้ระบุ'}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-[#0D0C0F] px-4 py-3">
                  <Phone size={15} className="mt-0.5 shrink-0 text-[#F9A8D4]" />
                  <div>
                    <dt className="text-zinc-500">เบอร์โทรศัพท์</dt>
                    <dd className="mt-0.5 font-medium text-zinc-200">
                      {profile.phone || 'ไม่ได้ระบุ'}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-[#0D0C0F] px-4 py-3">
                  <MapPin size={15} className="mt-0.5 shrink-0 text-[#F9A8D4]" />
                  <div>
                    <dt className="text-zinc-500">ที่อยู่จัดส่ง</dt>
                    <dd className="mt-0.5 font-medium text-zinc-200">
                      {formattedAddress || 'ยังไม่ได้ระบุ (กรอกเพิ่มเติมได้ในหน้าชำระเงิน)'}
                    </dd>
                  </div>
                </div>
              </dl>
            </section>
          </>
        )}
      </div>
    );
  }

  const activeError =
    formValidationError ??
    (mode === 'login'
      ? loginMutation.error?.message
      : registerMutation.error?.message) ??
    null;

  // Guest Login & Self-Registration View
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-[#F9A8D4]"
        >
          <ArrowLeft size={14} />
          กลับหน้าหลัก
        </Link>
      </div>

      <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6 sm:p-8">
        {safeRedirect === '/checkout' && (
          <div className="mb-5 flex items-center gap-2 rounded-2xl border border-[#F9A8D4]/30 bg-[#F9A8D4]/10 px-4 py-3 text-xs text-[#FBCFE8]">
            <ShieldCheck size={16} className="shrink-0 text-[#F9A8D4]" />
            <span>
              กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อนสั่งซื้อ — เมื่อเสร็จแล้วระบบจะพากลับไปหน้าชำระเงินอัตโนมัติ
            </span>
          </div>
        )}

        {/* Mode Switcher: Login vs Register */}
        <div className="grid grid-cols-2 rounded-2xl border border-white/[0.08] bg-[#0D0C0F] p-1">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              mode === 'login'
                ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <LogIn size={14} />
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
              mode === 'register'
                ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <UserPlus size={14} />
            สมัครสมาชิก
          </button>
        </div>

        {/* LOGIN FORM */}
        {mode === 'login' ? (
          <div key="mode-login" className="animate-member-in mt-6">
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold text-white">
                เข้าสู่ระบบ <span className="text-[#F9A8D4]">Shopix</span>
              </h1>
              <p className="text-xs text-zinc-400">
                กรอกชื่อผู้ใช้และรหัสผ่านของคุณเพื่อเข้าสู่ระบบและสั่งซื้อสินค้า
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <label className="block space-y-1.5 text-xs">
                <span className="text-zinc-400">ชื่อผู้ใช้ (Username)</span>
                <div className="flex items-center rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 focus-within:border-[#F9A8D4]/60">
                  <User size={15} className="shrink-0 text-zinc-500" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(event) => setLoginUsername(event.target.value)}
                    placeholder="กรอกชื่อผู้ใช้ของคุณ"
                    className="w-full bg-transparent px-2.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                  />
                </div>
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="text-zinc-400">รหัสผ่าน (Password)</span>
                <div className="flex items-center rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 focus-within:border-[#F9A8D4]/60">
                  <ShieldCheck size={15} className="shrink-0 text-zinc-500" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(event) => setLoginPassword(event.target.value)}
                    placeholder="กรอกรหัสผ่าน"
                    className="w-full bg-transparent px-2.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={
                      showLoginPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'
                    }
                    className="cursor-pointer p-1 text-zinc-500 hover:text-zinc-200"
                  >
                    {showLoginPassword ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}
                  </button>
                </div>
              </label>

              {activeError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{activeError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loginMutation.isPending}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F9A8D4] text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LogIn size={16} />
                {loginMutation.isPending ? 'กำลังตรวจสอบบัญชี...' : 'เข้าสู่ระบบ'}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-zinc-400">
              ยังไม่มีบัญชีผู้ใช้?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="cursor-pointer font-semibold text-[#F9A8D4] hover:underline"
              >
                สมัครสมาชิกสร้างรหัสเอง
              </button>
            </p>
          </div>
        ) : (
          /* SELF-REGISTRATION FORM */
          <div key="mode-register" className="animate-member-in mt-6">
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold text-white">
                สร้างบัญชี <span className="text-[#F9A8D4]">Shopix</span>
              </h1>
              <p className="text-xs text-zinc-400">
                ตั้งชื่อผู้ใช้และรหัสผ่านของคุณเอง (เข้ารหัส SHA-256) เพื่อใช้เข้าสู่ระบบและสั่งซื้อสินค้า
              </p>
            </div>

            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-400">ชื่อจริง *</span>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    placeholder="เช่น พศวัตริ์"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-400">นามสกุล</span>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    placeholder="เช่น อัศวพลโยธินกุล"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-400">ชื่อผู้ใช้ (Username) *</span>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={regUsername}
                    onChange={(event) => setRegUsername(event.target.value)}
                    placeholder="a-z, 0-9, _ (3–24 ตัว)"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-400">อีเมล *</span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={regEmail}
                    onChange={(event) => setRegEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-400">รหัสผ่าน (อย่างน้อย 6 ตัว) *</span>
                  <div className="flex items-center rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 focus-within:border-[#F9A8D4]/60">
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(event) => setRegPassword(event.target.value)}
                      placeholder="ตั้งรหัสผ่าน"
                      className="w-full bg-transparent py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={
                        showRegPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'
                      }
                      className="cursor-pointer p-1 text-zinc-500 hover:text-zinc-200"
                    >
                      {showRegPassword ? (
                        <EyeOff size={15} />
                      ) : (
                        <Eye size={15} />
                      )}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-400">ยืนยันรหัสผ่าน *</span>
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regConfirmPassword}
                    onChange={(event) =>
                      setRegConfirmPassword(event.target.value)
                    }
                    placeholder="กรอกรหัสผ่านอีกครั้ง"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">เบอร์โทรศัพท์ (สำหรับจัดส่ง)</span>
                <input
                  type="text"
                  value={regPhone}
                  onChange={(event) => setRegPhone(event.target.value)}
                  placeholder="เช่น 081-234-5678"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">ที่อยู่จัดส่ง (เติมอัตโนมัติตอนจ่ายเงิน)</span>
                <textarea
                  rows={2}
                  value={regAddress}
                  onChange={(event) => setRegAddress(event.target.value)}
                  placeholder="บ้านเลขที่ ถนน ตำบล/แขวง จังหวัด รหัสไปรษณีย์"
                  className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              {activeError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{activeError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={registerMutation.isPending}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F9A8D4] text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <UserPlus size={16} />
                {registerMutation.isPending
                  ? 'กำลังสร้างบัญชี...'
                  : 'สร้างบัญชีและเข้าสู่ระบบ'}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-zinc-400">
              มีบัญชีอยู่แล้ว?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="cursor-pointer font-semibold text-[#F9A8D4] hover:underline"
              >
                กลับไปเข้าสู่ระบบ
              </button>
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
