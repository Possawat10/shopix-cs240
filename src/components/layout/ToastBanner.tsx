import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useShopStore } from '../../store/useShopStore';

export function ToastBanner() {
  const toast = useShopStore((state) => state.toast);
  const clearToast = useShopStore((state) => state.clearToast);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = window.setTimeout(() => {
      clearToast();
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) {
    return null;
  }

  const Icon =
    toast.variant === 'success'
      ? CheckCircle2
      : toast.variant === 'warning'
        ? AlertCircle
        : Info;

  return (
    <div className="toast toast-end toast-bottom z-50 mb-16 lg:mb-2">
      <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.12] bg-[#18161C]/95 px-4 py-2.5 text-sm font-medium text-zinc-100 shadow-lg backdrop-blur-md">
        <Icon
          size={16}
          className={
            toast.variant === 'warning' ? 'text-amber-300' : 'text-[#F9A8D4]'
          }
        />
        <span>{toast.message}</span>
        <button
          type="button"
          onClick={clearToast}
          aria-label="ปิดการแจ้งเตือน"
          className="ml-1 cursor-pointer rounded-md p-0.5 text-zinc-500 hover:text-zinc-200"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
