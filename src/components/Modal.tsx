"use client";

import { useEffect, useRef } from "react";

/** Native modality makes the background inert; explicit wrapping also keeps
 * keyboard focus inside the dialog when the last control is reached. */
export function Modal({ open, onClose, title, children, className = "", keepMounted = false }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  keepMounted?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open || !ref.current) return;
    const dialog = ref.current;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.focus();
    return () => {
      dialog.close();
      const target = trigger?.isConnected && trigger.getClientRects().length ? trigger : document.querySelector<HTMLElement>("[data-replay-toggle]");
      target?.focus();
    };
  }, [open]);

  return (
    <dialog ref={ref} aria-label={title} tabIndex={-1}
      className={`modal border border-white/10 bg-board p-0 text-plate outline-none ${className}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target !== ref.current) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const elements = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]')).filter((element) => element.getClientRects().length && !element.closest('[hidden], [inert]'));
        const first = elements[0];
        const last = elements.at(-1);
        if (!first) { event.preventDefault(); ref.current?.focus(); return; }
        if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }}
    >
      {(open || keepMounted) && children}
    </dialog>
  );
}
