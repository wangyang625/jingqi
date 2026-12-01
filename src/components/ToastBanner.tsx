// 统一顶部提示横幅组件（流式布局，避免遮挡界面元素）
import { X } from 'lucide-react';

export interface ToastState {
  id: number;
  tone: 'info' | 'success' | 'warning';
  message: string;
}

interface ToastBannerProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const toneClass =
    toast.tone === 'success'
      ? 'toast-banner toast-banner--success'
      : toast.tone === 'warning'
        ? 'toast-banner toast-banner--warning'
        : 'toast-banner';

  return (
    <div className="toast-anchor" role="status" aria-live="polite">
      <div className={toneClass}>
        <span>{toast.message}</span>
        <button
          type="button"
          className="toast-close"
          aria-label="关闭提示"
          onClick={onDismiss}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
