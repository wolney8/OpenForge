"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { apiBaseUrl } from "@/lib/api";
import { DesignLedgerToolbarAction } from "@/components/design-ledger-screen";
import { LabLedgerIcon, LabLedgerMenu } from "@/components/design-lab-ledger-controls";
import controlStyles from "@/components/design-lab-ledger-controls.module.css";
import labStyles from "@/components/design-lab-connected.module.css";
import { ledgerColumnContracts, ledgerHideableColumns } from "@/lib/ledger-column-contracts";
import type { CombinedLedgerModule } from "@/lib/profile-scope";

export const ledgerSavedViewsEnabled = process.env.NEXT_PUBLIC_OPENFORGE_LEDGER_SAVED_VIEWS_ENABLED === "true";

export type LedgerViewSnapshot = {
  version: 1;
  columns: { order: string[]; widths: Record<string, number>; hidden: string[] };
  filters: Record<string, string>;
  sort: { key: string; direction: "asc" | "desc" };
  search: string;
  profile_filter: string;
};
type SavedResponse = { revision: number; snapshot: LedgerViewSnapshot | null; unavailable_profile_filter: boolean };

export function ledgerOrderedColumns<T extends { key: string }>(columns: T[], order: string[]): T[] {
  const positions = new Map(order.map((key, index) => [key, index]));
  return [...columns].sort((a, b) => a.key === "actions" ? 1 : b.key === "actions" ? -1 : (positions.get(a.key) ?? Number.MAX_SAFE_INTEGER) - (positions.get(b.key) ?? Number.MAX_SAFE_INTEGER));
}

export function reconcileLedgerOrder(module: CombinedLedgerModule, saved: string[]): string[] {
  const keys = ledgerColumnContracts[module].map(column => column.key);
  const recognized = saved.filter((key, index) => keys.includes(key) && saved.indexOf(key) === index && key !== "actions");
  return [...recognized, ...keys.filter(key => key !== "actions" && !recognized.includes(key)), "actions"];
}

export function useLedgerSavedView(module: CombinedLedgerModule, profileId: string | null, capture: () => LedgerViewSnapshot, apply: (snapshot: LedgerViewSnapshot) => void, beforeApply?: () => boolean | Promise<boolean>) {
  const [loaded, setLoaded] = useState<{ url: string; response: SavedResponse } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [readAttempt, setReadAttempt] = useState(0);
  const url = `${apiBaseUrl}/fund-manager/ledger-views/${module}${profileId ? `?profile_id=${encodeURIComponent(profileId)}` : ""}`;
  const loadRequest = useRef(0);
  // An in-flight read must consult the editor mounted when it resolves, not
  // the callback captured when Load was pressed.
  const currentCallbacks = useRef({ capture, apply, beforeApply });
  useLayoutEffect(() => { currentCallbacks.current = { capture, apply, beforeApply }; }, [capture, apply, beforeApply]);
  const saved = loaded?.url === url ? loaded.response : null;
  useEffect(() => {
    if (!ledgerSavedViewsEnabled) return;
    let current = true;
    void fetch(url, { credentials: "include", cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error(`Saved view unavailable (${response.status})`);
      return response.json() as Promise<SavedResponse>;
    }).then(result => { if (current) { setLoaded({ url, response: result }); if (result.unavailable_profile_filter) setMessage("The saved Profile filter is no longer available. Choose an authorised Profile and save a new view."); } }).catch(error => { if (current) setMessage(error instanceof Error ? error.message : "Saved view unavailable"); });
    return () => { current = false; loadRequest.current += 1; };
  }, [url, readAttempt]);
  const retry = useCallback(() => {
    loadRequest.current += 1;
    setBusy(false);
    setLoaded(null);
    setMessage("Refreshing saved view…");
    setReadAttempt(current => current + 1);
  }, []);
  const save = useCallback(async () => {
    if (!saved || busy) return;
    setBusy(true); setMessage("Saving view…");
    try {
      const response = await fetch(url, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expected_revision: saved.revision, snapshot: capture() }) });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(typeof body.detail === "string" ? body.detail : `Save failed (${response.status})`);
      }
      setLoaded({ url, response: await response.json() as SavedResponse });
      setMessage("View saved");
    } catch (error) { setMessage(error instanceof Error ? error.message : "View save failed"); }
    finally { setBusy(false); }
  }, [saved, busy, url, capture]);
  const load = useCallback(async () => {
    if (!saved?.snapshot || busy) { setMessage("No saved view available"); return; }
    const request = ++loadRequest.current;
    const workingAtRequest = JSON.stringify(currentCallbacks.current.capture());
    setBusy(true); setMessage("Loading saved view…");
    try {
      const response = await fetch(url, { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error(`Saved view unavailable (${response.status})`);
      const current = await response.json() as SavedResponse;
      if (request !== loadRequest.current) return;
      setLoaded({ url, response: current });
      if (current.unavailable_profile_filter) {
        setMessage("The saved Profile filter is no longer available. Choose an authorised Profile and save a new view.");
      } else if (!current.snapshot) {
        setMessage("No saved view available");
      } else {
        if (JSON.stringify(currentCallbacks.current.capture()) !== workingAtRequest) {
          setMessage("Saved view not loaded because the working view changed. Load it again when ready.");
          return;
        }
        if (currentCallbacks.current.beforeApply && !await currentCallbacks.current.beforeApply()) {
          if (request === loadRequest.current) setMessage("Saved view not loaded. Finish or keep editing the current field, then try again.");
          return;
        }
        if (request !== loadRequest.current) return;
        currentCallbacks.current.apply(current.snapshot);
        setMessage("Saved view loaded");
      }
    } catch (error) { if (request === loadRequest.current) setMessage(error instanceof Error ? error.message : "Saved view unavailable"); }
    finally { if (request === loadRequest.current) setBusy(false); }
  }, [saved, busy, url]);
  return { save, load, retry, busy, message, hasSaved: Boolean(saved?.snapshot), loading: saved === null };
}

export function LedgerSavedViewActions({ view, id }: { view: ReturnType<typeof useLedgerSavedView>; id: string }) {
  const [activePanel, setActivePanel] = useState<"views" | null>(null);
  if (!ledgerSavedViewsEnabled) return null;
  return <div className={controlStyles.viewGroup}><LabLedgerMenu active={activePanel} dataPdId={`${id}.views`} icon="bookmark" id="views" label="My Views" onChange={setActivePanel}>
    <p className={controlStyles.hint}>Save the working layout, or explicitly load your saved view.</p>
    <div className={controlStyles.panelActions}>
    <DesignLedgerToolbarAction dataPdId={`${id}.save-view`} disabled={view.busy || view.loading} onClick={() => void view.save()}>Save View</DesignLedgerToolbarAction>
    <DesignLedgerToolbarAction dataPdId={`${id}.load-view`} disabled={view.busy || view.loading || !view.hasSaved} onClick={() => void view.load()}>Load Saved View</DesignLedgerToolbarAction>
    {view.message && (view.message.includes("failed") || view.message.includes("unavailable") || view.message.includes("changed")) ? <DesignLedgerToolbarAction dataPdId={`${id}.retry-view-read`} onClick={view.retry}>Retry saved view read</DesignLedgerToolbarAction> : null}
    </div>
  </LabLedgerMenu>
    {view.message ? <span className={controlStyles.status} aria-live="polite" role={view.message.includes("failed") || view.message.includes("unavailable") || view.message.includes("changed") ? "alert" : "status"}>{view.message}</span> : null}
  </div>;
}

export type LedgerColumnPresentation = {
  isVisible: (key: string) => boolean;
  onToggleVisibility: (key: string) => void;
  widthOf: (key: string) => number;
  onWidthChange: (key: string, width: number) => void;
  onRestore: () => void;
  restoreId: string;
};

export function LedgerColumnOrderControls({ module, order, onChange, presentation }: { module: CombinedLedgerModule; order: string[]; onChange: (order: string[]) => void; presentation?: LedgerColumnPresentation }) {
  const labels = new Map(ledgerColumnContracts[module].map(column => [column.key, column.label]));
  const movable = order.filter(key => key !== "actions" && labels.has(key));
  const move = (from: string, to: string) => {
    if (from === to || to === "actions") return;
    const next = [...order];
    const fromIndex = next.indexOf(from), toIndex = next.indexOf(to);
    if (fromIndex < 0 || toIndex < 0) return;
    next.splice(fromIndex, 1); next.splice(toIndex, 0, from);
    onChange(reconcileLedgerOrder(module, next));
  };
  if (!ledgerSavedViewsEnabled) return null;
  if (presentation) return <div aria-label="Column order" data-pd-id={`${module}.column-order`}>
    <p className={controlStyles.hint}>Choose which columns to show. Required columns stay visible and Actions stays last.</p>
    <div aria-label="Keyboard column controls" className={controlStyles.columns} role="group">{movable.map((key, index) => {
      const label = labels.get(key) ?? key;
      const visible = presentation.isVisible(key);
      const required = !ledgerHideableColumns[module].has(key);
      const width = presentation.widthOf(key);
      const resize = (delta: number) => presentation.onWidthChange(key, Math.max(96, Math.min(2000, width + delta)));
      return <div className={controlStyles.column} draggable key={key} onDragStart={event => event.dataTransfer.setData("text/plain", key)} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); move(event.dataTransfer.getData("text/plain"), key); }}>
        <label className={controlStyles.visibility}><input aria-label={label} checked={visible} disabled={required} onChange={() => presentation.onToggleVisibility(key)} type="checkbox"/><span>{label}{required ? <small aria-hidden="true"> · Required</small> : null}</span></label>
        {visible ? <div aria-label={`${label} layout`} className={controlStyles.columnActions} role="group">
          <button aria-disabled={index === 0} aria-label={`Move ${label} left`} className={controlStyles.step} onClick={() => { if (index > 0) move(key, movable[index - 1]); }} type="button"><LabLedgerIcon name="arrow_back"/></button>
          <button aria-disabled={index === movable.length - 1} aria-label={`Move ${label} right`} className={controlStyles.step} onClick={() => { if (index < movable.length - 1) move(key, movable[index + 1]); }} type="button"><LabLedgerIcon name="arrow_forward"/></button>
          <button aria-disabled={width <= 96} aria-label={`Narrow ${label}`} className={controlStyles.step} onClick={() => { if (width > 96) resize(-20); }} type="button"><LabLedgerIcon name="remove"/></button>
          <button aria-disabled={width >= 2000} aria-label={`Widen ${label}`} className={controlStyles.step} onClick={() => { if (width < 2000) resize(20); }} type="button"><LabLedgerIcon name="add"/></button>
        </div> : null}
      </div>;
    })}</div>
    <div className={controlStyles.panelActions}><button className={labStyles.secondaryButton} data-pd-id={presentation.restoreId} onClick={presentation.onRestore} type="button">Restore Default Columns</button></div>
  </div>;
  return <div aria-label="Column order" className="ledger-column-order" data-pd-id={`${module}.column-order`}>
    <strong>Column order</strong>
    <p>Drag a column, or use Move left and Move right. Actions stays last.</p>
    <div className="ledger-column-order-list">{movable.map((key, index) => <div className="ledger-column-order-item" draggable key={key} onDragStart={event => event.dataTransfer.setData("text/plain", key)} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); move(event.dataTransfer.getData("text/plain"), key); }}>
      <span aria-hidden="true" className="material-symbols-outlined">drag_indicator</span><span>{labels.get(key)}</span>
      <button aria-label={`Move ${labels.get(key)} left`} className="button-link" disabled={index === 0} onClick={() => move(key, movable[index - 1])} type="button">←</button>
      <button aria-label={`Move ${labels.get(key)} right`} className="button-link" disabled={index === movable.length - 1} onClick={() => move(key, movable[index + 1])} type="button">→</button>
    </div>)}</div>
  </div>;
}

export function ledgerSnapshot(module: CombinedLedgerModule, order: string[], widths: Record<string, number>, visible: Set<string>, filters: Record<string, string>, sort: { key: string; direction: "asc" | "desc" }, search: string, profileFilter = ""): LedgerViewSnapshot {
  const allowed = ledgerColumnContracts[module].map(column => column.key);
  return { version: 1, columns: { order: reconcileLedgerOrder(module, order), widths: Object.fromEntries(Object.entries(widths).filter(([key, value]) => allowed.includes(key) && key !== "actions" && Number.isInteger(value) && value >= 64 && value <= 2000)), hidden: allowed.filter(key => ledgerHideableColumns[module].has(key) && !visible.has(key)) }, filters, sort, search, profile_filter: profileFilter };
}
