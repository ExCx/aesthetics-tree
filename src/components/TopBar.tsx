import type { RefObject } from 'react';
import { GitBranch, Search, SlidersHorizontal, X } from 'lucide-react';
import type { NormalizedNode } from '../graph/types';
import { LineageLegend } from './LineageLegend';

export interface TopBarProps {
  visibleNodeCount: number;
  totalNodeCount: number;
  searchQuery: string;
  searchFocused: boolean;
  searchResults: NormalizedNode[];
  searchInputRef: RefObject<HTMLInputElement | null>;
  /** Upright phones: filters open from here and the brand makes way. */
  isSheet: boolean;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  onSearchFocus: () => void;
  onSearchBlur: () => void;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  onSelectSearchResult: (node: NormalizedNode) => void;
}

/** Top header: brand, instant search dropdown, visible-node counter. */
export function TopBar({
  visibleNodeCount,
  totalNodeCount,
  searchQuery,
  searchFocused,
  searchResults,
  searchInputRef,
  isSheet,
  filtersOpen,
  onToggleFilters,
  onSearchFocus,
  onSearchBlur,
  onSearchChange,
  onClearSearch,
  onSelectSearchResult,
}: TopBarProps) {
  return (
    <header className="absolute top-0 left-0 right-0 z-40 h-14 px-4 sheet:px-3 bg-[#090d16]/85 sheet:bg-[#090d16] short:bg-[#090d16] backdrop-blur-md sheet:backdrop-blur-none short:backdrop-blur-none border-b border-slate-800/80 flex items-center justify-between gap-3 sheet:gap-1">
      <div className="flex sheet:hidden items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-fuchsia-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-fuchsia-500/20">
            <GitBranch size={17} className="text-white" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-sm font-extrabold tracking-tight text-white leading-none">
              Aesthetics<span className="text-fuchsia-400">Wiki</span>
            </h1>
            <span className="text-[11px] text-slate-400 font-medium">
              Chronological Tree Explorer
            </span>
          </div>
        </div>
      </div>

      {/* Instant Search Input */}
      <div className="relative flex-1 max-w-md sheet:max-w-none">
        <div className="relative flex items-center">
          <Search size={15} className="absolute left-3 text-slate-400 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={onSearchFocus}
            onBlur={() => setTimeout(onSearchBlur, 180)}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              // Ignore the Enter that only confirms an IME composition.
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
              if (searchResults.length > 0) onSelectSearchResult(searchResults[0]);
            }}
            placeholder={
              isSheet
                ? 'Search aesthetics, motifs…'
                : 'Search aesthetics, motifs, platforms... ( / )'
            }
            aria-label="Search aesthetics"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            // Below 16px, iOS zooms the page in when the field gets focus.
            className="w-full h-9 pointer-coarse:h-11 pl-9 pr-8 rounded-lg bg-slate-900/95 border border-slate-700/80 text-xs sm:text-sm pointer-coarse:text-base text-slate-100 placeholder-slate-500 focus:outline-none focus:border-fuchsia-500/70 focus:ring-2 focus:ring-fuchsia-500/20 transition-all"
          />
          {searchQuery && (
            <button
              onClick={onClearSearch}
              aria-label="Clear search"
              className="absolute right-2.5 pointer-coarse:right-0 pointer-coarse:p-3 text-slate-500 hover:text-slate-200"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {searchFocused && searchQuery.trim() !== '' && (
          <div className="absolute top-11 left-0 right-0 sheet:fixed sheet:top-14 sheet:inset-x-2 sheet:max-h-[45dvh] short:max-h-[60dvh] overscroll-contain bg-slate-900/95 backdrop-blur-xl sheet:backdrop-blur-none short:backdrop-blur-none border border-slate-700/90 rounded-xl shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto">
            {searchResults.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                No aesthetics matching "{searchQuery}"
              </div>
            ) : (
              searchResults.map((item) => (
                <button
                  key={item.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectSearchResult(item);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-slate-800/90 border-b border-slate-800/60 last:border-none flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.eraColor }}
                      />
                      <span className="text-sm font-semibold text-white truncate">
                        {item.label}
                      </span>
                    </div>
                    {item.motifs && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5 pl-4">
                        {item.motifs}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-medium text-slate-300">
                      {item.year ?? 'Undated'}
                    </span>
                    <span className="text-[11px] text-slate-500">{item.degree} links</span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {isSheet && (
        <button
          onClick={onToggleFilters}
          aria-label="Filters"
          aria-expanded={filtersOpen}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
            filtersOpen ? 'text-fuchsia-300' : 'text-slate-300'
          }`}
        >
          <SlidersHorizontal size={20} />
        </button>
      )}

      <div className="flex sheet:hidden items-center gap-2 shrink-0">
        <LineageLegend />
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-xs text-slate-300">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
          <span className="text-slate-400">
            {visibleNodeCount.toLocaleString()}/{totalNodeCount.toLocaleString()} nodes
          </span>
        </div>
      </div>
    </header>
  );
}
