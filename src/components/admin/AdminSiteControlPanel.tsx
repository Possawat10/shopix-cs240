import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  MessageSquare,
  Pencil,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { hashPassword } from '../../api/authApi';
import { useShopStore } from '../../store/useShopStore';
import type { RegisteredAccount } from '../../types/auth';
import type { Product } from '../../types/product';
import type { UserProductReview } from '../../types/store';

interface AdminSiteControlPanelProps {
  productMap: Map<number, Product>;
}

interface MemberEditDraft {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  newPassword: string;
}

interface ReviewEditDraft {
  id: string;
  rating: number;
  comment: string;
}

export function AdminSiteControlPanel({
  productMap,
}: AdminSiteControlPanelProps) {
  const storeSettings = useShopStore((state) => state.storeSettings);
  const updateStoreSettings = useShopStore(
    (state) => state.updateStoreSettings
  );
  const resetStoreSettings = useShopStore((state) => state.resetStoreSettings);

  const userReviews = useShopStore((state) => state.userReviews);
  const updateUserReview = useShopStore((state) => state.updateUserReview);
  const removeUserReview = useShopStore((state) => state.removeUserReview);

  const registeredAccounts = useShopStore((state) => state.registeredAccounts);
  const updateRegisteredAccount = useShopStore(
    (state) => state.updateRegisteredAccount
  );
  const removeRegisteredAccount = useShopStore(
    (state) => state.removeRegisteredAccount
  );

  // Storefront settings draft synced with store (supports cross-tab updates too)
  const [storeName, setStoreName] = useState<string>(storeSettings.storeName);
  const [announcementText, setAnnouncementText] = useState<string>(
    storeSettings.announcementText
  );
  const [heroBadge, setHeroBadge] = useState<string>(storeSettings.heroBadge);
  const [heroTitle, setHeroTitle] = useState<string>(storeSettings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState<string>(
    storeSettings.heroSubtitle
  );
  const [freeShippingMin, setFreeShippingMin] = useState<string>(
    String(storeSettings.freeShippingMinThb)
  );
  const [standardShipping, setStandardShipping] = useState<string>(
    String(storeSettings.standardShippingThb)
  );

  useEffect(() => {
    setStoreName(storeSettings.storeName);
    setAnnouncementText(storeSettings.announcementText);
    setHeroBadge(storeSettings.heroBadge);
    setHeroTitle(storeSettings.heroTitle);
    setHeroSubtitle(storeSettings.heroSubtitle);
    setFreeShippingMin(String(storeSettings.freeShippingMinThb));
    setStandardShipping(String(storeSettings.standardShippingThb));
  }, [storeSettings]);

  const [editingMember, setEditingMember] = useState<MemberEditDraft | null>(
    null
  );
  const [editingReview, setEditingReview] = useState<ReviewEditDraft | null>(
    null
  );

  const handleSaveSettings = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateStoreSettings({
      storeName: storeName.trim() || 'Shopix',
      announcementText: announcementText.trim(),
      heroBadge: heroBadge.trim(),
      heroTitle: heroTitle.trim() || storeSettings.heroTitle,
      heroSubtitle: heroSubtitle.trim() || storeSettings.heroSubtitle,
      freeShippingMinThb: Math.max(0, Number(freeShippingMin) || 0),
      standardShippingThb: Math.max(0, Number(standardShipping) || 0),
    });
  };

  const openMemberEdit = (acc: RegisteredAccount) => {
    setEditingMember({
      id: acc.id,
      username: acc.username,
      firstName: acc.firstName,
      lastName: acc.lastName,
      email: acc.email,
      phone: acc.phone,
      address: acc.address,
      newPassword: '',
    });
  };

  const handleSaveMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingMember) return;
    const patch: {
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      address: string;
      passwordHash?: string;
    } = {
      firstName: editingMember.firstName.trim() || editingMember.username,
      lastName: editingMember.lastName.trim(),
      email: editingMember.email.trim(),
      phone: editingMember.phone.trim(),
      address: editingMember.address.trim(),
    };
    if (editingMember.newPassword.trim()) {
      patch.passwordHash = await hashPassword(editingMember.newPassword.trim());
    }
    updateRegisteredAccount(editingMember.id, patch);
    setEditingMember(null);
  };

  const openReviewEdit = (rev: UserProductReview) => {
    setEditingReview({
      id: rev.id,
      rating: rev.rating,
      comment: rev.comment,
    });
  };

  const handleSaveReview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingReview) return;
    updateUserReview(editingReview.id, {
      rating: editingReview.rating,
      comment: editingReview.comment,
    });
    setEditingReview(null);
  };

  return (
    <div className="space-y-6">
      {/* 1. Storefront Settings Editor */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <SlidersHorizontal size={16} className="text-[#F9A8D4]" />
              ตั้งค่าหน้าร้าน ข้อความ Hero และค่าจัดส่ง
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              แก้ไขชื่อร้าน แถบประกาศด้านบน ข้อความหน้าแรก และเงื่อนไขส่งฟรี — อัปเดตสดบนแท็บลูกค้าทันที
            </p>
          </div>
          <button
            type="button"
            onClick={resetStoreSettings}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0D0C0F] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-amber-400/50 hover:text-amber-300"
          >
            <RotateCcw size={13} />
            คืนค่าเริ่มต้น
          </button>
        </div>

        <form
          onSubmit={handleSaveSettings}
          className="mt-4 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-zinc-400">ชื่อแบรนด์ร้านค้า</span>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Shopix"
                className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-zinc-400">
                แถบประกาศด้านบนสุด (เว้นว่างเพื่อซ่อน)
              </span>
              <input
                type="text"
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="เช่น โปร 12.12 ลดแรงทั้งร้าน + ส่งฟรีวันนี้!"
                className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-zinc-400">
              ข้อความป้ายโปรโมชันบน Hero (เว้นว่างเพื่อแสดงตามยอดส่งฟรีอัตโนมัติ)
            </span>
            <input
              type="text"
              value={heroBadge}
              onChange={(e) => setHeroBadge(e.target.value)}
              placeholder="เว้นว่าง = แสดงยอดส่งฟรี + โค้ดแรกอัตโนมัติ"
              className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-zinc-400">พาดหัวหลักหน้าแรก (Hero Title)</span>
            <input
              type="text"
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-zinc-400">คำอธิบายหน้าแรก (Hero Subtitle)</span>
            <textarea
              rows={2}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-zinc-400">
                ยอดสั่งซื้อขั้นต่ำส่งฟรี (฿ — ใส่ 0 เพื่อส่งฟรีทุกบิล)
              </span>
              <input
                type="number"
                min={0}
                value={freeShippingMin}
                onChange={(e) => setFreeShippingMin(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-zinc-400">ค่าจัดส่งมาตรฐาน (฿)</span>
              <input
                type="number"
                min={0}
                value={standardShipping}
                onChange={(e) => setStandardShipping(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-5 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
            >
              <Save size={14} />
              บันทึกการตั้งค่าหน้าร้าน
            </button>
          </div>
        </form>
      </section>

      {/* 2. Reviews Moderation & Members Management Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Reviews Moderation */}
        <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <MessageSquare size={16} className="text-[#F9A8D4]" />
              จัดการรีวิวลูกค้า ({userReviews.length})
            </h2>
          </div>

          {userReviews.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              ยังไม่มีรีวิวที่สมาชิกเขียนเข้ามา
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {userReviews.map((rev) => {
                const productTitle =
                  productMap.get(rev.productId)?.title ??
                  `สินค้า #${rev.productId}`;
                const isEditing = editingReview?.id === rev.id;

                return (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#F9A8D4]">
                          {productTitle}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          โดย {rev.authorName} (@{rev.authorUsername})
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openReviewEdit(rev)}
                          aria-label="แก้ไขรีวิว"
                          className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-[#F9A8D4]"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeUserReview(rev.id)}
                          aria-label="ลบรีวิว"
                          className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-rose-400"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {isEditing && editingReview ? (
                      <form
                        onSubmit={handleSaveReview}
                        className="mt-2.5 space-y-2 border-t border-white/[0.06] pt-2.5"
                      >
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() =>
                                setEditingReview({
                                  ...editingReview,
                                  rating: star,
                                })
                              }
                              className="cursor-pointer p-0.5"
                            >
                              <Star
                                size={15}
                                className={
                                  star <= editingReview.rating
                                    ? 'fill-[#F9A8D4] text-[#F9A8D4]'
                                    : 'text-zinc-600'
                                }
                              />
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          required
                          value={editingReview.comment}
                          onChange={(e) =>
                            setEditingReview({
                              ...editingReview,
                              comment: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-white/[0.1] bg-[#151318] px-3 py-1.5 text-xs text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingReview(null)}
                            className="cursor-pointer rounded-lg px-2.5 py-1 text-[11px] text-zinc-400 hover:text-white"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="submit"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#F9A8D4] px-3 py-1 text-[11px] font-semibold text-[#0D0C0F]"
                          >
                            <Check size={12} />
                            บันทึก
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              size={12}
                              className={
                                i < rev.rating
                                  ? 'fill-[#F9A8D4] text-[#F9A8D4]'
                                  : 'text-zinc-700'
                              }
                            />
                          ))}
                        </div>
                        <p className="text-zinc-200">{rev.comment}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Registered Members Management */}
        <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-5">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Users size={16} className="text-[#F9A8D4]" />
              จัดการบัญชีสมาชิก ({registeredAccounts.length})
            </h2>
          </div>

          {registeredAccounts.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              ยังไม่มีสมาชิกที่ลงทะเบียนผ่านหน้า /login
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {registeredAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-white/[0.06] bg-[#0D0C0F] p-3.5 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-white">
                      {acc.firstName} {acc.lastName}{' '}
                      <span className="font-mono text-[11px] font-normal text-[#F9A8D4]">
                        @{acc.username}
                      </span>
                    </p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {acc.email || 'ไม่ระบุอีเมล'}
                      {acc.phone ? ` • ${acc.phone}` : ''}
                    </p>
                    {acc.address && (
                      <p className="line-clamp-1 text-[11px] text-zinc-500">
                        {acc.address}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openMemberEdit(acc)}
                      aria-label={`แก้ไขบัญชี ${acc.username}`}
                      className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-[#F9A8D4]"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRegisteredAccount(acc.id)}
                      aria-label={`ลบบัญชี ${acc.username}`}
                      className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-rose-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Edit Member Modal */}
      {editingMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setEditingMember(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/[0.12] bg-[#151318] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-sm font-semibold text-white">
                แก้ไขบัญชีสมาชิก @{editingMember.username}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                aria-label="ปิดหน้าต่าง"
                className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:text-white"
              >
                <X size={15} />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveMember(e)}
              className="mt-4 space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-400">ชื่อจริง</span>
                  <input
                    type="text"
                    required
                    value={editingMember.firstName}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        firstName: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">นามสกุล</span>
                  <input
                    type="text"
                    value={editingMember.lastName}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        lastName: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-400">อีเมล</span>
                  <input
                    type="email"
                    value={editingMember.email}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        email: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-400">เบอร์โทร</span>
                  <input
                    type="text"
                    value={editingMember.phone}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        phone: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-zinc-400">ที่อยู่จัดส่ง</span>
                <textarea
                  rows={2}
                  value={editingMember.address}
                  onChange={(e) =>
                    setEditingMember({
                      ...editingMember,
                      address: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-zinc-400">
                  รีเซ็ตรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)
                </span>
                <input
                  type="password"
                  value={editingMember.newPassword}
                  onChange={(e) =>
                    setEditingMember({
                      ...editingMember,
                      newPassword: e.target.value,
                    })
                  }
                  placeholder="กรอกรหัสผ่านใหม่..."
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-zinc-100 focus:border-[#F9A8D4]/60 focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="cursor-pointer rounded-xl border border-white/[0.12] px-4 py-2 text-xs text-zinc-300 hover:text-white"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#F9A8D4] px-4 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
                >
                  บันทึกบัญชี
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
