/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Toast Notification Stack Component (aria-live polite).
 */
import { useToast } from '../context/ToastContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="true">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`app-toast app-toast-${t.variant}`}
        >
          <span>
            <strong className="me-1">
              {t.variant === 'success'
                ? '✓'
                : t.variant === 'error'
                  ? '!'
                  : 'i'}
            </strong>
            {t.text}
          </span>
          <button
            type="button"
            className="btn-close btn-close-white btn-sm"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(t.id)}
          />
        </div>
      ))}
    </div>
  );
}
