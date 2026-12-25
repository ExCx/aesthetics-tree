import { useCallback, useMemo, useState } from 'react';
import { SHEET_MEDIA_QUERY } from '../graph/constants';
import { snapAfterSelect } from '../graph/sheet';
import type { PanelState, SheetSnap } from '../graph/types';
import { useBackToClose } from './useBackToClose';
import { useMediaQuery } from './useMediaQuery';

export interface UsePanelsArgs {
  hasSelection: boolean;
  clearSelection: () => void;
}

/**
 * Open/closed state of the inspector and filters, and whether they are side
 * panels or, on upright phones, bottom sheets.
 */
export function usePanels({ hasSelection, clearSelection }: UsePanelsArgs) {
  const isSheet = useMediaQuery(SHEET_MEDIA_QUERY);
  const [snap, setSnap] = useState<SheetSnap>('half');
  const [showFilters, setShowFilters] = useState<boolean>(false);

  const panel = useMemo<PanelState>(
    () => ({ open: hasSelection, isSheet, snap }),
    [hasSelection, isSheet, snap]
  );

  /** Inspector state once an aesthetic is picked, for framing it in advance. */
  const panelAfterSelect = useMemo<PanelState>(
    () => ({ open: true, isSheet, snap: snapAfterSelect(hasSelection, snap) }),
    [hasSelection, isSheet, snap]
  );

  /** Call whenever an aesthetic is picked, before or with the selection. */
  const onBeforeSelect = useCallback(() => {
    setSnap((current) => snapAfterSelect(hasSelection, current));
    // Two sheets would hide each other; side panels can stay open together.
    if (isSheet) setShowFilters(false);
  }, [hasSelection, isSheet]);

  const filtersCoverMap = isSheet && showFilters;
  const closeTopPanel = useCallback(() => {
    if (filtersCoverMap) setShowFilters(false);
    else clearSelection();
  }, [filtersCoverMap, clearSelection]);

  useBackToClose(isSheet ? Number(hasSelection) + Number(showFilters) : 0, closeTopPanel);

  return {
    panel,
    panelAfterSelect,
    onBeforeSelect,
    setSnap,
    showFilters,
    setShowFilters,
    closeTopPanel,
  };
}
