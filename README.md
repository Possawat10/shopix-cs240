# Shopix — Modern Decoupled SPA (CS240 Final Project)

เว็บแอปพลิเคชัน E-Commerce โทน **Minimal Soft Pink × Matte Black** ราคาเงินบาท (`฿`) สำหรับวิชา **CS240: Frontend Development (มหาวิทยาลัยกรุงเทพ)**

## Tech Stack
- **Build Tool:** Vite 6 + React 19 + TypeScript (Strict Mode, Zero `any`)
- **Routing:** React Router v7 (`createBrowserRouter`, `<Outlet />`, `useParams`, `<NavLink />`, `<ScrollRestoration />`)
- **Client State:** Zustand + `persist` Middleware (`localStorage`) — เก็บเฉพาะ Product IDs และ Client Metadata (ไม่เก็บ Object สินค้าจาก API ซ้ำซ้อน)
- **Server State & Caching:** TanStack Query v5 (`staleTime: 5 min`, `useQuery`, `useQueries`)
- **Styling:** Tailwind CSS v4 + DaisyUI v5 + Lucide Icons
- **Public REST API:** [DummyJSON Products API](https://dummyjson.com/docs/products) (194+ รายการ, แปลงสกุลเงิน `1 USD = ฿35`)

## 11 SPA Pages
1. `/` — **Items Page:** Hero, ช่องรับโค้ดส่วนลด, Flash Sale strip พร้อม Countdown, เมนูหมวดหมู่แบบสไลด์แบ่ง 6 กลุ่ม (`☰`), ค้นหา, เรียงลำดับ, กริดสินค้า Flagship 194 รายการ และสินค้าที่เพิ่งดูล่าสุด
2. `/vouchers` — **Vouchers Hub:** ศูนย์รวมโค้ดส่วนลด 9 โค้ดพร้อมช่วงเวลาใช้งานจริง แยกหมวดหมู่ เก็บล่วงหน้าได้ แล้วลิงก์ไปใช้ในรถเข็นทันที
3. `/flash-sale` — **Flash Sale Page:** รวมดีลลดแรงคัดแยกตามช่วงส่วนลด (`ลดแรงทั้งหมด`, `ลด 15% ขึ้นไป`, `ลด 10–15%`, `ต่ำกว่า ฿1,500`) และกรองหมวดหมู่
4. `/product/:id` — **Detail Page:** Dynamic Route แสดงแกลเลอรี, ราคาสุทธิ/ประหยัด, รีวิวจริงจาก API ผสานระบบให้ดาว/เขียนรีวิวโดยสมาชิก, สเปก, สินค้าที่เกี่ยวข้อง และบันทึกประวัติการเข้าชมล่าสุด
5. `/collection` — **Personal Collection:** รถเข็น (Cart) + รายการถูกใจ (Wishlist) พร้อมระบบโค้ดส่วนลดทั้ง 9 โค้ด (เช็คช่วงเวลาจริง) และส่งฟรีเมื่อครบ ฿1,500
6. `/checkout` — **PromptPay QR Checkout:** บังคับล็อกอินก่อนสั่งซื้อ, กรอกที่อยู่จัดส่ง (เติมอัตโนมัติจากโปรไฟล์), สแกน Thai QR Payment, จับเวลา 15 นาที, แนบพร้อมพรีวิวสลิป และออกเลขคำสั่งซื้อ `SHX-XXXXXX`
7. `/orders` — **Customer Order History & Live Tracking:** ประวัติคำสั่งซื้อฝั่งลูกค้าพร้อมแถบสถานะพัสดุ 4 ขั้นตอนที่อัปเดตเรียลไทม์ข้ามแท็บ, ใบเสร็จอิเล็กทรอนิกส์สั่งพิมพ์ได้ (`@media print`), กดยืนยันรับสินค้าเมื่อถึงขั้นตอนจัดส่ง และกดซื้อซ้ำในคลิกเดียว
8. `/compare` — **Custom Extended Page:** เปรียบเทียบสินค้าเคียงข้างกันสูงสุด 4 ชิ้น พร้อมไฮไลต์ราคาดีที่สุด / ดาวสูงสุด / ลดแรงสุด
9. `/about` — **About Page:** แนะนำสมาชิกทีมแบบ Spotlight Carousel ทีละคน พร้อมการ์ดสลับดู API Attribution และสถาปัตยกรรม Decoupled State
10. `/login` — **Login, Self-Register & Member Profile:** สมัครสมาชิกตั้งชื่อผู้ใช้และรหัสผ่านเองได้จริง (SHA-256 + `POST /users/add` & `POST /auth/login` + `GET /auth/me` ผ่าน TanStack Query) พร้อมหน้าโปรไฟล์ส่วนตัว
11. `/admin` — **Shopix Full-Control Admin CMS (Per-Tab Session):** ระบบหลังบ้านแยกเซสชันรายแท็บ (`sessionStorage`, รหัส `admin` / `admin1234`) ควบคุมได้ครบ 5 แท็บ — จัดการ/แก้ไขออเดอร์, ตรวจสอบยอดขายทั้งหมดพร้อมกราฟ/บัญชี/ส่งออก CSV, เพิ่ม/แก้ไข/ซ่อนสินค้า, สร้าง/แก้ไข/เปิด-ปิดโค้ดส่วนลด, ตั้งค่าข้อความหน้าร้าน/ค่าส่งฟรี และจัดการรีวิว/บัญชีสมาชิก พร้อมซิงก์สดข้ามแท็บทันทีผ่าน `storage` event + `rehydrate()`

## วิธีรันในเครื่อง
```bash
npm install
npm run dev
```

หรือดับเบิลคลิกไฟล์ `start-shopix.bat` บน Windows ได้ทันที

## การแก้ไขข้อมูลสมาชิกกลุ่ม
แก้ไขไฟล์ `src/data/team.ts` และนำรูปถ่ายสมาชิกวางใน `public/team/` (เช่น `public/team/member1.jpg`)

## ก่อน Zip ส่งงาน (ตามเกณฑ์ CS240)
ลบโฟลเดอร์ `node_modules/` และ `dist/` ออกก่อนบีบอัดเป็น `FinalProject_รหัสนักศึกษา_Shopix.zip` (เก็บ `sample-data/` และ `screenshots/` ไว้ใน Zip)
