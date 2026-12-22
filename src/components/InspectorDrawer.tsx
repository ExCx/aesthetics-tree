import { Calendar, X } from 'lucide-react';
import type { LineageSets, NormalizedNode, PanelState, SheetSnap } from '../graph/types';
import { BottomSheet } from './BottomSheet';
import {
  InspectorDetails,
  InspectorImage,
  LineageCounts,
  WikiLink,
} from './InspectorContent';

export interface InspectorDrawerProps {
  node: NormalizedNode | null;
  nodeMap: Map<string, NormalizedNode>;
  lineage: LineageSets;
  /** Lead paragraph from `aesthetics_summaries.json`; absent until it loads. */
  summary?: string;
  panel: PanelState;
  imageFailed: boolean;
  onImageError: () => void;
  onSnapChange: (snap: SheetSnap) => void;
  onClose: () => void;
  onFocusNode: (id: string) => void;
}

const SHEET_SNAPS: readonly SheetSnap[] = ['peek', 'half', 'full'];

/** Inspector for the selected aesthetic: a right drawer, or a bottom sheet. */
export function InspectorDrawer(props: InspectorDrawerProps) {
  return props.panel.isSheet ? <InspectorSheet {...props} /> : <InspectorSide {...props} />;
}

function EraBadge({ node }: { node: NormalizedNode }) {
  return (
    <span
      className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-slate-950"
      style={{ backgroundColor: node.eraColor }}
    >
      {node.eraId}
    </span>
  );
}

function TierBadge({ tier }: { tier: number }) {
  return (
    <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-800/90 border border-slate-700 text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
      Tier {tier}
    </span>
  );
}

function OriginDate({ node }: { node: NormalizedNode }) {
  if (!node.year) return null;
  return (
    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1">
      <Calendar size={12} className="shrink-0 text-slate-400" />
      {node.origin_raw || node.year}
    </span>
  );
}

function InspectorSheet({
  node,
  nodeMap,
  lineage,
  summary,
  panel,
  imageFailed,
  onImageError,
  onSnapChange,
  onClose,
  onFocusNode,
}: InspectorDrawerProps) {
  return (
    <BottomSheet
      label="Inspector"
      snap={node ? panel.snap : null}
      snaps={SHEET_SNAPS}
      onSnapChange={onSnapChange}
      onClose={onClose}
      contentKey={node?.id}
      className="z-20"
      header={
        node && (
          <>
            <div className="mb-1 flex items-center gap-2">
              <h2 className="truncate text-lg font-extrabold leading-tight text-white">
                {node.label}
              </h2>
              <EraBadge node={node} />
            </div>
            <LineageCounts lineage={lineage} showOverlaps />
          </>
        )
      }
    >
      {node && (
        <div className="space-y-5 text-sm">
          <div className="h-36 overflow-hidden rounded-xl bg-slate-950">
            <InspectorImage node={node} failed={imageFailed} onError={onImageError} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <TierBadge tier={node.tier} />
              <OriginDate node={node} />
            </div>
            <WikiLink url={node.url} />
          </div>
          <InspectorDetails
            node={node}
            nodeMap={nodeMap}
            summary={summary}
            onFocusNode={onFocusNode}
          />
        </div>
      )}
    </BottomSheet>
  );
}

function InspectorSide({
  node,
  nodeMap,
  lineage,
  summary,
  imageFailed,
  onImageError,
  onClose,
  onFocusNode,
}: InspectorDrawerProps) {
  return (
    <aside
      className={`absolute top-14 right-0 bottom-0 z-20 w-[390px] short:w-[min(390px,45vw)] bg-slate-900/95 backdrop-blur-xl short:backdrop-blur-none border-l border-slate-800/90 shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
        node ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      {node && (
        <>
          <div className="relative h-40 short:h-24 w-full shrink-0 overflow-hidden bg-slate-950 border-b border-slate-800">
            <InspectorImage node={node} failed={imageFailed} onError={onImageError} />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />

            <button
              onClick={onClose}
              className="absolute top-3 right-3 p-1.5 pointer-coarse:top-1 pointer-coarse:right-1 pointer-coarse:p-3.5 rounded-full bg-slate-950/75 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/70 transition-colors"
              title="Close Inspector"
            >
              <X size={16} />
            </button>

            <div className="absolute bottom-3 left-5 right-5">
              <div className="flex items-center gap-2 mb-1">
                <EraBadge node={node} />
                <TierBadge tier={node.tier} />
                <OriginDate node={node} />
              </div>
              <h2 className="text-xl font-extrabold text-white leading-tight truncate">
                {node.label}
              </h2>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <LineageCounts lineage={lineage} />
              <WikiLink url={node.url} />
            </div>
            <InspectorDetails
              node={node}
              nodeMap={nodeMap}
              summary={summary}
              onFocusNode={onFocusNode}
            />
          </div>
        </>
      )}
    </aside>
  );
}
