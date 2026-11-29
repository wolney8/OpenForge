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
    // The ledger is unmounted in page-flow mode, so the former modal focus
    // lifecycle cannot establish an entry point. Warning focus runs after this.
    const frame = requestAnimationFrame(() => {
      const workbench = document.querySelector<HTMLElement>('.sportsbook-v2-workbench, .account-v2-workbench');
      const firstField = [...(workbench?.querySelectorAll<HTMLElement>('input, select, textarea') ?? [])]
        .find(field => field.getClientRects().length > 0 && !field.matches(':disabled,[readonly]') && !field.closest('[inert],[hidden],[aria-hidden="true"]'));
      const activeStage = workbench?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"], button[aria-label^="Edit "]');
      (firstField ?? activeStage ?? workbench)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [visualV2]);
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
