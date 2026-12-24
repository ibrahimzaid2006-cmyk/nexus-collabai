import { Modal } from "./Modal";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="mb-5 text-sm text-ink-300">{message}</p>
      <div className="flex justify-end gap-2.5">
        <button
          type="button"
          className="btn-secondary active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
          onClick={onCancel}
          disabled={confirmDisabled}
        >
          Cancel
        </button>
        <button
          type="button"
          className={`active:scale-[0.98] outline-none focus-visible:ring-1 disabled:opacity-60 disabled:cursor-not-allowed ${
            danger
              ? "btn-primary !bg-red-600 hover:!bg-red-500 focus-visible:ring-red-400"
              : "btn-primary focus-visible:ring-cyan-400"
          }`}
          onClick={onConfirm}
          disabled={confirmDisabled}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
