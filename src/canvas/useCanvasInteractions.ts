import { useCallback, useEffect } from 'react';
import type { MouseEvent as ReactMouseEvent, RefObject } from 'react';
import { MIN_SCALE, WHEEL_ZOOM_STEP } from '../graph/constants';
import type {
  CameraState,
  DragState,
  LabelBox,
  LayoutResult,
  LineageSets,
  PanelState,
  PositionedNode,
} from '../graph/types';
import {
  clampCameraToBounds,
  computeMinScale,
  computeViewportInsets,
  zoomCameraAt,
} from './camera';
import { findNodeAtScreenPos } from './hitTest';
import { useTouchGestures } from './useTouchGestures';
import type { TouchGestureHandlers } from './useTouchGestures';

export interface UseCanvasInteractionsArgs {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  containerRef: RefObject<HTMLDivElement | null>;
  tooltipRef: RefObject<HTMLDivElement | null>;
  zoomTextRef: RefObject<HTMLSpanElement | null>;
  cameraRef: RefObject<CameraState>;
  dirtyRef: RefObject<boolean>;
  hoveredIdRef: RefObject<string | null>;
  dragStateRef: RefObject<DragState>;
  labelBoxesRef: RefObject<LabelBox[]>;
  layout: LayoutResult;
  panel: PanelState;
  selectedId: string | null;
  lineage: LineageSets;
  searchMatchSet: Set<string>;
  onSelectNode: (id: string) => void;
  onClearSelection: () => void;
}

export interface CanvasInteractionHandlers extends TouchGestureHandlers {
  handlePointerDown: (e: ReactMouseEvent<HTMLCanvasElement>) => void;
  handlePointerMove: (e: ReactMouseEvent<HTMLCanvasElement>) => void;
  handlePointerUp: (e: ReactMouseEvent<HTMLCanvasElement>) => void;
  handlePointerLeave: () => void;
  stepZoom: (multiplier: number) => void;
}

/**
 * Imperative mouse interaction layer; touch lives in `useTouchGestures`.
 *
 * Pan, wheel zoom and hover all mutate `cameraRef` / `dragStateRef` /
 * `hoveredIdRef` and set `dirtyRef`, deliberately never calling `setState`
 * (except when a click resolves to a selection change).
 */
export function useCanvasInteractions({
  canvasRef,
  containerRef,
  tooltipRef,
  zoomTextRef,
  cameraRef,
  dirtyRef,
  hoveredIdRef,
  dragStateRef,
  labelBoxesRef,
  layout,
  panel,
  selectedId,
  lineage,
  searchMatchSet,
  onSelectNode,
  onClearSelection,
}: UseCanvasInteractionsArgs): CanvasInteractionHandlers {
  const { bounds } = layout;

  // Keeps every user-driven pan/zoom inside the graph bounds so the canvas can
  // never be dragged into a blank void.
  const clampToBounds = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    clampCameraToBounds(
      cameraRef.current,
      bounds,
      rect,
      computeViewportInsets(rect, panel)
    );
  }, [containerRef, cameraRef, bounds, panel]);

  const getMinScale = useCallback((): number => {
    const container = containerRef.current;
    return container
      ? computeMinScale(bounds, container.getBoundingClientRect())
      : MIN_SCALE;
  }, [containerRef, bounds]);

  const hitTest = useCallback(
    (clientX: number, clientY: number): PositionedNode | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      return findNodeAtScreenPos({
        clientX,
        clientY,
        canvas,
        camera: cameraRef.current,
        layout,
        selectedId,
        lineage,
        searchMatchSet,
      });
    },
    [canvasRef, cameraRef, layout, selectedId, lineage, searchMatchSet]
  );

  /** Finger-sized targets, and the drawn titles count as part of their node. */
  const hitTestTouch = useCallback(
    (clientX: number, clientY: number): PositionedNode | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      return findNodeAtScreenPos({
        clientX,
        clientY,
        canvas,
        camera: cameraRef.current,
        layout,
        selectedId,
        lineage,
        searchMatchSet,
        touchLabels: labelBoxesRef.current,
      });
    },
    [canvasRef, cameraRef, labelBoxesRef, layout, selectedId, lineage, searchMatchSet]
  );

  // Imperatively show/hide floating hover tooltip without triggering React state
  const updateHoverTooltip = useCallback(
    (node: PositionedNode | null, clientX: number, clientY: number) => {
      const tip = tooltipRef.current;
      const canvas = canvasRef.current;
      if (!tip) return;

      if (!node) {
        tip.style.opacity = '0';
        tip.style.pointerEvents = 'none';
        if (canvas) canvas.style.cursor = dragStateRef.current.active ? 'grabbing' : 'grab';
        return;
      }

      if (canvas) canvas.style.cursor = 'pointer';
      const left = Math.min(window.innerWidth - 250, clientX + 14);
      const top = Math.min(window.innerHeight - 95, clientY + 14);
      tip.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      tip.style.opacity = '1';

      const dotEl = tip.querySelector<HTMLElement>('[data-tip-dot]');
      const titleEl = tip.querySelector<HTMLElement>('[data-tip-title]');
      const metaEl = tip.querySelector<HTMLElement>('[data-tip-meta]');
      if (dotEl) dotEl.style.backgroundColor = node.eraColor;
      if (titleEl) titleEl.textContent = node.label;
      if (metaEl) {
        metaEl.textContent = `Tier ${node.tier} • ${node.origin_raw || node.eraId} • ${node.parents.length} roots · ${node.children.length} branches`;
      }
    },
    [canvasRef, tooltipRef, dragStateRef]
  );

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      zoomCameraAt(
        cameraRef.current,
        mouseX,
        mouseY,
        e.deltaY < 0 ? WHEEL_ZOOM_STEP : 1 / WHEEL_ZOOM_STEP,
        getMinScale()
      );
      clampToBounds();
      dirtyRef.current = true;
    },
    [canvasRef, cameraRef, clampToBounds, dirtyRef, getMinScale]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [canvasRef, handleWheel]);

  const handlePointerDown = useCallback(
    (e: ReactMouseEvent<HTMLCanvasElement>) => {
      const cam = cameraRef.current;
      dragStateRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        origCamX: cam.x,
        origCamY: cam.y,
        pinchDist: 0,
        origCamScale: cam.scale,
      };
      if (canvasRef.current) canvasRef.current.style.cursor = 'grabbing';
    },
    [cameraRef, dragStateRef, canvasRef]
  );

  const handlePointerMove = useCallback(
    (e: ReactMouseEvent<HTMLCanvasElement>) => {
      const drag = dragStateRef.current;
      if (drag.active) {
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          drag.moved = true;
        }
        const nx = drag.origCamX + dx;
        const ny = drag.origCamY + dy;
        cameraRef.current.x = nx;
        cameraRef.current.y = ny;
        cameraRef.current.targetX = nx;
        cameraRef.current.targetY = ny;
        cameraRef.current.gliding = false;
        clampToBounds();
        // Re-anchor at the clamped position so the pointer keeps hold of the
        // canvas after hitting a bound (no dead zone when reversing direction).
        drag.origCamX = cameraRef.current.x - dx;
        drag.origCamY = cameraRef.current.y - dy;
        dirtyRef.current = true;

        if (hoveredIdRef.current !== null) {
          hoveredIdRef.current = null;
          updateHoverTooltip(null, 0, 0);
        }
        return;
      }

      const hit = hitTest(e.clientX, e.clientY);
      const nextHoverId = hit ? hit.id : null;
      if (nextHoverId !== hoveredIdRef.current) {
        hoveredIdRef.current = nextHoverId;
        dirtyRef.current = true;
      }
      updateHoverTooltip(hit, e.clientX, e.clientY);
    },
    [cameraRef, clampToBounds, dirtyRef, dragStateRef, hitTest, hoveredIdRef, updateHoverTooltip]
  );

  const handlePointerUp = useCallback(
    (e: ReactMouseEvent<HTMLCanvasElement>) => {
      const drag = dragStateRef.current;
      const wasClick = drag.active && !drag.moved;
      drag.active = false;
      if (canvasRef.current) {
        canvasRef.current.style.cursor = hoveredIdRef.current ? 'pointer' : 'grab';
      }

      if (wasClick) {
        const hit = hitTest(e.clientX, e.clientY);
        if (hit) {
          onSelectNode(hit.id);
        } else {
          onClearSelection();
        }
      }
    },
    [canvasRef, dragStateRef, hitTest, hoveredIdRef, onSelectNode, onClearSelection]
  );

  const handlePointerLeave = useCallback(() => {
    dragStateRef.current.active = false;
    if (hoveredIdRef.current !== null) {
      hoveredIdRef.current = null;
      dirtyRef.current = true;
    }
    updateHoverTooltip(null, 0, 0);
  }, [dirtyRef, dragStateRef, hoveredIdRef, updateHoverTooltip]);

  const touchHandlers = useTouchGestures({
    zoomTextRef,
    cameraRef,
    dirtyRef,
    dragStateRef,
    clampToBounds,
    getMinScale,
    hitTest: hitTestTouch,
    onSelectNode,
    onClearSelection,
  });

  const stepZoom = useCallback(
    (multiplier: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      zoomCameraAt(
        cameraRef.current,
        rect.width / 2,
        rect.height / 2,
        multiplier,
        getMinScale()
      );
      clampToBounds();
      dirtyRef.current = true;
    },
    [containerRef, cameraRef, clampToBounds, dirtyRef, getMinScale]
  );

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerLeave,
    ...touchHandlers,
    stepZoom,
  };
}
