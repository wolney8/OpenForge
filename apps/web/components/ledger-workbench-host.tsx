"use client";

import { type ReactNode, type RefObject, useEffect, useEffectEvent } from "react";
import { createPortal } from "react-dom";
import { ModalBoundary } from "@/components/modal-boundary";

/** V2 editors use the page scroll. The pre-V2 host remains intact for rollback. */
export function LedgerWorkbenchHost({ children, visualV2, onDismiss, backdropClassName = "modal-backdrop", returnFocusRef, portalLegacy = false }: {
  children: ReactNode;
  visualV2: boolean;
  onDismiss: () => void;
  backdropClassName?: string;
  returnFocusRef?: RefObject<HTMLElement | null>;
  portalLegacy?: boolean;
}) {
  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    if (!visualV2) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('[role="listbox"], [role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      dismiss();
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [visualV2]);
  if (visualV2) return <>{children}</>;
  const legacy = <ModalBoundary onDismiss={onDismiss} returnFocusRef={returnFocusRef}>
    <div className={backdropClassName} onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>{children}</div>
  </ModalBoundary>;
  return portalLegacy ? createPortal(legacy, document.body) : legacy;
}
