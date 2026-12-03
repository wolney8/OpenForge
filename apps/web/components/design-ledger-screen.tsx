import { Children, Fragment, isValidElement, cloneElement, Suspense, type ReactNode } from "react";
import Link from "next/link";
import styles from "@/components/design-lab-connected.module.css";
import { DesignLabSelect } from "@/components/design-lab-select";
import { ledgerPageSizeOptions } from "@/components/ledger-pagination";
import { TrackedTasksBannerSlot } from "@/components/tracked-tasks-banner-slot";
import { DesignLedgerSearch } from "@/components/design-ledger-search";
import controlStyles from "@/components/design-lab-ledger-controls.module.css";

/** The approved Lab ledger's complete heading, controls and content surface. */
export function DesignLedgerScreen({ actions, children, dataPdId, description, enabled = true, title }: {
  actions?: ReactNode;
  children: ReactNode;
  dataPdId: string;
  description: ReactNode;
  title: string;
  enabled?: boolean;
}) {
  if (!enabled) return <>{children}</>;
  return <section className={styles.surface} data-pd-id={dataPdId}>
    <div className={styles.sectionHead}>
      <div><h2>{title}</h2><p>{description}</p></div>
      {actions}
    </div>
    {children}
  </section>;
}

export function DesignLedgerToolbar({ ariaLabel, children, className = "", dataPdId, enabled = true }: {
  ariaLabel?: string;
  children: ReactNode;
  className?: string;
  dataPdId?: string;
  enabled?: boolean;
}) {
  if (!enabled) return <div aria-label={ariaLabel} className={className} data-pd-id={dataPdId} role={ariaLabel ? "toolbar" : undefined}>{children}</div>;
  const controls = flattenedToolbarChildren(children);
  const isSearchOrSelect = (item: ReactNode) => isValidElement(item) && (item.type === DesignLedgerSearch || item.type === DesignLabSelect);
  return <div aria-label={ariaLabel} className={`${controlStyles.toolbar} ${className}`.trim()} data-pd-id={dataPdId} role={ariaLabel ? "toolbar" : undefined}>
    <div className={controlStyles.searchRow}>{controls.filter(isSearchOrSelect)}</div>
    <div className={controlStyles.commands}>{controls.filter(item => !isSearchOrSelect(item))}</div>
  </div>;
}

function flattenedToolbarChildren(children: ReactNode, parentKey = "toolbar"): ReactNode[] {
  return Children.toArray(children).flatMap((item, index) => {
    const key = `${parentKey}/${item && typeof item === "object" && "key" in item && item.key != null ? item.key : index}`;
    if (isValidElement(item) && item.type === Fragment) {
      return flattenedToolbarChildren((item.props as { children: ReactNode }).children, key);
    }
    return isValidElement(item) ? [cloneElement(item, { key })] : [item];
  });
}

/** Compact pagination extension for governed ledgers; Lab control geometry, native page authority. */
export function DesignLedgerPagination({ currentPage, dataPdId, label, onPageChange, onPageSizeChange, pageCount, pageSize, totalRows }: {
  currentPage: number;
  dataPdId: string;
  label: string;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageCount: number;
  pageSize: number;
  totalRows: number;
}) {
  const start = totalRows ? (currentPage - 1) * pageSize + 1 : 0;
  const end = Math.min(totalRows, currentPage * pageSize);
  return <div aria-label={`${label} pagination`} className={`${styles.toolbar} ${styles.ledgerPagination}`} data-pd-id={dataPdId}>
    <span aria-live="polite" className={styles.tableNote}>{totalRows ? `Showing ${start}–${end} of ${totalRows} · Page ${currentPage} of ${pageCount}` : "No results"}</span>
    {totalRows > 0 ? <DesignLabSelect compact dataPdId={`${dataPdId}.page-size`} label={`${label} rows per page`} onChange={value => onPageSizeChange(Number(value))} options={ledgerPageSizeOptions.map(size => ({ value: String(size), label: `${size} rows` }))} value={String(pageSize)} /> : null}
    {pageCount > 1 ? <div className={styles.ledgerPaginationActions}>
      <button className={styles.secondaryButton} disabled={currentPage <= 1} onClick={() => onPageChange(Math.max(1, currentPage - 1))} type="button">Previous</button>
      <button className={styles.secondaryButton} disabled={currentPage >= pageCount} onClick={() => onPageChange(Math.min(pageCount, currentPage + 1))} type="button">Next</button>
    </div> : null}
  </div>;
}

export function DesignPageHead({ children, dataPdId, enabled = true, showTrackedBanner = true }: { children: ReactNode; dataPdId?: string; enabled?: boolean; showTrackedBanner?: boolean }) {
  return enabled ? <><div className={styles.pageHead} data-pd-id={dataPdId}>{children}</div>{showTrackedBanner ? <Suspense fallback={null}><TrackedTasksBannerSlot /></Suspense> : null}</> : <>{children}</>;
}

export const designPageHeadClasses = { actions: styles.headActions };
export const designLedgerClasses = { actionRow: styles.actionRow, urgentRow: styles.gridUrgentRow, warningRow: styles.gridWarningRow, urgencyCue: styles.gridUrgencyCue };

/** The Lab's minimal row action, shared by synthetic rows and Profile-owned records. */
export function DesignLedgerRowAction({ label, href, onClick }: { label: string; href?: string; onClick?: () => void }) {
  const content = <span aria-hidden="true" className="material-symbols-outlined">open_in_new</span>;
  return href ? <Link aria-label={label} className={styles.tableAction} href={href} title={label}>{content}</Link>
    : <button aria-label={label} className={styles.tableAction} onClick={onClick} type="button">{content}</button>;
}

export type DesignLedgerDetailRow = {
  id: string;
  title: string;
  status?: string;
  subtitle?: string;
  fields: Array<{ key: string; label: string; value: ReactNode }>;
  onOpen?: () => void;
  extraAction?: ReactNode;
};

export function DesignLedgerNarrowToggle({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  return <button aria-pressed={expanded} className={`${styles.secondaryButton} ${styles.gridNarrowToggle}`} onClick={onToggle} type="button">{expanded ? "Show Full Table" : "Show Labelled Details"}</button>;
}

export function DesignLedgerMobileRows({ expanded, rows, dataPdId, onRowOpen }: { expanded: boolean; rows: DesignLedgerDetailRow[]; dataPdId: string; onRowOpen?: (rowId: string) => void }) {
  return <div className={`${styles.mobileRows} ${expanded ? styles.mobileDetailVisible : ""}`} data-pd-id={dataPdId}>
    {rows.map(row => <article data-pd-id={`${dataPdId}.${row.id}`} key={row.id}>
      <div><strong>{row.title}</strong>{row.status ? <span className={styles.status}>{row.status}</span> : null}</div>
      {row.subtitle ? <p>{row.subtitle}</p> : null}
      <dl className={styles.detailGrid}>{row.fields.map(field => <div key={field.key}><dt>{field.label}</dt><dd>{field.value}</dd></div>)}</dl>
      <button aria-label={`Open full record for ${row.title}`} className={styles.secondaryButton} disabled={!row.onOpen && !onRowOpen} onClick={() => { if (row.onOpen) row.onOpen(); else onRowOpen?.(row.id); }} type="button">Open Full Record</button>
      {row.extraAction}
    </article>)}
  </div>;
}

export function DesignLedgerToolbarAction({ ariaExpanded, children, dataPdId, disabled = false, onClick, title }: {
  ariaExpanded?: boolean;
  children: ReactNode;
  dataPdId?: string;
  disabled?: boolean;
  onClick: () => void;
  title?: string;
}) {
  const icon = dataPdId?.endsWith(".filter") || dataPdId?.endsWith(".filters") ? "filter_list"
    : dataPdId?.endsWith(".columns") ? "view_column" : null;
  return <button aria-expanded={ariaExpanded} className={styles.secondaryButton} data-pd-id={dataPdId} data-pd-overlay-child disabled={disabled} onClick={onClick} title={title} type="button">{icon ? <span aria-hidden="true" className="material-symbols-outlined">{icon}</span> : null}{children}</button>;
}

export function DesignLedgerPrimaryAction({ children, dataPdId, onClick }: {
  children: ReactNode;
  dataPdId?: string;
  onClick: () => void;
}) {
  return <button className={styles.primaryButton} data-pd-id={dataPdId} onClick={onClick} type="button">{children}</button>;
}
