import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
}

export function ErrorState({
  title = 'เกิดข้อผิดพลาดในการโหลดข้อมูล',
  message = 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
  onRetry,
  compact = false,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#151318] text-center ${
        compact ? 'gap-2 p-4' : 'gap-3 px-6 py-12'
      }`}
    >
      <AlertCircle size={28} className="text-[#F9A8D4]" />
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
        <p className="max-w-md text-xs text-zinc-400">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F9A8D4] px-4 py-2 text-xs font-semibold text-[#0D0C0F] transition hover:bg-[#FBCFE8]"
        >
          <RefreshCw size={14} />
          ลองใหม่อีกครั้ง
        </button>
      )}
    </div>
  );
}
