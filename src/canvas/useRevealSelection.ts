import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { CameraState, LayoutResult, PanelState } from '../graph/types';
import {
  clampCameraToBounds,
  computeRevealView,
  computeViewportInsets,
  setCameraTarget,
} from './camera';

export interface UseRevealSelectionArgs {
  containerRef: RefObject<HTMLDivElement | null>;
  cameraRef: RefObject<CameraState>;
  dirtyRef: RefObject<boolean>;
  layout: LayoutResult;
  selectedId: string | null;
  panel: PanelState;
}

/**
 * Moves the map when a bottom sheet would cover the selected node. Side drawers
 * leave the camera alone: they hide far less of the map.
 */
export function useRevealSelection({
  containerRef,
  cameraRef,
  dirtyRef,
  layout,
  selectedId,
  panel,
}: UseRevealSelectionArgs): void {
  useEffect(() => {
    const container = containerRef.current;
    const node = selectedId ? layout.positionedMap.get(selectedId) : undefined;
    if (!panel.isSheet || !panel.open || !container || !node) return;

    const rect = container.getBoundingClientRect();
    const insets = computeViewportInsets(rect, panel);
    const target = computeRevealView(cameraRef.current, node, rect, insets);
    if (!target) return;
    setCameraTarget(cameraRef.current, target);
    clampCameraToBounds(cameraRef.current, layout.bounds, rect, insets);
    dirtyRef.current = true;
  }, [containerRef, cameraRef, dirtyRef, layout, selectedId, panel]);
}
