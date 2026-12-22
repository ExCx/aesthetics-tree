import { useCallback, useRef } from 'react';
import type { RefObject, TouchEvent as ReactTouchEvent } from 'react';
import {
  DOUBLE_TAP_MAX_DISTANCE,
  DOUBLE_TAP_MAX_MS,
  DOUBLE_TAP_ZOOM_STEP,
  GLIDE_MIN_VELOCITY,
  TOUCH_TAP_SLOP,
} from '../graph/constants';
import type { CameraState, DragState, PositionedNode } from '../graph/types';
import { clampScale, glideCamera, stopCamera, zoomCameraAt } from './camera';

export interface UseTouchGesturesArgs {
  zoomTextRef: RefObject<HTMLSpanElement | null>;
  cameraRef: RefObject<CameraState>;
  dirtyRef: RefObject<boolean>;
  dragStateRef: RefObject<DragState>;
  clampToBounds: () => void;
  getMinScale: () => number;
  hitTest: (clientX: number, clientY: number) => PositionedNode | null;
  onSelectNode: (id: string) => void;
  onClearSelection: () => void;
}

export interface TouchGestureHandlers {
  handleTouchStart: (e: ReactTouchEvent<HTMLCanvasElement>) => void;
  handleTouchMove: (e: ReactTouchEvent<HTMLCanvasElement>) => void;
  handleTouchEnd: (e: ReactTouchEvent<HTMLCanvasElement>) => void;
  handleTouchCancel: (e: ReactTouchEvent<HTMLCanvasElement>) => void;
}

/** Recent finger movement, for the speed at release. */
interface PanVelocity {
  x: number;
  y: number;
  lastX: number;
  lastY: number;
  lastTime: number;
}

/** A finger resting this long before lifting stops the map instead of flicking it. */
const FLICK_MAX_PAUSE_MS = 60;
/** Remaining glide (px) from which the map looks still. */
const GLIDE_SETTLED_DISTANCE = 12;

/**
 * Touch layer: one-finger pan with glide, pinch zoom, tap and double-tap.
 *
 * Purely imperative like the mouse layer: it mutates `cameraRef` and sets
 * `dirtyRef`, and only a tap may change React state.
 */
export function useTouchGestures({
  zoomTextRef,
  cameraRef,
  dirtyRef,
  dragStateRef,
  clampToBounds,
  getMinScale,
  hitTest,
  onSelectNode,
  onClearSelection,
}: UseTouchGesturesArgs): TouchGestureHandlers {
  const velocityRef = useRef<PanVelocity>({ x: 0, y: 0, lastX: 0, lastY: 0, lastTime: 0 });
  const lastEmptyTapRef = useRef({ x: 0, y: 0, time: -Infinity });

  /**
   * Starts a pan or pinch from the fingers currently down. Also used when a
   * finger is added or lifted, so the gesture carries on from where it is.
   */
  const anchorGesture = useCallback(
    (touches: ReactTouchEvent<HTMLCanvasElement>['targetTouches'], time: number, canTap: boolean) => {
      const cam = cameraRef.current;
      const first = touches[0];
      const second = touches.length > 1 ? touches[1] : null;
      const x = second ? (first.clientX + second.clientX) / 2 : first.clientX;
      const y = second ? (first.clientY + second.clientY) / 2 : first.clientY;
      dragStateRef.current = {
        active: true,
        moved: !canTap,
        startX: x,
        startY: y,
        origCamX: cam.x,
        origCamY: cam.y,
        pinchDist: second
          ? Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY)
          : 0,
        origCamScale: cam.scale,
      };
      velocityRef.current = { x: 0, y: 0, lastX: x, lastY: y, lastTime: time };
    },
    [cameraRef, dragStateRef]
  );

  const handleTouchStart = useCallback(
    (e: ReactTouchEvent<HTMLCanvasElement>) => {
      // `handleTouchEnd` suppresses the browser's own focus handling, so the
      // keyboard has to be dismissed here when the map is touched.
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      // Touching a gliding map stops it; that touch is not also a tap. The last
      // stretch of a glide is too slow to notice, so there it still is one.
      const cam = cameraRef.current;
      const isCoasting =
        cam.gliding &&
        Math.hypot(cam.targetX - cam.x, cam.targetY - cam.y) > GLIDE_SETTLED_DISTANCE;
      stopCamera(cam);
      anchorGesture(e.targetTouches, e.timeStamp, e.targetTouches.length === 1 && !isCoasting);
    },
    [anchorGesture, cameraRef]
  );

  const handleTouchMove = useCallback(
    (e: ReactTouchEvent<HTMLCanvasElement>) => {
      const drag = dragStateRef.current;
      if (!drag.active) return;
      const cam = cameraRef.current;

      if (e.targetTouches.length === 1 && drag.pinchDist === 0) {
        const { clientX, clientY } = e.targetTouches[0];
        if (!drag.moved) {
          // Hold the map still until this is clearly a pan, then start from
          // here so it does not jump.
          const distance = Math.hypot(clientX - drag.startX, clientY - drag.startY);
          if (distance < TOUCH_TAP_SLOP) return;
          drag.moved = true;
          drag.startX = clientX;
          drag.startY = clientY;
        }

        const velocity = velocityRef.current;
        const elapsed = e.timeStamp - velocity.lastTime;
        if (elapsed > 0) {
          velocity.x = velocity.x * 0.3 + ((clientX - velocity.lastX) / elapsed) * 0.7;
          velocity.y = velocity.y * 0.3 + ((clientY - velocity.lastY) / elapsed) * 0.7;
          velocity.lastX = clientX;
          velocity.lastY = clientY;
          velocity.lastTime = e.timeStamp;
        }

        const dx = clientX - drag.startX;
        const dy = clientY - drag.startY;
        cam.x = drag.origCamX + dx;
        cam.y = drag.origCamY + dy;
        stopCamera(cam);
        clampToBounds();
        // Re-anchor at the clamped position: no dead zone when reversing.
        drag.origCamX = cam.x - dx;
        drag.origCamY = cam.y - dy;
        dirtyRef.current = true;
      } else if (e.targetTouches.length >= 2 && drag.pinchDist > 0) {
        const [t1, t2] = [e.targetTouches[0], e.targetTouches[1]];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const scale = clampScale(drag.origCamScale * (dist / drag.pinchDist), getMinScale());
        const worldX = (drag.startX - drag.origCamX) / drag.origCamScale;
        const worldY = (drag.startY - drag.origCamY) / drag.origCamScale;
        cam.scale = scale;
        cam.x = (t1.clientX + t2.clientX) / 2 - worldX * scale;
        cam.y = (t1.clientY + t2.clientY) / 2 - worldY * scale;
        stopCamera(cam);
        clampToBounds();
        if (zoomTextRef.current) {
          zoomTextRef.current.textContent = `${Math.round(scale * 100)}%`;
        }
        dirtyRef.current = true;
      }
    },
    [cameraRef, clampToBounds, dirtyRef, dragStateRef, getMinScale, zoomTextRef]
  );

  const handleTap = useCallback(
    (x: number, y: number, time: number) => {
      const hit = hitTest(x, y);
      if (hit) {
        onSelectNode(hit.id);
        return;
      }
      const last = lastEmptyTapRef.current;
      const isDoubleTap =
        time - last.time < DOUBLE_TAP_MAX_MS &&
        Math.hypot(x - last.x, y - last.y) < DOUBLE_TAP_MAX_DISTANCE;
      if (isDoubleTap) {
        lastEmptyTapRef.current = { x, y, time: -Infinity };
        zoomCameraAt(cameraRef.current, x, y, DOUBLE_TAP_ZOOM_STEP, getMinScale());
        clampToBounds();
        dirtyRef.current = true;
        return;
      }
      lastEmptyTapRef.current = { x, y, time };
      onClearSelection();
    },
    [cameraRef, clampToBounds, dirtyRef, getMinScale, hitTest, onClearSelection, onSelectNode]
  );

  const handleTouchEnd = useCallback(
    (e: ReactTouchEvent<HTMLCanvasElement>) => {
      // Without this the browser replays the tap as mouse events, which selects
      // twice and leaves a hover tooltip behind.
      if (e.cancelable) e.preventDefault();

      if (e.targetTouches.length > 0) {
        // One finger of a pinch lifted: the remaining one keeps panning.
        anchorGesture(e.targetTouches, e.timeStamp, false);
        return;
      }

      const drag = dragStateRef.current;
      if (!drag.active) return;
      drag.active = false;
      if (!drag.moved) {
        const { clientX, clientY } = e.changedTouches[0];
        handleTap(clientX, clientY, e.timeStamp);
        return;
      }

      const { x, y, lastTime } = velocityRef.current;
      const isFlick =
        e.timeStamp - lastTime < FLICK_MAX_PAUSE_MS && Math.hypot(x, y) > GLIDE_MIN_VELOCITY;
      if (!isFlick || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      glideCamera(cameraRef.current, x, y);
      clampToBounds();
      dirtyRef.current = true;
    },
    [anchorGesture, cameraRef, clampToBounds, dirtyRef, dragStateRef, handleTap]
  );

  /** The system took the touch over (a call, an edge swipe): neither tap nor glide. */
  const handleTouchCancel = useCallback(
    (e: ReactTouchEvent<HTMLCanvasElement>) => {
      if (e.targetTouches.length > 0) anchorGesture(e.targetTouches, e.timeStamp, false);
      else dragStateRef.current.active = false;
    },
    [anchorGesture, dragStateRef]
  );

  return { handleTouchStart, handleTouchMove, handleTouchEnd, handleTouchCancel };
}
