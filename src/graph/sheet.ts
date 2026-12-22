import {
  HEADER_HEIGHT,
  SHEET_FLICK_VELOCITY,
  SHEET_HALF_FRACTION,
  SHEET_PEEK_HEIGHT,
  SHEET_TOP_GAP,
} from './constants';
import type { SheetSnap } from './types';

/** Visible height in px of a bottom sheet resting at `snap`. */
export function getSheetHeight(snap: SheetSnap, viewportHeight: number): number {
  if (snap === 'peek') return SHEET_PEEK_HEIGHT;
  if (snap === 'half') return viewportHeight * SHEET_HALF_FRACTION;
  return viewportHeight - HEADER_HEIGHT - SHEET_TOP_GAP;
}

/** CSS counterpart of `getSheetHeight`, so resting sheets follow the viewport. */
function sheetHeightCss(snap: SheetSnap): string {
  if (snap === 'peek') return `${SHEET_PEEK_HEIGHT}px`;
  if (snap === 'half') return `${SHEET_HALF_FRACTION * 100}dvh`;
  return '100%';
}

/** Transform of a full-height sheet resting at `snap`; `null` is off screen. */
export function sheetTransform(snap: SheetSnap | null): string {
  if (snap === null) return 'translateY(calc(100% + 24px))';
  return `translateY(calc(100% - ${sheetHeightCss(snap)}))`;
}

/**
 * Where the sheet rests after a new aesthetic is picked: a user who lowered it
 * to explore the map keeps it low, otherwise the map and details share the
 * screen. Never `full`, which would hide the map move.
 */
export function snapAfterSelect(isOpen: boolean, current: SheetSnap): SheetSnap {
  return isOpen && current === 'peek' ? 'peek' : 'half';
}

/**
 * Resting position for a sheet released with `visible` px on screen, moving at
 * `velocity` px/ms (up is positive). A flick goes to the next stop in its
 * direction, a slow release to the nearest one. `null` means close.
 */
export function snapAfterDrag(
  visible: number,
  velocity: number,
  viewportHeight: number,
  snaps: readonly SheetSnap[]
): SheetSnap | null {
  const stops: Array<{ snap: SheetSnap | null; height: number }> = [
    { snap: null, height: 0 },
    ...snaps.map((snap) => ({ snap, height: getSheetHeight(snap, viewportHeight) })),
  ];
  const last = stops[stops.length - 1];
  if (velocity > SHEET_FLICK_VELOCITY) {
    return (stops.find((s) => s.height > visible) ?? last).snap;
  }
  if (velocity < -SHEET_FLICK_VELOCITY) {
    return (stops.findLast((s) => s.height < visible) ?? stops[0]).snap;
  }
  return stops.reduce((best, s) =>
    Math.abs(s.height - visible) < Math.abs(best.height - visible) ? s : best
  ).snap;
}
