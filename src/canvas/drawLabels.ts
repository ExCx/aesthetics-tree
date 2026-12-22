import {
  COMPACT_DECADE_FONT,
  FONT_FAMILY,
  HEADER_HEIGHT,
  LANE_COUNT_FONT,
  LANE_LABEL_FONT,
} from '../graph/constants';
import type { LabelBox, LabelCandidate, Swimlane } from '../graph/types';
import { drawRoundedRect } from './primitives';

export interface DotLabelArgs {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  k: number;
  camX: number;
  camY: number;
  hasSelection: boolean;
  candidates: LabelCandidate[];
  /**
   * Narrow maps only: titles shift sideways, still touching their dot's column,
   * to stay whole between the decade labels and the right edge.
   */
  keepInView: boolean;
}

const COMPACT_DECADE_HEIGHT = 14;
/** Holds "1970s"; the two word labels get `COMPACT_DECADE_WIDTH_LONG`. */
const COMPACT_DECADE_WIDTH = 34;
const COMPACT_DECADE_WIDTH_LONG = 50;

/**
 * Inverse-zoom readable titles rendered in SCREEN space above each dot.
 *
 * Kept out of the world transform so typography stays crisp and font sizes are
 * zoom-independent. Truncation is char-based (using the pre-measured
 * `labelWidth`), so this pass never calls `measureText`. Returns the drawn
 * boxes so touch can treat a title as part of its node.
 */
export function drawDotLabels({
  ctx,
  width,
  height,
  k,
  camX,
  camY,
  hasSelection,
  candidates,
  keepInView,
}: DotLabelArgs): LabelBox[] {
  if (candidates.length === 0) return [];

  candidates.sort((a, b) => {
    const scoreA =
      (a.isSelected || a.isHovered ? 10000 : 0) +
      (a.isInFamily || a.isSearchMatch ? 5000 : 0) +
      (5 - a.node.tier) * 500 +
      a.node.pagerank * 2000 +
      a.node.degree * 0.5;
    const scoreB =
      (b.isSelected || b.isHovered ? 10000 : 0) +
      (b.isInFamily || b.isSearchMatch ? 5000 : 0) +
      (5 - b.node.tier) * 500 +
      b.node.pagerank * 2000 +
      b.node.degree * 0.5;
    return scoreB - scoreA;
  });

  // Inverse-zoom screen font size: starts large (~14.5px) at far zoom (20%) and tapers to 11.5px by 80% zoom
  const screenFontPx = Math.round(Math.max(11.5, Math.min(15, 15.5 - k * 5)) * 2) / 2;
  ctx.font = `600 ${screenFontPx}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const placedScreenBoxes: LabelBox[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[i];
    const screenX = item.node.x * k + camX;
    const screenY = item.node.y * k + camY;
    const dotScreenRadius = item.radius * k;

    // Position label cleanly ABOVE the node dot
    const labelBottomY = screenY - dotScreenRadius - 5;
    const pillH = screenFontPx + 6;

    // Pill width comes from the pre-measured label width scaled to the current
    // screen font size; full titles are never truncated or width-capped.
    const pillW = Math.max(24, (item.node.labelWidth || 70) * (screenFontPx / 12) + 14);
    const labelText = item.node.label;

    let boxLeft = screenX - pillW / 2;
    if (keepInView) {
      // Bounded by the dot, so titles leave the screen with it.
      const dotEdge = dotScreenRadius + 2;
      boxLeft = Math.max(boxLeft, Math.min(COMPACT_DECADE_WIDTH + 2, screenX - dotEdge));
      boxLeft = Math.min(boxLeft, Math.max(width - 4 - pillW, screenX + dotEdge - pillW));
    }
    const boxRight = boxLeft + pillW;
    const boxTop = labelBottomY - pillH;
    const boxBottom = labelBottomY;

    // Tight screen-bounds frustum check for labels
    if (boxRight < 0 || boxLeft > width || boxBottom < HEADER_HEIGHT || boxTop > height) {
      continue;
    }

    const collides =
      !item.isSelected &&
      !item.isHovered &&
      placedScreenBoxes.some(
        (b) =>
          boxLeft < b.right + 4 &&
          boxRight > b.left - 4 &&
          boxTop < b.bottom + 2 &&
          boxBottom > b.top - 2
      );
    if (collides) continue;
    placedScreenBoxes.push({
      node: item.node,
      left: boxLeft,
      right: boxRight,
      top: boxTop,
      bottom: boxBottom,
    });

    const isDimmedLabel =
      hasSelection &&
      !item.isInFamily &&
      !item.isSelected &&
      !item.isHovered &&
      !item.isSearchMatch;

    ctx.globalAlpha = isDimmedLabel ? 0.35 : 1;
    ctx.fillStyle =
      item.isSelected || item.isHovered
        ? 'rgba(30, 27, 75, 0.92)'
        : 'rgba(9, 13, 22, 0.86)';
    ctx.fillRect(boxLeft, boxTop, pillW, pillH);

    if (item.isSelected || item.isHovered || item.isInFamily || item.isSearchMatch) {
      ctx.strokeStyle = item.isSelected
        ? '#f472b6'
        : item.isHovered || item.isSearchMatch
        ? '#e879f9'
        : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(boxLeft, boxTop, pillW, pillH);
    }

    ctx.fillStyle =
      item.isSelected || item.isHovered
        ? '#ffffff'
        : item.isInFamily || item.isSearchMatch
        ? '#f8fafc'
        : item.node.tier === 1
        ? '#f1f5f9'
        : '#cbd5e1';
    ctx.fillText(labelText, boxLeft + pillW / 2, boxTop + pillH / 2 + 0.5);
  }
  ctx.globalAlpha = 1;
  return placedScreenBoxes;
}

export interface DecadeBadgeArgs {
  ctx: CanvasRenderingContext2D;
  height: number;
  k: number;
  camY: number;
  swimlanes: Swimlane[];
}

/** Sticky left-edge decade badges, drawn in screen space. */
export function drawDecadeBadges({
  ctx,
  height,
  k,
  camY,
  swimlanes,
}: DecadeBadgeArgs): void {
  for (let i = 0; i < swimlanes.length; i++) {
    const lane = swimlanes[i];
    const screenTop = lane.top * k + camY;
    const screenBottom = lane.bottom * k + camY;
    if (screenBottom < HEADER_HEIGHT || screenTop > height) continue;

    const badgeY = Math.max(
      HEADER_HEIGHT + 10,
      Math.min(screenBottom - 26, screenTop + 10)
    );
    drawRoundedRect(ctx, 14, badgeY, 96, 22, 6);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(24, badgeY + 11, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = lane.color;
    ctx.fill();

    ctx.font = LANE_LABEL_FONT;
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(lane.label, 33, badgeY + 11.5);

    ctx.font = LANE_COUNT_FONT;
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    ctx.fillText(String(lane.count), 103, badgeY + 11.5);
  }
}

/**
 * Slim decade labels for upright phones, in the map's own left margin. Ones
 * that would overlap the label above are skipped; zooming in brings them back.
 */
export function drawCompactDecades({
  ctx,
  height,
  k,
  camY,
  swimlanes,
}: DecadeBadgeArgs): void {
  ctx.font = COMPACT_DECADE_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  let previousBottom = -Infinity;
  for (let i = 0; i < swimlanes.length; i++) {
    const lane = swimlanes[i];
    const screenTop = lane.top * k + camY;
    const screenBottom = lane.bottom * k + camY;
    if (screenBottom < HEADER_HEIGHT || screenTop > height) continue;

    // Near the top of its band, centred in thin bands, and sticking below the
    // header until the band has scrolled past.
    const inBand =
      screenTop + Math.min(6, (screenBottom - screenTop - COMPACT_DECADE_HEIGHT) / 2);
    const lowest = Math.max(inBand, screenBottom - COMPACT_DECADE_HEIGHT);
    const top = Math.min(Math.max(HEADER_HEIGHT + 6, inBand), lowest);
    if (top < previousBottom) continue;
    previousBottom = top + COMPACT_DECADE_HEIGHT;

    const labelWidth = lane.label.length > 5 ? COMPACT_DECADE_WIDTH_LONG : COMPACT_DECADE_WIDTH;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.8)';
    ctx.fillRect(0, top, labelWidth, COMPACT_DECADE_HEIGHT);
    ctx.fillStyle = lane.color;
    ctx.fillText(lane.label, 4, top + COMPACT_DECADE_HEIGHT / 2 + 0.5);
  }
}
