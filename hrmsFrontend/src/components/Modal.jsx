import { useEffect, useRef } from "react";
import { IconClose } from "./Icons";

export function Modal({ open, onClose, title, subtitle, wide = false, children, footer }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={`app-dialog ${wide ? "wide" : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose?.();
        }
      }}
    >
      <div className="dialog-header no-print">
        <div>
          <h3 className="dialog-title">{title}</h3>
          {subtitle && (
            <p className="card-desc" style={{ marginTop: 2 }}>
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close modal"
          onClick={onClose}
        >
          <IconClose size={17} />
        </button>
      </div>
      <div className="dialog-body">{children}</div>
      {footer && <div className="dialog-footer no-print">{footer}</div>}
    </dialog>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  danger = true,
  loading = false,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button
            type="button"
            className="btn btn-outline"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Processing..." : confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>{message}</p>
    </Modal>
  );
}
