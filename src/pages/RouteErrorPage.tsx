import { Home, RefreshCw } from 'lucide-react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

export function RouteErrorPage() {
  const error = useRouteError();

  let headline = 'เกิดข้อผิดพลาดที่ไม่คาดคิด';
  let detail = 'ไม่สามารถแสดงผลหน้านี้ได้ชั่วคราว กรุณาลองโหลดหน้าใหม่';

  if (isRouteErrorResponse(error)) {
    headline = `เกิดข้อผิดพลาด ${error.status}`;
    detail = error.statusText || detail;
  } else if (error instanceof Error) {
    detail = error.message;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0D0C0F] px-4 text-[#F5F3F7]">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#151318] p-8 text-center">
        <h1 className="text-lg font-semibold text-white">{headline}</h1>
        <p className="mt-2 text-sm text-zinc-400">{detail}</p>
        <div className="mt-6 flex justify-center gap-2.5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-4 py-2 text-xs font-semibold text-[#0D0C0F] hover:bg-[#FBCFE8]"
          >
            <RefreshCw size={14} />
            โหลดหน้าใหม่
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#F9A8D4]/50 hover:text-[#F9A8D4]"
          >
            <Home size={14} />
            กลับหน้าหลัก
          </Link>
        </div>
      </div>
    </div>
  );
}
