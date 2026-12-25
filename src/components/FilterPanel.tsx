import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { SheetSnap } from '../graph/types';
import { BottomSheet } from './BottomSheet';
import { FilterControls } from './FilterControls';
import type { FilterControlsProps } from './FilterControls';

export interface FilterPanelProps extends FilterControlsProps {
  isOpen: boolean;
  isSheet: boolean;
  onToggle: () => void;
}

const SHEET_SNAPS: readonly SheetSnap[] = ['half', 'full'];

/**
 * Filters: a floating toggle with a collapsible body on the left, or a bottom
 * sheet opened from the top bar on upright phones.
 */
export function FilterPanel({ isOpen, isSheet, onToggle, ...controls }: FilterPanelProps) {
  const [snap, setSnap] = useState<SheetSnap>('half');

  if (isSheet) {
    return (
      <BottomSheet
        label="Filters"
        snap={isOpen ? snap : null}
        snaps={SHEET_SNAPS}
        onSnapChange={setSnap}
        onClose={onToggle}
        className="z-30"
        header={<h2 className="py-1 text-lg font-extrabold leading-tight text-white">Filters</h2>}
      >
        <div className="space-y-3.5 text-sm">
          <FilterControls {...controls} />
        </div>
      </BottomSheet>
    );
  }

  // The column is height-bounded so the body scrolls instead of overlapping
  // the zoom controls.
  return (
    <aside className="pointer-events-none absolute top-16 bottom-[5.5rem] left-4 short:left-14 z-20 flex max-w-[320px] flex-col items-start gap-2">
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          onClick={onToggle}
          className="flex shrink-0 items-center gap-2 px-3 py-1.5 pointer-coarse:min-h-11 rounded-lg bg-slate-900/90 hover:bg-slate-800/90 backdrop-blur-md short:backdrop-blur-none border border-slate-800 text-xs font-semibold text-slate-200 shadow-lg transition-colors"
        >
          <SlidersHorizontal size={13} className="text-fuchsia-400" />
          <span>{isOpen ? 'Hide Filters' : 'Filters'}</span>
        </button>
      </div>

      {isOpen && (
        <div className="pointer-events-auto w-[260px] min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-slate-900/88 short:bg-slate-900/95 backdrop-blur-xl short:backdrop-blur-none border border-slate-800/90 rounded-2xl p-3.5 shadow-2xl space-y-3.5 text-xs [scrollbar-width:thin] [scrollbar-color:rgba(51,65,85,0.9)_transparent]">
          <FilterControls {...controls} />
        </div>
      )}
    </aside>
  );
}
