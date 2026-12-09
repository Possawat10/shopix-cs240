import { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Database,
  ExternalLink,
  Globe,
  Layers,
  Users,
} from 'lucide-react';
import { TEAM_MEMBERS } from '../data/team';

const API_ENDPOINTS = [
  {
    method: 'GET',
    path: '/products?limit=0',
    desc: 'รายการสินค้าทั้งหมด 194 ชิ้น จัดเรียงหมวด Flagship และ Flash Sale',
  },
  {
    method: 'GET',
    path: '/products/:id',
    desc: 'รายละเอียดสินค้า รีวิว และ resolve IDs',
  },
  {
    method: 'GET',
    path: '/products/categories',
    desc: 'รายชื่อหมวดหมู่สินค้าทั้งหมด',
  },
  {
    method: 'GET',
    path: '/products/category/:slug',
    desc: 'กรองสินค้าตามหมวดหมู่และสินค้าที่เกี่ยวข้อง',
  },
  {
    method: 'GET',
    path: '/products/search?q=...',
    desc: 'ค้นหาสินค้าแบบเรียลไทม์',
  },
  {
    method: 'POST',
    path: '/users/add & /auth/login',
    desc: 'สมัครสมาชิกสร้างรหัสผ่านเองและเข้าสู่ระบบด้วย JWT/SHA-256',
  },
] as const;

const TECH_STACK = [
  'React 19',
  'Vite',
  'TypeScript',
  'React Router v7',
  'Zustand',
  'TanStack Query v5',
  'Tailwind CSS',
  'DaisyUI',
] as const;

export function AboutPage() {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});
  const [activeInfoTab, setActiveInfoTab] = useState<'api' | 'architecture'>('api');

  const totalMembers = TEAM_MEMBERS.length;
  const safeIndex = totalMembers > 0 ? activeIndex % totalMembers : 0;
  const activeMember = TEAM_MEMBERS[safeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + totalMembers) % totalMembers);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % totalMembers);
  };

  return (
    <div className="space-y-8">
      {/* Split Header with Balanced Project Stats */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-xl space-y-2.5">
            <span className="inline-block rounded-full bg-[#F9A8D4]/15 px-3 py-1 text-xs font-medium text-[#F9A8D4]">
              CS240: Frontend Development • Bangkok University
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              เกี่ยวกับโปรเจกต์ <span className="text-[#F9A8D4]">Shopix</span>
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              เว็บแอปพลิเคชัน E-Commerce แบบ Modern Decoupled SPA ที่แยกหน้าที่ชัดเจนระหว่าง
              Client State (Zustand + Persist) และ Server State (TanStack Query v5)
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:min-w-[320px]">
            <div className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] px-4 py-3 text-center">
              <p className="text-xl font-semibold text-[#F9A8D4]">194+</p>
              <p className="mt-0.5 text-[11px] text-zinc-500">สินค้าจาก API</p>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] px-4 py-3 text-center">
              <p className="text-xl font-semibold text-white">11</p>
              <p className="mt-0.5 text-[11px] text-zinc-500">หน้า SPA</p>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-[#0D0C0F] px-4 py-3 text-center">
              <p className="text-xl font-semibold text-white">5 นาที</p>
              <p className="mt-0.5 text-[11px] text-zinc-500">Query Cache</p>
            </div>
          </div>
        </div>
      </section>

      {/* One-by-One Spotlight Team Member Carousel */}
      {activeMember && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Users size={17} className="text-[#F9A8D4]" />
              <h2 className="text-base font-semibold text-white">
                สมาชิกทีมผู้พัฒนา
              </h2>
              <span className="rounded-full bg-[#F9A8D4]/15 px-2.5 py-0.5 text-xs font-medium text-[#F9A8D4] tabular-nums">
                {safeIndex + 1} / {totalMembers}
              </span>
            </div>

            {/* Quick Member Selector Pills */}
            <div className="flex items-center gap-1.5">
              {TEAM_MEMBERS.map((member, index) => {
                const isCurrent = index === safeIndex;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition ${
                      isCurrent
                        ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                        : 'border border-white/[0.08] bg-[#151318] text-zinc-400 hover:border-[#F9A8D4]/40 hover:text-zinc-100'
                    }`}
                  >
                    0{index + 1} {member.nickname}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Spotlight Card */}
          <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#151318]">
            <article
              key={activeMember.id}
              className="animate-member-in grid grid-cols-1 md:grid-cols-12"
            >
              {/* Left: Portrait Showcase */}
              <div className="relative flex flex-col items-center justify-center bg-gradient-to-b from-[#211A24] to-[#151318] px-6 py-10 md:col-span-5 md:border-r md:border-white/[0.06] md:py-12">
                <span className="absolute top-4 left-5 rounded-full bg-[#0D0C0F]/75 px-3 py-1 text-xs font-medium text-zinc-400">
                  สมาชิก 0{safeIndex + 1} จาก 0{totalMembers}
                </span>

                {activeMember.photoUrl && !failedPhotos[activeMember.id] ? (
                  <img
                    src={activeMember.photoUrl}
                    alt={activeMember.fullName}
                    onError={() =>
                      setFailedPhotos((prev) => ({
                        ...prev,
                        [activeMember.id]: true,
                      }))
                    }
                    style={
                      activeMember.photoPosition
                        ? { objectPosition: activeMember.photoPosition }
                        : undefined
                    }
                    className="h-44 w-44 rounded-full border-2 border-[#F9A8D4]/75 object-cover shadow-lg ring-8 ring-[#F9A8D4]/12"
                  />
                ) : (
                  <div
                    className="flex h-32 w-32 items-center justify-center rounded-full text-4xl font-semibold text-[#0D0C0F] ring-8 ring-[#F9A8D4]/15"
                    style={{ backgroundColor: activeMember.avatarColor }}
                  >
                    {activeMember.initials}
                  </div>
                )}

                <span className="mt-5 rounded-full bg-[#F9A8D4]/15 px-3.5 py-1 text-xs font-medium text-[#F9A8D4]">
                  {activeMember.role}
                </span>
              </div>

              {/* Right: Detailed Member Info */}
              <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
                <div>
                  <h3 className="text-xl font-semibold text-white sm:text-2xl">
                    {activeMember.fullName}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-2.5 text-sm text-zinc-400">
                    <span>
                      ชื่อเล่น:{' '}
                      <strong className="font-medium text-zinc-100">
                        {activeMember.nickname}
                      </strong>
                    </span>
                    <span className="text-zinc-600">•</span>
                    <span>
                      รหัสนักศึกษา:{' '}
                      <strong className="font-mono font-medium text-[#F9A8D4]">
                        {activeMember.studentId}
                      </strong>
                    </span>
                  </div>

                  <div className="mt-6 border-t border-white/[0.07] pt-5">
                    <p className="mb-3 text-xs font-medium text-zinc-500">
                      หน้าที่ความรับผิดชอบในโปรเจกต์
                    </p>
                    <ul className="space-y-3 text-sm leading-relaxed text-zinc-300">
                      {activeMember.responsibilities.map((task, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F9A8D4]/15 text-[#F9A8D4]">
                            <Check size={12} />
                          </span>
                          <span>{task}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Prev / Dots / Next Controls */}
                <div className="mt-8 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-5">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-4 py-2 text-xs font-medium text-zinc-300 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
                  >
                    <ChevronLeft size={15} />
                    คนก่อนหน้า
                  </button>

                  <div className="flex items-center gap-2">
                    {TEAM_MEMBERS.map((member, index) => (
                      <button
                        key={member.id}
                        type="button"
                        aria-label={`ดูข้อมูลสมาชิกคนที่ ${index + 1}`}
                        onClick={() => setActiveIndex(index)}
                        className={`h-2 cursor-pointer rounded-full transition-all ${
                          index === safeIndex
                            ? 'w-7 bg-[#F9A8D4]'
                            : 'w-2 bg-white/20 hover:bg-white/40'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-4 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
                  >
                    คนถัดไป
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </article>
          </div>
        </section>
      )}

      {/* Unified Tabbed Card: Public REST API + Click-to-Show State Architecture */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#151318] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F9A8D4]/12 text-[#F9A8D4]">
              {activeInfoTab === 'api' ? (
                <Globe size={18} />
              ) : (
                <Layers size={18} />
              )}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                {activeInfoTab === 'api'
                  ? 'แหล่งข้อมูล Public REST API'
                  : 'สถาปัตยกรรมแยก State'}
              </h2>
              <p className="text-xs text-zinc-400">
                {activeInfoTab === 'api'
                  ? 'DummyJSON Products API • แปลงราคา 1 USD = ฿35'
                  : 'Modern Decoupled SPA Architecture (Zustand + TanStack Query v5)'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Tab Switcher */}
            <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0D0C0F] p-1">
              <button
                type="button"
                onClick={() => setActiveInfoTab('api')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeInfoTab === 'api'
                    ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Globe size={13} />
                Public REST API
              </button>
              <button
                type="button"
                onClick={() => setActiveInfoTab('architecture')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeInfoTab === 'architecture'
                    ? 'bg-[#F9A8D4] text-[#0D0C0F]'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Layers size={13} />
                สถาปัตยกรรมแยก State
              </button>
            </div>

            <a
              href="https://dummyjson.com/docs/products"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0D0C0F] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
            >
              เอกสาร API
              <ExternalLink size={13} />
            </a>
          </div>
        </div>

        {/* Tab Panel Content */}
        {activeInfoTab === 'api' ? (
          <div key="tab-api" className="animate-member-in mt-5 space-y-2">
            {API_ENDPOINTS.map((item) => (
              <div
                key={item.path}
                className="flex flex-col justify-between gap-1 rounded-xl border border-white/[0.05] bg-[#0D0C0F] px-3.5 py-2.5 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="rounded-md bg-[#F9A8D4]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F9A8D4]">
                    {item.method}
                  </span>
                  <span className="text-zinc-100">{item.path}</span>
                </div>
                <span className="text-xs text-zinc-400 sm:text-right">
                  {item.desc}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div
            key="tab-architecture"
            className="animate-member-in mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <div className="rounded-2xl border border-[#F9A8D4]/25 bg-[#0D0C0F] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F9A8D4]">
                <Database size={15} />
                Zustand (Client State + Persist)
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
                <li>
                  • เก็บเฉพาะ ID และข้อมูลฝั่งผู้ใช้ (รถเข็น, ถูกใจ, เปรียบเทียบ,
                  เพิ่งดูล่าสุด, โค้ดที่เก็บ, ประวัติสั่งซื้อ)
                </li>
                <li>• บันทึกลง LocalStorage อัตโนมัติผ่าน persist Middleware</li>
                <li>• ไม่เก็บข้อมูล Object จาก API ซ้ำซ้อน</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0D0C0F] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <Code2 size={15} className="text-[#F9A8D4]" />
                TanStack Query v5 (Server State)
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
                <li>• ดึงข้อมูลจาก DummyJSON ผ่าน useQuery และ useQueries</li>
                <li>• ตั้งค่า staleTime 5 นาที ลดการยิง Request ซ้ำ</li>
                <li>• จัดการ Skeleton Loading และปุ่ม Retry ครบทุกจุด</li>
              </ul>
            </div>
          </div>
        )}

        {/* Tech Stack Footer */}
        <div className="mt-5 border-t border-white/[0.06] pt-4">
          <p className="mb-2 text-[11px] font-medium text-zinc-500">
            Tech Stack ที่ใช้ในโปรเจกต์
          </p>
          <div className="flex flex-wrap gap-1.5">
            {TECH_STACK.map((tech) => (
              <span
                key={tech}
                className="rounded-full border border-white/[0.08] bg-[#0D0C0F] px-3 py-1 text-[11px] font-medium text-zinc-300"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
