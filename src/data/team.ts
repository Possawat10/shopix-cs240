import type { TeamMember } from '../types/store';

/**
 * แก้ไขข้อมูลสมาชิกกลุ่มตรงไฟล์นี้ไฟล์เดียวได้เลย
 * ถ้ามีรูปถ่ายจริง ให้วางรูปไว้ใน public/team/ เช่น public/team/member1.jpg
 * แล้วใส่ photoUrl: '/team/member1.jpg'
 */
export const TEAM_MEMBERS: readonly TeamMember[] = [
  {
    id: 'member-1',
    fullName: 'นายพศวัตริ์ อัศวพลโยธินกุล',
    nickname: 'พี',
    studentId: '1680704499',
    role: 'Full-Stack Lead (ทำทุกอย่าง)',
    responsibilities: [
      'ทำทุกอย่างในโปรเจกต์ตั้งแต่ต้นจนจบ ทั้งสถาปัตยกรรมระบบ, UI/UX และการเชื่อมต่อ API',
      'ออกแบบโครงสร้าง React Router v7, Client State (Zustand + Persist) และ Server State (TanStack Query v5)',
      'พัฒนาครบทั้ง 11 หน้า SPA พร้อมระบบเข้าสู่ระบบ (Auth), รถเข็น, โค้ดส่วนลด, PromptPay QR, ประวัติสั่งซื้อ, เปรียบเทียบสินค้า และระบบหลังบ้าน Admin CMS',
    ],
    avatarColor: '#F9A8D4',
    initials: 'P',
    photoUrl: '/team/member1.jpg',
    photoPosition: '50% 62%',
  },
  {
    id: 'member-2',
    fullName: 'นายปุณยวัจน์ สงประหยัด',
    nickname: 'ป้อง',
    studentId: '1680704044',
    role: 'API Integration & TanStack Query',
    responsibilities: [
      'เชื่อมต่อ DummyJSON Public REST API และตั้งค่า TanStack Query v5 Caching (staleTime)',
      'พัฒนาหน้าหลัก (Items Page), ระบบค้นหา/กรองหมวดหมู่ และหน้ารายละเอียดสินค้า (/product/:id)',
      'จัดการ Loading Skeleton และ Error State พร้อมปุ่ม Retry ทุกจุดที่มีการเรียก API',
    ],
    avatarColor: '#F472B6',
    initials: 'P2',
    photoUrl: '/team/member2.jpg',
    photoPosition: '46% 36%',
  },
  {
    id: 'member-3',
    fullName: 'นางสาวอรนภัส นาสกุล',
    nickname: 'หลิน',
    studentId: '1680704507',
    role: 'UI/UX Design & Extended Features',
    responsibilities: [
      'ออกแบบ Responsive UI โทน Soft Pink & Black ด้วย Tailwind CSS + DaisyUI',
      'พัฒนาระบบคอลเลกชันส่วนตัว (Cart + Wishlist) ที่เชื่อมต่อ Zustand IDs กับ TanStack Query',
      'ออกแบบและพัฒนาหน้าพิเศษเปรียบเทียบสินค้า (/compare) และจัดทำเอกสารนำเสนอ',
    ],
    avatarColor: '#FBCFE8',
    initials: 'L',
    photoUrl: '/team/member3.jpg',
    photoPosition: '65% 32%',
  },
] as const;
