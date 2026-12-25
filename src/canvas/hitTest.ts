import {
  MOUSE_HIT_RADIUS,
  SPATIAL_CELL_SIZE,
  TOUCH_CARD_PADDING,
  TOUCH_HIT_RADIUS,
} from '../graph/constants';
import { DOT_MODE_MAX_ZOOM, getNodeTierAlpha } from '../graph/tiering';
import type {
  CameraState,
  LabelBox,
  LayoutResult,
  LineageSets,
  PositionedNode,
} from '../graph/types';

export interface HitTestArgs {
  clientX: number;
  clientY: number;
  canvas: HTMLCanvasElement;
  camera: CameraState;
  layout: LayoutResult;
  selectedId: string | null;
  lineage: LineageSets;
  searchMatchSet: Set<string>;
  /**
   * Set for touch only: the dot titles of the last frame, which then count as
   * part of their node. Also switches to finger-sized targets.
   */
  touchLabels?: LabelBox[];
}

/**
 * Spatial-hash hit-testing. Returns the nearest node under the pointer.
 *
 * Culling parity with the renderer:
 *   - same `getNodeTierAlpha` ladder (tier 1-4 vs. zoom `k`);
 *   - same dot/card switch at `DOT_MODE_MAX_ZOOM`;
 *   - same "important" bypass set (selected + lineage + search matches).
 *
 * The renderer additionally bypasses the *hovered* node and its direct
 * neighbours; that is deliberately omitted here because hover cannot depend on
 * the result of the hit-test.
 */
export function findNodeAtScreenPos({
  clientX,
  clientY,
  canvas,
  camera,
  layout,
  selectedId,
  lineage,
  searchMatchSet,
  touchLabels,
}: HitTestArgs): PositionedNode | null {
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;

  const label = touchLabels?.find(
    (box) => sx >= box.left && sx <= box.right && sy >= box.top && sy <= box.bottom
  );
  if (label) return label.node;

  const { x: camX, y: camY, scale: k } = camera;
  const wx = (sx - camX) / k;
  const wy = (sy - camY) / k;
  const isDotMode = k < DOT_MODE_MAX_ZOOM;
  const dotReach = (touchLabels ? TOUCH_HIT_RADIUS : MOUSE_HIT_RADIUS) / k;
  const cardPadding = touchLabels ? TOUCH_CARD_PADDING : 3;

  // Far out, a dot's reach in world units exceeds the area it was inserted
  // with, so every cell within reach is searched: one or two per axis.
  const reach = isDotMode ? dotReach : 0;
  const gx0 = Math.floor((wx - reach) / SPATIAL_CELL_SIZE);
  const gx1 = Math.floor((wx + reach) / SPATIAL_CELL_SIZE);
  const gy0 = Math.floor((wy - reach) / SPATIAL_CELL_SIZE);
  const gy1 = Math.floor((wy + reach) / SPATIAL_CELL_SIZE);

  let nearest: PositionedNode | null = null;
  let nearestDistance = Infinity;
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gy = gy0; gy <= gy1; gy++) {
      const bucket = layout.spatialGrid.get(`${gx},${gy}`);
      if (!bucket) continue;
      for (const node of bucket) {
        const dx = wx - node.x;
        const dy = wy - node.y;
        const distance = dx * dx + dy * dy;
        if (distance >= nearestDistance) continue;

        if (isDotMode) {
          const hitR = Math.max(dotReach, node.dotRadius + 4);
          if (distance > hitR * hitR) continue;
        } else if (
          Math.abs(dx) > node.width / 2 + cardPadding ||
          Math.abs(dy) > node.height / 2 + cardPadding
        ) {
          continue;
        }

        // Respect zoom-based tier culling during pointer hit-testing
        const isImportant =
          node.id === selectedId ||
          lineage.allFamilyNodes.has(node.id) ||
          searchMatchSet.has(node.id);
        if (getNodeTierAlpha(node.tier, k, isImportant) <= 0.05) continue;

        nearest = node;
        nearestDistance = distance;
      }
    }
  }
  return nearest;
}
