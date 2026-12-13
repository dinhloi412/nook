import { useEffect, useId, useRef } from 'react';
import type { FormEventHandler, ReactNode } from 'react';
import { X } from 'lucide-react';

type ModalProps = {
  title: string;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  noValidate?: boolean;
  busy?: boolean;
};
export function Modal({
  title,
  close,
  children,
  footer,
  onSubmit,
  noValidate,
  busy = false,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const openerRef = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    const opener = openerRef.current;
    const dialog = ref.current!;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      dialog.close();
      document.documentElement.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      else document.getElementById('main')?.focus({ preventScroll: true });
    };
  }, []);
  const content = (
    <>
      <div className="modal-scroll">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </>
  );
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const targets = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex="0"]',
          ),
        ].filter((element) => element.getClientRects().length > 0);
        const first = targets[0],
          last = targets.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="modal-header">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          disabled={busy}
          onClick={close}
          aria-label="Đóng"
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      {onSubmit ? (
        <form className="modal-frame" onSubmit={onSubmit} noValidate={noValidate} aria-busy={busy}>
          {content}
        </form>
      ) : (
        <div className="modal-frame" aria-busy={busy}>
          {content}
        </div>
      )}
    </dialog>
  );
}
