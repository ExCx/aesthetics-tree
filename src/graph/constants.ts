/**
 * Tuning constants shared by the layout engine, the renderer and the
 * O(1) hit-tester.
 *
 * Anything in here is a *frame-independent* value. Per-frame values belong in
 * the render functions, not in this module.
 */

import type { LayoutGrid } from './types';

// ---------------------------------------------------------------------------
// Layout geometry (precomputed, never measured per frame)
// ---------------------------------------------------------------------------
export const NODE_W = 156;
export const NODE_H = 36;
export const H_GAP = 26;
export const SUBROW_H = 54;
export const ERA_PADDING_Y = 36;
/** Fits wide screens. */
export const LANDSCAPE_GRID: LayoutGrid = { columns: 34, sideMargin: 180 };
/** Fits upright phones: time runs down the screen instead of along it. */
export const PORTRAIT_GRID: LayoutGrid = { columns: 14, sideMargin: 60 };

/** 256×256 spatial hash cell size. Must match layout insertion + hit-testing. */
export const SPATIAL_CELL_SIZE = 256;

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
/** Furthest zoom-out, unless the whole map needs less (see `computeMinScale`). */
export const MIN_SCALE = 0.14;
export const MAX_SCALE = 3.5;
export const INITIAL_SCALE = 0.85;
export const WHEEL_ZOOM_STEP = 1.16;
export const BUTTON_ZOOM_STEP = 1.28;
export const CAMERA_EASING = 0.24;
/** Slower easing (per 60 Hz frame) of a map that keeps gliding after a flick. */
export const GLIDE_EASING = 0.06;
/** Release speed (px/ms) from which a pan glides on. */
export const GLIDE_MIN_VELOCITY = 0.25;
export const DOUBLE_TAP_ZOOM_STEP = 2;
export const DOUBLE_TAP_MAX_MS = 300;
export const DOUBLE_TAP_MAX_DISTANCE = 32;
/** Finger travel (px) that still counts as a tap. */
export const TOUCH_TAP_SLOP = 8;

/** Reach (screen px) of a dot for the mouse and for a fingertip. */
export const MOUSE_HIT_RADIUS = 12;
export const TOUCH_HIT_RADIUS = 22;
/** Extra reach (world units) around a card for touch: half the row gap. */
export const TOUCH_CARD_PADDING = 9;
export const FIT_MAX_SCALE = 1.05;

export const FOCUS_MIN_SCALE = 0.95;
export const FOCUS_MAX_SCALE = 1.35;

/** Header height reserved at the top of the viewport when fitting/focusing. */
export const HEADER_HEIGHT = 56;
/**
 * Minimum fraction of the available viewport that must still overlap the graph
 * bounds while panning. 0.5 lets a node at the outermost edge be centred while
 * making it impossible to drag the map into a fully blank screen.
 */
export const PAN_MIN_VISIBLE_FRACTION = 0.5;
/** Map width reserved for the right-hand inspector drawer. */
export const DRAWER_WIDTH = 380;
/** Viewports at most this tall (phones held sideways) get a narrower drawer. */
export const SHORT_VIEWPORT_HEIGHT = 500;
export const SHORT_MEDIA_QUERY = `(max-height: ${SHORT_VIEWPORT_HEIGHT}px)`;
/** Drawer share of the width on those short viewports. */
export const DRAWER_SHORT_FRACTION = 0.45;

// ---------------------------------------------------------------------------
// Bottom sheet (phones held upright)
// ---------------------------------------------------------------------------
/** Panels are bottom sheets when this matches. Mirrors `sheet:` in index.css. */
export const SHEET_MEDIA_QUERY =
  '(max-width: 639px), (max-width: 767px) and (orientation: portrait)';
/** Visible height of a lowered sheet: handle, title and relation counts. */
export const SHEET_PEEK_HEIGHT = 96;
export const SHEET_HALF_FRACTION = 0.5;
/** Gap between the header and a fully raised sheet. */
export const SHEET_TOP_GAP = 8;
/** Vertical px before a touch on the sheet's header becomes a drag. */
export const SHEET_DRAG_THRESHOLD = 6;
/** Release speed (px/ms) from which a drag counts as a flick. */
export const SHEET_FLICK_VELOCITY = 0.4;
/** Distance a selected node keeps from the edge of the visible map area. */
export const REVEAL_MARGIN = 40;

// ---------------------------------------------------------------------------
// Typography (fonts are assigned far more often than labels are measured)
// ---------------------------------------------------------------------------
export const FONT_FAMILY = 'Inter, system-ui, sans-serif';
export const BADGE_FONT = `600 10px ${FONT_FAMILY}`;
export const CARD_LABEL_FONT_BOLD = `700 12px ${FONT_FAMILY}`;
export const CARD_LABEL_FONT_MEDIUM = `500 12px ${FONT_FAMILY}`;
export const LANE_LABEL_FONT = `700 11px ${FONT_FAMILY}`;
export const LANE_COUNT_FONT = `500 10px ${FONT_FAMILY}`;
export const COMPACT_DECADE_FONT = `700 10px ${FONT_FAMILY}`;

// ---------------------------------------------------------------------------
// Canvas palette
// ---------------------------------------------------------------------------
export const CANVAS_BG = '#090d16';
export const LANE_BG_EVEN = '#0d1322';
export const LANE_BG_ODD = '#090d16';
export const LANE_DIVIDER = 'rgba(51, 65, 85, 0.35)';

export const COLOR_SELECTED = '#f472b6';
export const COLOR_ANCESTOR = '#f59e0b';
export const COLOR_DESCENDANT = '#06b6d4';
export const COLOR_PEER = '#a855f7';
export const COLOR_SEARCH = '#e879f9';
