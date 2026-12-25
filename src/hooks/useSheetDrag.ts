import { useRef } from 'react';
import type { MouseEvent, PointerEvent, RefObject } from 'react';
import { SHEET_DRAG_THRESHOLD } from '../graph/constants';
import { getSheetHeight, sheetTransform, snapAfterDrag } from '../graph/sheet';
import type { SheetSnap } from '../graph/types';

export interface UseSheetDragArgs {
  sheetRef: RefObject<HTMLElement | null>;
  /** Allowed resting positions, lowest first. */
  snaps: readonly SheetSnap[];
  onSnapChange: (snap: SheetSnap) => void;
  onClose: () => void;
}

interface SheetDrag {
  pointerId: number;
  startY: number;
  /** Px of the sheet on screen when the drag began. */
  startVisible: number;
  viewportHeight: number;
  dragging: boolean;
  lastY: number;
  lastTime: number;
  /** Smoothed px/ms, up is positive. */
  velocity: number;
}

/** A finger resting this long before lifting is a placement, not a flick. */
const FLICK_MAX_PAUSE_MS = 80;

/**
 * Drag handlers for a bottom sheet's header.
 *
 * The sheet follows the finger through `style.transform`; React state changes
 * only once, when it settles.
 */
export function useSheetDrag({ sheetRef, snaps, onSnapChange, onClose }: UseSheetDragArgs) {
  const dragRef = useRef<SheetDrag | null>(null);
  const suppressClickRef = useRef(false);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const sheet = sheetRef.current;
    const viewport = sheet?.parentElement?.getBoundingClientRect();
    if (!sheet || !viewport || !e.isPrimary || e.button !== 0) return;
    suppressClickRef.current = false;
    // Captured by the pressed element itself, so a plain tap still clicks it.
    (e.target as Element).setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startVisible: viewport.bottom - sheet.getBoundingClientRect().top,
      viewportHeight: viewport.height,
      dragging: false,
      lastY: e.clientY,
      lastTime: e.timeStamp,
      velocity: 0,
    };
  };

  const visibleAt = (drag: SheetDrag, clientY: number) => {
    const full = getSheetHeight('full', drag.viewportHeight);
    return Math.max(0, Math.min(full, drag.startVisible + drag.startY - clientY));
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const sheet = sheetRef.current;
    const drag = dragRef.current;
    if (!sheet || !drag || e.pointerId !== drag.pointerId) return;

    if (!drag.dragging) {
      if (Math.abs(e.clientY - drag.startY) < SHEET_DRAG_THRESHOLD) return;
      drag.dragging = true;
      sheet.style.transition = 'none';
    }

    const elapsed = e.timeStamp - drag.lastTime;
    if (elapsed > 0) {
      const instant = (drag.lastY - e.clientY) / elapsed;
      drag.velocity = drag.velocity * 0.4 + instant * 0.6;
      drag.lastY = e.clientY;
      drag.lastTime = e.timeStamp;
    }
    sheet.style.transform = `translateY(calc(100% - ${visibleAt(drag, e.clientY)}px))`;
  };

  const release = (e: PointerEvent<HTMLElement>) => {
    const sheet = sheetRef.current;
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    if (!sheet || !drag.dragging) return;
    suppressClickRef.current = true;

    const isFlick = e.type === 'pointerup' && e.timeStamp - drag.lastTime < FLICK_MAX_PAUSE_MS;
    const next = snapAfterDrag(
      visibleAt(drag, drag.lastY),
      isFlick ? drag.velocity : 0,
      drag.viewportHeight,
      snaps
    );
    // Written here too: React skips the style when it settles where it started.
    sheet.style.transition = '';
    sheet.style.transform = sheetTransform(next);
    if (next === null) onClose();
    else onSnapChange(next);
  };

  /** Swallows the click browsers may send after a drag that began on a button. */
  const onClickCapture = (e: MouseEvent<HTMLElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: release,
    onPointerCancel: release,
    onClickCapture,
  };
}
