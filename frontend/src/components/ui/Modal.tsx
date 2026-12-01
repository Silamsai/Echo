import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

/* Centered dialog. Closes on backdrop click and Escape. */
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  maxWidth?: number;
  children: ReactNode;
}

const Modal = ({ open, onClose, title, description, maxWidth = 420, children }: ModalProps) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal"
        style={{ maxWidth }}
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {(title || description) && (
          <div className="modal-header">
            <div className="min-w-0">
              {title && <h2 className="modal-title">{title}</h2>}
              {description && <p className="modal-desc">{description}</p>}
            </div>
            <button type="button" className="icon-btn icon-btn-sm -mr-1.5 -mt-1" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
};

export default Modal;
