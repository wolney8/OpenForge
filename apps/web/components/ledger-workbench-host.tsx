"use client";

import { type ReactNode, type RefObject, useEffect, useEffectEvent, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { ModalBoundary } from "@/components/modal-boundary";

/** V2 editors use the page scroll. The pre-V2 host remains intact for rollback. */
export function LedgerWorkbenchHost({ children, visualV2, onDismiss, backdropClassName = "modal-backdrop", returnFocusRef, portalLegacy = false, revealEntryFocus = false }: {
  children: ReactNode;
  visualV2: boolean;
  onDismiss: () => void;
  backdropClassName?: string;
  returnFocusRef?: RefObject<HTMLElement | null>;
  portalLegacy?: boolean;
  revealEntryFocus?: boolean;
}) {
  const dismiss = useEffectEvent(onDismiss);
  useLayoutEffect(() => {
    if (!visualV2) return;
    window.dispatchEvent(new CustomEvent("pd:ledger-workbench-visibility", { detail: true }));
    return () => { window.dispatchEvent(new CustomEvent("pd:ledger-workbench-visibility", { detail: false })); };
  }, [visualV2]);
  useEffect(() => {
    if (!visualV2) return;
    // The ledger is unmounted in page-flow mode, so the former modal focus
    // lifecycle cannot establish an entry point. Warning focus runs after this.
    const frame = requestAnimationFrame(() => {
      const workbench = document.querySelector<HTMLElement>('.sportsbook-v2-workbench, .account-v2-workbench, [data-pd-id="free-bets.editor.dialog"], [data-pd-id="casino-offers.editor.dialog"], [data-pd-id="extra-place.editor.dialog"], [data-pd-id="cash-adjustments.editor.dialog"]');
      const firstField = [...(workbench?.querySelectorAll<HTMLElement>('input, select, textarea') ?? [])]
        .find(field => field.getClientRects().length > 0 && !field.matches(':disabled,[readonly]') && !field.closest('[inert],[hidden],[aria-hidden="true"]'));
      const activeStage = workbench?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"], button[aria-current="step"], button[aria-label^="Edit "]');
      // Extra Place can enter from a lower ledger row. Reveal its initial field
      // once; later warning focus and ordinary stage navigation own themselves.
      (firstField ?? activeStage ?? workbench)?.focus({ preventScroll: !revealEntryFocus });
    });
    return () => cancelAnimationFrame(frame);
  }, [visualV2, revealEntryFocus]);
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
