import {
  DRAWER_SHORT_FRACTION,
  DRAWER_WIDTH,
  FIT_MAX_SCALE,
  FOCUS_MAX_SCALE,
  FOCUS_MIN_SCALE,
  GLIDE_EASING,
  HEADER_HEIGHT,
  INITIAL_SCALE,
  MAX_SCALE,
  MIN_SCALE,
  PAN_MIN_VISIBLE_FRACTION,
  REVEAL_MARGIN,
  SHORT_VIEWPORT_HEIGHT,
} from '../graph/constants';
import { getSheetHeight } from '../graph/sheet';
import type { CameraState, LayoutBounds, PanelState } from '../graph/types';

/**
 * Pure camera math shared by wheel zoom, button zoom, pinch zoom, fit-view and
 * focus-node. No React, no DOM reads: pass the viewport size in.
 */
export interface ViewportSize {
  width: number;
  height: number;
}

/** Screen px covered by the inspector at each edge of the viewport. */
export interface ViewportInsets {
  right: number;
  bottom: number;
}

export interface CameraTarget {
  x: number;
  y: number;
  scale: number;
}

/** Allowed camera translation (screen px) that keeps the graph on screen. */
export interface PanLimits {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function createCameraState(scale: number = INITIAL_SCALE): CameraState {
  return { x: 0, y: 0, scale, targetX: 0, targetY: 0, targetScale: scale, gliding: false };
}

export function clampScale(scale: number, minScale: number): number {
  return Math.max(minScale, Math.min(MAX_SCALE, scale));
}

/** Map area covered by the inspector, as a side drawer or a bottom sheet. */
export function computeViewportInsets(
  viewport: ViewportSize,
  panel: PanelState
): ViewportInsets {
  if (!panel.open) return { right: 0, bottom: 0 };
  if (panel.isSheet) {
    // A full sheet hides the map, so frame it for when the sheet comes down.
    const snap = panel.snap === 'full' ? 'half' : panel.snap;
    return { right: 0, bottom: getSheetHeight(snap, viewport.height) };
  }
  const right =
    viewport.height <= SHORT_VIEWPORT_HEIGHT
      ? Math.min(DRAWER_WIDTH, viewport.width * DRAWER_SHORT_FRACTION)
      : DRAWER_WIDTH;
  return { right, bottom: 0 };
}

/** Viewport area available after the fixed header and the inspector. */
export function availableViewport(
  viewport: ViewportSize,
  insets: ViewportInsets
): { availW: number; availH: number } {
  return {
    availW: Math.max(200, viewport.width - insets.right),
    availH: Math.max(200, viewport.height - HEADER_HEIGHT - insets.bottom),
  };
}

/** Scale at which the whole graph fits the available area, unclamped. */
function computeFitScale(bounds: LayoutBounds, availW: number, availH: number): number {
  const graphW = Math.max(400, bounds.maxX - bounds.minX);
  const graphH = Math.max(400, bounds.maxY - bounds.minY);
  return Math.min(availW / graphW, availH / graphH) * 0.92;
}

/**
 * Furthest zoom-out. Small screens may go below `MIN_SCALE`, but only until the
 * whole map is visible.
 */
export function computeMinScale(bounds: LayoutBounds, viewport: ViewportSize): number {
  const { availW, availH } = availableViewport(viewport, { right: 0, bottom: 0 });
  return Math.min(MIN_SCALE, computeFitScale(bounds, availW, availH));
}

/** Scale + translation that frames the whole graph (animated fit-view). */
export function computeFitView(
  bounds: LayoutBounds,
  viewport: ViewportSize,
  insets: ViewportInsets
): CameraTarget {
  const { availW, availH } = availableViewport(viewport, insets);

  const scale = Math.max(
    computeMinScale(bounds, viewport),
    Math.min(FIT_MAX_SCALE, computeFitScale(bounds, availW, availH))
  );

  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;

  return {
    x: availW / 2 - centerX * scale,
    y: HEADER_HEIGHT + availH / 2 - centerY * scale,
    scale,
  };
}

/**
 * Scale + translation that centers one node without zooming out.
 * Focusing a node also selects it, so pass the insets of the open inspector.
 */
export function computeFocusView(
  node: { x: number; y: number },
  viewport: ViewportSize,
  insets: ViewportInsets,
  currentTargetScale: number
): CameraTarget {
  const { availW, availH } = availableViewport(viewport, insets);
  const scale = Math.max(
    FOCUS_MIN_SCALE,
    Math.min(FOCUS_MAX_SCALE, currentTargetScale)
  );

  return {
    x: availW / 2 - node.x * scale,
    y: HEADER_HEIGHT + availH / 2 - node.y * scale,
    scale,
  };
}

/**
 * Target that centers `node` in the visible map area at the current zoom, or
 * `null` when it is already comfortably visible there.
 */
export function computeRevealView(
  camera: CameraState,
  node: { x: number; y: number },
  viewport: ViewportSize,
  insets: ViewportInsets
): CameraTarget | null {
  const { availW, availH } = availableViewport(viewport, insets);
  const scale = camera.targetScale;
  const sx = node.x * scale + camera.targetX;
  const sy = node.y * scale + camera.targetY - HEADER_HEIGHT;
  const isVisible =
    sx >= REVEAL_MARGIN &&
    sx <= availW - REVEAL_MARGIN &&
    sy >= REVEAL_MARGIN &&
    sy <= availH - REVEAL_MARGIN;
  if (isVisible) return null;
  return {
    x: availW / 2 - node.x * scale,
    y: HEADER_HEIGHT + availH / 2 - node.y * scale,
    scale,
  };
}

/** Zoom around a screen-space anchor point (mutates the camera target). */
export function zoomCameraAt(
  camera: CameraState,
  screenX: number,
  screenY: number,
  factor: number,
  minScale: number
): void {
  const newScale = clampScale(camera.targetScale * factor, minScale);

  const worldX = (screenX - camera.targetX) / camera.targetScale;
  const worldY = (screenY - camera.targetY) / camera.targetScale;

  camera.targetScale = newScale;
  camera.targetX = screenX - worldX * newScale;
  camera.targetY = screenY - worldY * newScale;
  camera.gliding = false;
}

/** Freezes the camera where it currently is, ending any animation. */
export function stopCamera(camera: CameraState): void {
  camera.targetX = camera.x;
  camera.targetY = camera.y;
  camera.targetScale = camera.scale;
  camera.gliding = false;
}

/** Lets the map coast after a flick released at `vx`, `vy` screen px/ms. */
export function glideCamera(camera: CameraState, vx: number, vy: number): void {
  // Distance at which the first eased frame moves exactly as fast as the finger.
  const reach = 1000 / 60 / GLIDE_EASING;
  camera.targetX = camera.x + vx * reach;
  camera.targetY = camera.y + vy * reach;
  camera.gliding = true;
}

/** Applies a computed target, keeping the eased current values untouched. */
export function setCameraTarget(camera: CameraState, target: CameraTarget): void {
  camera.targetX = target.x;
  camera.targetY = target.y;
  camera.targetScale = target.scale;
  camera.gliding = false;
}

/** Snaps the camera (used on initial fit, where no easing should occur). */
export function snapCamera(camera: CameraState, target: CameraTarget): void {
  camera.x = target.x;
  camera.y = target.y;
  camera.scale = target.scale;
  camera.targetX = target.x;
  camera.targetY = target.y;
  camera.targetScale = target.scale;
  camera.gliding = false;
}

/**
 * Allowed camera translation along one axis.
 *
 * The visible world span `viewportScreen / scale` must overlap the content
 * range by at least `PAN_MIN_VISIBLE_FRACTION` of itself (capped at the content
 * extent, so a fully-fitted graph simply cannot be panned off screen).
 *
 * @param contentMin/contentMax content range in world units
 * @param offsetScreen  screen coordinate where the available area starts
 * @param viewportScreen size of the available area in screen px
 */
function axisCameraRange(
  contentMin: number,
  contentMax: number,
  offsetScreen: number,
  viewportScreen: number,
  scale: number
): { min: number; max: number } {
  const contentExtent = Math.max(1, contentMax - contentMin);
  const viewWorld = viewportScreen / scale;
  const minOverlap = Math.min(contentExtent, viewWorld * PAN_MIN_VISIBLE_FRACTION);

  const min = offsetScreen - (contentMax - minOverlap) * scale;
  const max = offsetScreen + viewportScreen - (contentMin + minOverlap) * scale;
  return min <= max ? { min, max } : { min: max, max: min };
}

/**
 * Camera translation limits that stop the user from panning into an empty void.
 * Uses the same available viewport as `computeFitView`, so a fitted graph
 * remains exactly centred instead of being nudged by the clamp.
 */
export function computePanLimits(
  bounds: LayoutBounds,
  viewport: ViewportSize,
  scale: number,
  insets: ViewportInsets
): PanLimits {
  const k = Number.isFinite(scale) && scale > 0 ? scale : INITIAL_SCALE;
  const { availW, availH } = availableViewport(viewport, insets);
  const x = axisCameraRange(bounds.minX, bounds.maxX, 0, availW, k);
  const y = axisCameraRange(bounds.minY, bounds.maxY, HEADER_HEIGHT, availH, k);
  return { minX: x.min, maxX: x.max, minY: y.min, maxY: y.max };
}

function clampValue(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/**
 * Clamps both the eased camera and its animation target into `bounds`.
 * Called after every user-driven pan/zoom so no gesture can escape the graph.
 */
export function clampCameraToBounds(
  camera: CameraState,
  bounds: LayoutBounds,
  viewport: ViewportSize,
  insets: ViewportInsets
): void {
  const current = computePanLimits(bounds, viewport, camera.scale, insets);
  // `clampValue` maps non-finite input to the lower limit, so a poisoned camera
  // can never keep a NaN transform.
  camera.x = clampValue(camera.x, current.minX, current.maxX);
  camera.y = clampValue(camera.y, current.minY, current.maxY);

  const target = computePanLimits(bounds, viewport, camera.targetScale, insets);
  camera.targetX = clampValue(camera.targetX, target.minX, target.maxX);
  camera.targetY = clampValue(camera.targetY, target.minY, target.maxY);
}
