import type { RefObject } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { SHEET_PEEK_HEIGHT } from '../graph/constants';
import type { PanelState } from '../graph/types';

export interface MapControlsProps {
  zoomTextRef: RefObject<HTMLSpanElement | null>;
  panel: PanelState;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
}

/**
 * Zoom / fit-view cluster: bottom left, or bottom right in thumb reach on
 * upright phones, where it rides on a lowered sheet and yields to a raised one.
 * The readout is updated imperatively.
 */
export function MapControls({
  zoomTextRef,
  panel,
  onZoomIn,
  onZoomOut,
  onFitView,
}: MapControlsProps) {
  const sheetIsOpen = panel.isSheet && panel.open;
  const isCovered = sheetIsOpen && panel.snap !== 'peek';
  return (
    <div
      style={sheetIsOpen ? { bottom: SHEET_PEEK_HEIGHT + 12 } : undefined}
      className={`absolute bottom-5 left-4 short:left-14 sheet:left-auto sheet:right-3 z-10 ${isCovered ? 'hidden' : 'flex'} items-center gap-1.5 bg-slate-900/90 backdrop-blur-md sheet:backdrop-blur-none short:backdrop-blur-none p-1.5 rounded-xl border border-slate-800 shadow-xl`}
    >
      <button
        onClick={onZoomIn}
        className="p-2 pointer-coarse:p-3.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition-colors"
        title="Zoom In"
      >
        <ZoomIn size={16} />
      </button>
      <span
        ref={zoomTextRef}
        className="text-[11px] font-mono text-slate-400 px-1.5 min-w-[44px] text-center"
      >
        85%
      </span>
      <button
        onClick={onZoomOut}
        className="p-2 pointer-coarse:p-3.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition-colors"
        title="Zoom Out"
      >
        <ZoomOut size={16} />
      </button>
      <div className="w-px h-5 bg-slate-800 mx-0.5" />
      <button
        onClick={onFitView}
        className="flex items-center gap-1.5 px-2.5 py-1.5 pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center hover:bg-slate-800 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition-colors"
        title="Fit View"
      >
        <Maximize2 size={14} />
        <span className="hidden sm:inline">Fit View</span>
      </button>
    </div>
  );
}
