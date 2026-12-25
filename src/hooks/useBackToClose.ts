import { useEffect, useRef } from 'react';

/**
 * Lets the phone's Back gesture close the topmost panel instead of leaving the
 * site, by keeping one history entry per open panel.
 *
 * Counting panels (rather than tracking each one) means swapping one panel for
 * another needs no history change at all.
 */
export function useBackToClose(openPanels: number, closeTopPanel: () => void): void {
  const entriesRef = useRef(0);
  const ignorePopRef = useRef(false);
  const closeRef = useRef(closeTopPanel);
  useEffect(() => {
    closeRef.current = closeTopPanel;
  }, [closeTopPanel]);

  useEffect(() => {
    const onPopState = () => {
      if (ignorePopRef.current) {
        ignorePopRef.current = false;
        return;
      }
      if (entriesRef.current === 0) return;
      entriesRef.current -= 1;
      closeRef.current();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const difference = openPanels - entriesRef.current;
    entriesRef.current = openPanels;
    if (difference < 0) {
      // Closed from the UI: drop the entries that Back would have used.
      ignorePopRef.current = true;
      window.history.go(difference);
    }
    for (let i = 0; i < difference; i++) window.history.pushState(null, '');
  }, [openPanels]);
}
