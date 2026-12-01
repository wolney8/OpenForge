import { createContext, useContext, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { DesignFinancialEditorCard } from "@/components/design-financial-editor-card";
import { DesignBetWorkbenchContext, DesignBetWorkbenchGrid, DesignBetWorkbenchSummary } from "@/components/design-bet-workbench-presentation";
import { DesignPageHead } from "@/components/design-ledger-screen";
import labStyles from "@/components/design-lab-connected.module.css";
import styles from "@/components/design-lab-financial-workflows.module.css";

/** Legacy modal geometry remains separate from the Lab page-flow Sportsbook workbench. */
export const financialWorkbenchModalClass = styles.modalFrame;
export const financialWorkbenchSurfaceClass = styles.workbenchSurface;
export const financialWorkbenchHeaderClass = styles.modalHeader;
export const financialWorkbenchFooterClass = styles.modalFooter;
export const financialWorkbenchHeadingClass = styles.cardHeading;
export const financialWorkbenchPrimaryActionClass = styles.primaryAction;
export const financialWorkbenchSecondaryActionClass = styles.secondaryAction;
export const financialWorkbenchFieldClass = labStyles.entryFields;
export const financialWorkbenchEntryClass = labStyles.entry;
const FooterSlotContext = createContext<HTMLDivElement | null>(null);

/** Shared page-level hierarchy around each native, ledger-specific workbench. */
export function DesignFinancialWorkbenchPageHead({ dataPdId, title, description }: { dataPdId: string; title: string; description: string }) {
  return <DesignPageHead dataPdId={dataPdId} showTrackedBanner={false}><div className={styles.nativePageHeading}><h1>{title}</h1><p>{description}</p></div></DesignPageHead>;
}

/** The governed form keeps its own Save command while the shared action row stays visible. */
export function DesignFinancialWorkbenchFooter({ enabled, portalToGrid = false, className = "", children, ...props }: ComponentPropsWithoutRef<"div"> & { enabled: boolean; portalToGrid?: boolean }) {
  const slot = useContext(FooterSlotContext);
  const footer = <div {...props} className={`${className}${enabled ? ` ${labStyles.entryFooter} ${styles.modalFooter}` : ""}`}>{children}</div>;
  // V2 retains the native form's submit command while its action row occupies
  // the same full-frame slot as the approved connected Lab.
  return enabled && portalToGrid ? slot ? createPortal(footer, slot) : null : footer;
}

export function DesignFinancialWorkbenchHeader({ eyebrow, title, context, closeLabel, onClose, disabled = false }: {
  eyebrow: string;
  title: string;
  context: string;
  closeLabel: string;
  onClose: () => void;
  disabled?: boolean;
}) {
  return <header className={styles.header} data-pd-financial-header="true">
    <DesignFinancialWorkbenchTitle eyebrow={eyebrow} title={title} context={context} />
    <DesignFinancialWorkbenchClose label={closeLabel} onClick={onClose} disabled={disabled} />
  </header>;
}

/** Native V2 uses the approved page-flow context; the connected Lab retains its own header and close control. */
export function DesignFinancialWorkbenchContext({ eyebrow, title, context }: { eyebrow: string; title: string; context: string }) {
  return <DesignBetWorkbenchContext className={styles.nativeContext} title={title} context={`${eyebrow} · ${context}`} />;
}

/** The approved Lab workbench composition, with real ledger content supplied by its native owner. */
export function DesignFinancialWorkbenchColumns({ children, dataPdId, enabled = true, footerInGrid = true }: { children: ReactNode; dataPdId: string; enabled?: boolean; footerInGrid?: boolean }) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  return enabled ? <FooterSlotContext.Provider value={slot}><DesignBetWorkbenchGrid dataPdId={dataPdId}>{children}{footerInGrid ? <div className={styles.footerSlot} ref={setSlot} /> : null}</DesignBetWorkbenchGrid></FooterSlotContext.Provider> : <>{children}</>;
}

export function DesignFinancialWorkbenchAside({
  dataPdId, title, facts, children,
}: {
  dataPdId: string;
  title: string;
  facts: Array<{ label: string; value: ReactNode }>;
  children?: ReactNode;
}) {
  return <DesignBetWorkbenchSummary dataPdId={dataPdId} title={title}>
    <dl className={styles.facts}>{facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
    {children}
  </DesignBetWorkbenchSummary>;
}

export function DesignFinancialWorkbenchTitle({ eyebrow, title, context }: { eyebrow: string; title: string; context: string }) {
  return <div className={`${styles.workbenchTitle} workflow-editor-title-stack`}>
    {eyebrow ? <span className={styles.labTag}>{eyebrow}</span> : null}
    <h2>{title}</h2>
    <p>{context}</p>
  </div>;
}

export function DesignFinancialWorkbenchClose({ label, onClick, disabled = false }: { label: string; onClick: () => void; disabled?: boolean }) {
  return <button aria-label={label} className={styles.close} disabled={disabled} onClick={onClick} type="button"><span aria-hidden="true" className="material-symbols-outlined">close</span></button>;
}

/** Keep governed outcome content unchanged while using the Lab's financial card surface. */
export function DesignFinancialOutcomeSurface({ enabled, className = "", ...props }: ComponentPropsWithoutRef<"section"> & { enabled: boolean }) {
  return enabled
    ? <DesignFinancialEditorCard {...props} className={`${className} ${styles.reviewSurface}`} />
    : <section {...props} className={className} />;
}
