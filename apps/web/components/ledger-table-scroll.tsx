"use client";

import { type ReactNode, useCallback, useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "@/components/design-lab-connected.module.css";
import { LedgerCellReviewPopover } from "@/components/ledger-cell-review-popover";
import { installLedgerGridPan } from "@/lib/ledger-grid-pan";

type LedgerTableScrollProps = {
  children: ReactNode;
  className?: string;
  dataPdId: string;
  protectedCellId?: string;
  visualV2?: boolean;
  narrowDetail?: boolean;
  mode?: "read-only" | "editable";
  cellNavigation?: { label: string; onActivate: (rowId: string, column: string, anchor: HTMLElement) => void | { reason: string; title?: string; context?: string; actionLabel?: string; onReview: () => void }; onSelect?: (rowId: string) => void };
};

type ArrowAnchor = {
  left: number;
  right: number;
  top: number;
};

const CONTROL_SIZE_PX = 40;
const CONTROL_GUTTER_PX = 10;
const VIEWPORT_GUTTER_PX = 8;

/** Keeps wide operational tables reachable without relying on a tiny scrollbar. */
export function LedgerTableScroll({
  children,
  className = "",
  dataPdId,
  protectedCellId,
  visualV2 = false,
  narrowDetail = false,
  cellNavigation,
  mode = cellNavigation ? "editable" : "read-only",
}: LedgerTableScrollProps) {
  const ref = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState({
    hasOverflow: false,
    left: false,
    right: false,
  });
  const [arrowAnchor, setArrowAnchor] = useState<ArrowAnchor | null>(null);
  const [review, setReview] = useState<{ reason: string; title?: string; context?: string; actionLabel?: string; onReview: () => void; anchor: HTMLElement } | null>(null);
  const dismissReview = useCallback((restoreFocus: boolean) => {
    setReview(current => {
      if (restoreFocus && current?.anchor.isConnected) requestAnimationFrame(() => current.anchor.focus({ preventScroll: true }));
      return null;
    });
  }, []);
  const instructionsId = useId();
  const activateCell = useEffectEvent((cell: HTMLTableCellElement) => {
    const result = cellNavigation?.onActivate(cell.dataset.ledgerRow!, cell.dataset.ledgerColumn!, cell);
    setReview(result && "reason" in result ? { ...result, anchor: cell } : null);
  });
  const notifySelection = useEffectEvent((cell: HTMLTableCellElement) => {
    cellNavigation?.onSelect?.(cell.dataset.ledgerRow!);
  });
  const navigationLabel = mode === "editable" ? cellNavigation?.label : undefined;

  useEffect(() => {
    const element = ref.current;
    if (!element || document.documentElement.dataset.uxShell !== "v2") return;
    element.tabIndex = 0;
    element.setAttribute("role", "region");
    element.setAttribute("aria-label", mode === "read-only" ? "Report table — Use Left and Right Arrows to Scroll" : "Ledger table — Use Left and Right Arrows to Scroll");
    if (navigationLabel) {
      element.setAttribute("aria-label", `${navigationLabel} spreadsheet`);
      element.setAttribute("aria-describedby", instructionsId);
    }
    let selectedCell: HTMLTableCellElement | null = null;
    const cells = () => [...element.querySelectorAll<HTMLTableCellElement>("td[data-ledger-row][data-ledger-column]")];
    const initialiseCells = () => {
      const available = cells();
      if (selectedCell && !available.includes(selectedCell)) selectedCell = null;
      available.forEach((cell, index) => { cell.tabIndex = selectedCell ? cell === selectedCell ? 0 : -1 : index === 0 ? 0 : -1; });
    };
    const selectCell = (cell: HTMLTableCellElement, focus = true) => {
      setReview(null);
      selectedCell?.removeAttribute("data-ledger-selected");
      selectedCell = cell;
      cell.dataset.ledgerSelected = "true";
      notifySelection(cell);
      initialiseCells();
      if (focus) cell.focus({ preventScroll: true });
    };
    const cellFor = (target: EventTarget | null) => {
      if (!navigationLabel || !(target instanceof Element) || target.closest('a,button,input,select,textarea,[contenteditable="true"],[role="button"],[role="combobox"]')) return null;
      const cell = target.closest<HTMLTableCellElement>("td[data-ledger-row][data-ledger-column]");
      return cell && element.contains(cell) ? cell : null;
    };
    const clearSelection = (event: Event) => {
      if (event.target instanceof Node && !element.contains(event.target) && !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], [data-pd-id="ledger.floating-editor"]')) {
        selectedCell?.removeAttribute("data-ledger-selected");
      }
    };
    const pan = mode === "editable" || visualV2 ? installLedgerGridPan(element) : null;
    const focused = (event: FocusEvent) => {
      const cell = cellFor(event.target);
      // Pointer focus arrives before the movement threshold is known. A click
      // selects below; a completed pan must leave the row selection untouched.
      if (cell && event.target === cell && !pan?.isPending()) selectCell(cell, false);
    };
    const activate = (event: MouseEvent) => {
      const cell = cellFor(event.target);
      if (!cell) return;
      event.preventDefault();
      event.stopPropagation();
      selectCell(cell);
      activateCell(cell);
    };
    const click = (event: MouseEvent) => {
      if (event.type === "auxclick" && event.button === 1) event.preventDefault();
      if (event.type !== "click" || event.button !== 0) return;
      const cell = cellFor(event.target);
      if (!cell) return;
      event.stopPropagation();
      selectCell(cell);
    };
    const keyboard = (event: KeyboardEvent) => {
      const cell = cellFor(event.target);
      if (cell && event.target === cell && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
        event.preventDefault();
        void navigator.clipboard?.writeText(cell.innerText.trim());
        return;
      }
      if (cell && event.target === cell && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        if (["Enter", "F2"].includes(event.key)) {
          event.preventDefault(); event.stopPropagation(); activateCell(cell); return;
        }
        if (event.key === "Escape") {
          cell.removeAttribute("data-ledger-selected"); event.stopPropagation(); return;
        }
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
          event.preventDefault(); event.stopPropagation();
          const row = cell.parentElement;
          const rowCells = row ? [...row.querySelectorAll<HTMLTableCellElement>("td[data-ledger-column]")] : [];
          const index = rowCells.indexOf(cell);
          let adjacent = event.key === "ArrowUp" ? row?.previousElementSibling : row?.nextElementSibling;
          while (adjacent?.hasAttribute("data-ledger-warning-detail")) adjacent = event.key === "ArrowUp" ? adjacent.previousElementSibling : adjacent.nextElementSibling;
          const target = event.key === "Home" ? rowCells[0]
            : event.key === "End" ? rowCells.at(-1)
            : event.key === "ArrowLeft" ? rowCells[index - 1]
            : event.key === "ArrowRight" ? rowCells[index + 1]
            : [...adjacent?.querySelectorAll<HTMLTableCellElement>("td[data-ledger-column]") ?? []].find(item => item.dataset.ledgerColumn === cell.dataset.ledgerColumn);
          if (target) {
            selectCell(target);
            target.scrollIntoView({ block: "nearest", inline: "nearest" });
            // Native scrolling does not account for the sticky Actions column.
            const actions = target.parentElement?.lastElementChild;
            const actionBounds = actions?.getBoundingClientRect();
            const bounds = target.getBoundingClientRect();
            if (actions && getComputedStyle(actions).position === "sticky" && actionBounds) {
              const viewport = element.getBoundingClientRect();
              const available = actionBounds.left - viewport.left;
              if (bounds.width > available) {
                // Preserve existing column widths at narrow viewports: maximise
                // the visible cell fragment instead of hiding it under Actions.
                element.scrollLeft += bounds.left + bounds.width / 2 - (viewport.left + available / 2);
              } else if (bounds.right > actionBounds.left) {
                element.scrollLeft += bounds.right - actionBounds.left;
              }
            }
          }
          return;
        }
      }
      if (event.target !== element || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      element.scrollBy({ left: event.key === "ArrowRight" ? 120 : -120, behavior: "auto" });
    };
    element.addEventListener("click", click, true);
    element.addEventListener("auxclick", click, true);
    element.addEventListener("keydown", keyboard);
    element.addEventListener("dblclick", activate, true);
    element.addEventListener("focusin", focused);
    document.addEventListener("pointerdown", clearSelection, true);
    const cellObserver = new MutationObserver(initialiseCells);
    if (navigationLabel) { initialiseCells(); cellObserver.observe(element, { childList: true, subtree: true }); }
    return () => {
      pan?.dispose();
      element.removeAttribute("tabindex");
      element.removeAttribute("role");
      element.removeAttribute("aria-label");
      element.removeAttribute("aria-describedby");
      cells().forEach(cell => { cell.removeAttribute("tabindex"); cell.removeAttribute("data-ledger-selected"); });
      cellObserver.disconnect();
      element.removeEventListener("click", click, true);
      element.removeEventListener("auxclick", click, true);
      element.removeEventListener("keydown", keyboard);
      element.removeEventListener("dblclick", activate, true);
      element.removeEventListener("focusin", focused);
      document.removeEventListener("pointerdown", clearSelection, true);
    };
  }, [instructionsId, mode, navigationLabel, visualV2]);

  useEffect(() => {
    const element = ref.current;
    const wrapper = wrapperRef.current;
    if (!element || !wrapper) return;

    const update = () => {
      const maximum = Math.max(0, element.scrollWidth - element.clientWidth);
      const hasOverflow = maximum > 2;
      setScrollState({
        hasOverflow,
        left: element.scrollLeft > 2,
        right: maximum - element.scrollLeft > 2,
      });

      const bounds = wrapper.getBoundingClientRect();
      const visibleTop = Math.max(VIEWPORT_GUTTER_PX, bounds.top + VIEWPORT_GUTTER_PX);
      const visibleBottom = Math.min(
        window.innerHeight - VIEWPORT_GUTTER_PX,
        bounds.bottom - VIEWPORT_GUTTER_PX,
      );
      const visibleHeight = visibleBottom - visibleTop;
      if (!hasOverflow || visibleHeight < CONTROL_SIZE_PX) {
        setArrowAnchor(null);
        return;
      }

      const minimumLeft = VIEWPORT_GUTTER_PX;
      const maximumLeft = window.innerWidth - CONTROL_SIZE_PX - VIEWPORT_GUTTER_PX;
      setArrowAnchor({
        left: Math.max(
          minimumLeft,
          Math.min(maximumLeft, bounds.left + CONTROL_GUTTER_PX),
        ),
        right: Math.max(
          minimumLeft,
          Math.min(
            maximumLeft,
            bounds.right - CONTROL_GUTTER_PX - CONTROL_SIZE_PX,
          ),
        ),
        top: visibleTop + visibleHeight / 2,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    observer.observe(wrapper);
    element.addEventListener("scroll", update, { passive: true });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const scroll = (direction: -1 | 1) => {
    const element = ref.current;
    if (!element) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollBy({
      left: element.clientWidth * direction * 0.72,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const controls =
    !visualV2 && typeof document !== "undefined" && arrowAnchor && scrollState.hasOverflow
      ? createPortal(
          <div
            aria-label="Table horizontal navigation"
            className="ledger-table-scroll-controls"
            data-pd-id={`${dataPdId}.scroll-controls`}
          >
            <button
              aria-label="Scroll table left"
              className="ledger-table-scroll-arrow ledger-table-scroll-arrow-left"
              data-pd-id={`${dataPdId}.scroll-left`}
              disabled={!scrollState.left}
              onClick={() => scroll(-1)}
              style={{ left: arrowAnchor.left, top: arrowAnchor.top }}
              type="button"
            >
              <span aria-hidden="true" className="material-symbols-outlined">chevron_left</span>
            </button>
            <button
              aria-label="Scroll table right"
              className="ledger-table-scroll-arrow ledger-table-scroll-arrow-right"
              data-pd-id={`${dataPdId}.scroll-right`}
              disabled={!scrollState.right}
              onClick={() => scroll(1)}
              style={{ left: arrowAnchor.right, top: arrowAnchor.top }}
              type="button"
            >
              <span aria-hidden="true" className="material-symbols-outlined">chevron_right</span>
            </button>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={`ledger-table-scroll-wrap ${narrowDetail ? styles.tableHiddenForDetail : ""} ${className}`.trim()} ref={wrapperRef}>
      {cellNavigation ? <span className="sr-only" id={instructionsId}>Use arrow keys, Home or End to select a cell. Press Enter or F2, or double-click, to open the existing {cellNavigation.label} editor. Press Control C or Command C to copy selected cell text. Escape clears cell selection.</span> : null}
      {review ? <LedgerCellReviewPopover anchor={review.anchor} dataPdId={protectedCellId ?? `${dataPdId}.protected-cell`} onDismiss={dismissReview} onReview={review.onReview} reason={review.reason} title={review.title} context={review.context} actionLabel={review.actionLabel} /> : null}
      <div className={`table-scroll${visualV2 ? ` ${styles.tableScroll}${mode === "read-only" ? ` ${styles.readOnlyTableScroll}` : ""}` : ""}`} data-pd-id={dataPdId} ref={ref}>
        {children}
      </div>
      {controls}
    </div>
  );
}

/** Retains the legacy table host when V2 is disabled. */
export function ReadOnlyTableRegion({ children, className = "table-shell", dataPdId, visualV2 }: {
  children: ReactNode;
  className?: string;
  dataPdId: string;
  visualV2: boolean;
}) {
  return visualV2 ? <LedgerTableScroll className={className} dataPdId={dataPdId} mode="read-only" visualV2>{children}</LedgerTableScroll>
    : <div className={className}>{children}</div>;
}
