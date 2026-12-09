import { useEffect } from 'react';
import { Bell, X } from 'lucide-react';

export type AppNotificationToastData = {
  id: string;
  title: string;
  body?: string | null;
  link_url?: string | null;
};

export function NotificationToast({
  notification, onOpen, onDismiss,
}: {
  notification: AppNotificationToastData | null;
  onOpen: (notification: AppNotificationToastData) => void;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(onDismiss, 5500);
    return () => window.clearTimeout(timer);
  }, [notification, onDismiss]);

  if (!notification) return null;

  return (
    <div className="fixed top-[calc(env(safe-area-inset-top,0px)+14px)] left-3 right-3 z-[2000] max-w-[480px] mx-auto bg-white dark:bg-darkcard border border-gray-100 dark:border-darkline rounded-2xl p-3 flex items-start gap-3 shadow-[0_8px_30px_rgba(6,40,28,0.28)] animate-slide-up">
      <button type="button" onClick={() => onOpen(notification)} className="flex items-start gap-3 flex-1 min-w-0 text-left">
        <span className="w-10 h-10 rounded-xl bg-[#12935a] text-white flex items-center justify-center shrink-0"><Bell size={19} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] font-bold text-navy dark:text-white truncate">{notification.title}</span>
          {notification.body && <span className="block text-[12px] text-gray-600 dark:text-gray-300 mt-0.5 line-clamp-2">{notification.body}</span>}
          <span className="block text-[9px] text-accent font-semibold mt-1">CenPaya notification</span>
        </span>
      </button>
      <button type="button" aria-label="Dismiss notification" onClick={onDismiss} className="text-gray-400 hover:text-gray-700 p-1"><X size={16} /></button>
    </div>
  );
}
