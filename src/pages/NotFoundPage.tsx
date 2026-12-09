import { Home } from 'lucide-react';
import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#151318] px-6 py-20 text-center">
      <p className="text-4xl font-semibold text-[#F9A8D4]">404</p>
      <h1 className="mt-2 text-base font-medium text-white">
        ไม่พบหน้าที่คุณต้องการ
      </h1>
      <p className="mt-1 text-sm text-zinc-400">
        ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายไปแล้ว
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-5 py-2 text-sm font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
      >
        <Home size={15} />
        กลับหน้าหลัก
      </Link>
    </div>
  );
}
