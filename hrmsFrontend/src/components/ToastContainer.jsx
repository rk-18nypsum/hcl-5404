import { IconCheck, IconClose } from "./Icons";

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="region" aria-label="Notifications">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast-item ${toast.type || "info"}`}
          role="status"
          aria-live="polite"
        >
          <div style={{ marginTop: 2, flexShrink: 0 }}>
            {toast.type === "success" ? <IconCheck size={15} /> : null}
          </div>
          <div style={{ flex: 1 }}>
            {toast.title && (
              <div style={{ fontWeight: 700, marginBottom: 2 }}>{toast.title}</div>
            )}
            <div style={{ color: "#e2e8f0" }}>{toast.message}</div>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            style={{
              border: "none",
              background: "transparent",
              color: "#94a3b8",
              cursor: "pointer",
              padding: 2,
            }}
          >
            <IconClose size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
