"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { DesignLabHeaderOverlay } from "@/components/design-lab-header-overlay";
import { LabLedgerIcon } from "@/components/design-lab-ledger-controls";
import styles from "@/components/design-lab-ledger-controls.module.css";

/** Presentation host only. The ledger continues to own filters, columns and commands. */
export function LedgerControlOverlay({ anchorId, children, label, onClose, visualV2 }: {
  anchorId: string;
  children: ReactNode;
  label: string;
  onClose: () => void;
  visualV2: boolean;
}) {
  const anchorRef = useRef<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    if (!visualV2) return;
    anchorRef.current = document.querySelector<HTMLElement>(`[data-pd-id="${anchorId}"]`);
    setReady(Boolean(anchorRef.current));
  }, [anchorId, visualV2]);

  if (!visualV2) return <div className="modal-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>{children}</div>;
  if (!ready) return null;
  return <DesignLabHeaderOverlay alignment="start" anchorRef={anchorRef} className={styles.panel} dataPdId={`${anchorId}.panel`} label={label} onClose={onClose} preferredWidth={426} returnFocusRef={anchorRef}>
    <div className={styles.panelHeader}><strong>{label}</strong><button aria-label={`Close ${label}`} className={styles.close} onClick={() => { onClose(); anchorRef.current?.focus({ preventScroll: true }); }} type="button"><LabLedgerIcon name="close"/></button></div>
    <div className={styles.nativePanel} data-pd-overlay-child>{children}</div>
  </DesignLabHeaderOverlay>;
}
