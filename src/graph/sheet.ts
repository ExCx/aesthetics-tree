import { HEADER_HEIGHT, SHEET_HALF_FRACTION, SHEET_PEEK_HEIGHT, SHEET_TOP_GAP } from './constants';
import type { SheetSnap } from './types';

/** Visible height in px of a bottom sheet resting at `snap`. */
export function getSheetHeight(snap: SheetSnap, viewportHeight: number): number {
  if (snap === 'peek') return SHEET_PEEK_HEIGHT;
  if (snap === 'half') return viewportHeight * SHEET_HALF_FRACTION;
  return viewportHeight - HEADER_HEIGHT - SHEET_TOP_GAP;
}

/**
 * Where the sheet rests after a new aesthetic is picked: a user who lowered it
 * to explore the map keeps it low, otherwise the map and details share the
 * screen. Never `full`, which would hide the map move.
 */
export function snapAfterSelect(isOpen: boolean, current: SheetSnap): SheetSnap {
  return isOpen && current === 'peek' ? 'peek' : 'half';
}
