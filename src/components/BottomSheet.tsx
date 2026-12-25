import { useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { sheetTransform } from '../graph/sheet';
import type { SheetSnap } from '../graph/types';
import { useSheetDrag } from '../hooks/useSheetDrag';

export interface BottomSheetProps {
  label: string;
  /** Resting position, or `null` while closed. */
  snap: SheetSnap | null;
  /** Allowed resting positions, lowest first. */
  snaps: readonly SheetSnap[];
  onSnapChange: (snap: SheetSnap) => void;
  onClose: () => void;
  /** Always visible, also when lowered; drags the sheet. */
  header: ReactNode;
  children: ReactNode;
  /** Changing this scrolls the content back to the top. */
  contentKey?: string;
  className?: string;
}

/** Draggable panel that rises from the bottom edge on upright phones. */
export function BottomSheet({
  label,
  snap,
  snaps,
  onSnapChange,
  onClose,
  header,
  children,
  contentKey,
  className = '',
}: BottomSheetProps) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const dragHandlers = useSheetDrag({ sheetRef, snaps, onSnapChange, onClose });
  const isFull = snap === 'full';

  return (
    <aside
      ref={sheetRef}
      aria-label={label}
      inert={snap === null}
      style={{ transform: sheetTransform(snap) }}
      // 100% minus the header (56px) and SHEET_TOP_GAP.
      className={`absolute inset-x-0 bottom-0 flex h-[calc(100%-64px)] flex-col rounded-t-2xl border-t border-slate-700/80 bg-slate-900 shadow-2xl shadow-black transition-transform duration-300 ease-out motion-reduce:transition-none ${className}`}
    >
      <div
        {...dragHandlers}
        onClick={() => {
          if (snap === 'peek') onSnapChange('half');
        }}
        className="relative shrink-0 touch-none select-none"
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSnapChange(snap === 'half' ? 'full' : 'half');
          }}
          aria-expanded={isFull}
          aria-label={isFull ? 'Show less' : 'Show more'}
          className="flex h-6 w-full items-center justify-center"
        >
          <span className="h-1 w-10 rounded-full bg-slate-600" />
        </button>
        <div className="pb-3 pl-5 pr-14">{header}</div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label={`Close ${label}`}
          className="absolute right-2 top-4 flex h-11 w-11 items-center justify-center text-slate-300"
        >
          <span className="rounded-full border border-slate-700 bg-slate-800 p-1.5">
            <X size={16} />
          </span>
        </button>
      </div>

      <div
        key={contentKey}
        // Below full height the sheet's lower part is off screen, so pad the
        // content by that much or its end could never be scrolled into view.
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-slate-800 px-5 pt-4 ${
          isFull ? 'pb-8' : 'pb-[calc(50dvh-32px)]'
        }`}
      >
        {children}
      </div>
    </aside>
  );
}
