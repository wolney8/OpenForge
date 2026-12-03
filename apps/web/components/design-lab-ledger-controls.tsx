"use client";

import { useId, useRef, type ReactNode } from "react";
import { DesignLabHeaderOverlay } from "@/components/design-lab-header-overlay";
import styles from "./design-lab-ledger-controls.module.css";

export type LabLedgerPanel = "filters" | "columns" | "views";
export type LedgerControlPanel = LabLedgerPanel;

export function LabLedgerIcon({ name }: { name: string }) {
  return <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;
}
export const LedgerControlIcon = LabLedgerIcon;

/** Oddsmatcher-style icon/text disclosure with the existing Lab anchor behaviour. */
export function LabLedgerMenu<T extends LabLedgerPanel>({ active, children, count, dataPdId, icon, id, label, onChange }: {
  active: T | null;
  children: ReactNode;
  count?: number;
  dataPdId: string;
  icon: string;
  id: T;
  label: string;
  onChange: (panel: T | null) => void;
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const open = active === id;
  const dismiss = () => {
    onChange(null);
    anchor.current?.focus({ preventScroll: true });
  };

  return <div className={id === "views" ? styles.viewTrigger : undefined}>
    <button
      aria-controls={open ? panelId : undefined}
      aria-expanded={open}
      aria-label={label}
      className={styles.utility}
      data-pd-overlay-child
      data-pd-id={dataPdId}
      onClick={() => onChange(open ? null : id)}
      ref={anchor}
      type="button"
    >
      <LabLedgerIcon name={icon}/>{label}
      {Boolean(count) && <span className={styles.count} aria-hidden="true">{count}</span>}
    </button>
    {open && <DesignLabHeaderOverlay
      alignment={id === "views" ? "end" : "start"}
      anchorRef={anchor}
      className={styles.panel}
      dataPdId={`${dataPdId}.panel`}
      id={panelId}
      label={label}
      onClose={() => onChange(null)}
      preferredWidth={id === "columns" ? 426 : 360}
    >
      <div className={styles.panelHeader}>
        <strong>{label}</strong>
        <button aria-label={`Close ${label}`} className={styles.close} onClick={dismiss} type="button"><LabLedgerIcon name="close"/></button>
      </div>
      <div data-pd-overlay-child>{children}</div>
    </DesignLabHeaderOverlay>}
  </div>;
}
