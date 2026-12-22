import { useCallback, useEffect } from 'react';
import type { RefObject } from 'react';
import type { CameraState, LayoutResult, PanelState } from '../graph/types';
import {
  clampCameraToBounds,
  computeFitView,
  computeFocusView,
  computeRevealView,
  computeViewportInsets,
  setCameraTarget,
  snapCamera,
} from './camera';
import type { CameraTarget } from './camera';

export interface UseMapFramingArgs {
  containerRef: RefObject<HTMLDivElement | null>;
  zoomTextRef: RefObject<HTMLSpanElement | null>;
  cameraRef: RefObject<CameraState>;
  dirtyRef: RefObject<boolean>;
  layout: LayoutResult;
  selectedId: string | null;
  panel: PanelState;
  /** Inspector state once an aesthetic is picked. */
  panelAfterSelect: PanelState;
}

export interface MapFraming {
  fitToScreen: (animate?: boolean) => void;
  /** Pans to a node, leaving room for the inspector it opens. */
  frameNode: (nodeId: string, animate?: boolean) => void;
}

/** Camera moves the app makes by itself: fit view, go to a node, stay with it. */
export function useMapFraming({
  containerRef,
  zoomTextRef,
  cameraRef,
  dirtyRef,
  layout,
  selectedId,
  panel,
  panelAfterSelect,
}: UseMapFramingArgs): MapFraming {
  const snapTo = useCallback(
    (target: CameraTarget) => {
      snapCamera(cameraRef.current, target);
      if (zoomTextRef.current) {
        zoomTextRef.current.textContent = `${Math.round(target.scale * 100)}%`;
      }
    },
    [cameraRef, zoomTextRef]
  );
  const fitToScreen = useCallback(
    (animate = true) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const insets = computeViewportInsets(rect, panel);
      const target = computeFitView(layout.bounds, rect, insets);

      if (animate) setCameraTarget(cameraRef.current, target);
      else snapTo(target);
      clampCameraToBounds(cameraRef.current, layout.bounds, rect, insets);
      dirtyRef.current = true;
    },
    [containerRef, cameraRef, dirtyRef, snapTo, layout.bounds, panel]
  );

  const frameNode = useCallback(
    (nodeId: string, animate = true) => {
      const node = layout.positionedMap.get(nodeId);
      const container = containerRef.current;
      if (!node || !container) return;
      const rect = container.getBoundingClientRect();
      const insets = computeViewportInsets(rect, panelAfterSelect);
      const target = computeFocusView(node, rect, insets, cameraRef.current.targetScale);
      if (animate) setCameraTarget(cameraRef.current, target);
      else snapTo(target);
      clampCameraToBounds(cameraRef.current, layout.bounds, rect, insets);
      dirtyRef.current = true;
    },
    [
      containerRef,
      cameraRef,
      dirtyRef,
      snapTo,
      layout.bounds,
      layout.positionedMap,
      panelAfterSelect,
    ]
  );

  // Turning a phone rearranges the map, so jump: stay with the selected
  // aesthetic instead of panning across unrelated ones.
  useEffect(() => {
    if (selectedId) frameNode(selectedId, false);
    else fitToScreen(false);
  }, [panel.isSheet]); // eslint-disable-line react-hooks/exhaustive-deps

  // Move the map when a bottom sheet would cover the selected node. Side
  // drawers leave the camera alone: they hide far less of the map.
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

  return { fitToScreen, frameNode };
}
