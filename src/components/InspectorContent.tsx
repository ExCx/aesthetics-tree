import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  MapPin,
  Palette,
  Sparkles,
} from 'lucide-react';
import { parseColourSwatches } from '../graph/colours';
import { INSPECTOR_IMAGE_WIDTH, sizedImageUrl } from '../graph/images';
import type { LineageSets, NormalizedNode } from '../graph/types';

export interface InspectorImageProps {
  node: NormalizedNode;
  failed: boolean;
  onError: () => void;
}

/** Panel-sized picture, or the original where that fails. */
function CoverPicture({ url, alt, onError }: { url: string; alt: string; onError: () => void }) {
  const [useOriginal, setUseOriginal] = useState(false);
  const sizedUrl = sizedImageUrl(url, INSPECTOR_IMAGE_WIDTH);
  const canRetry = !useOriginal && sizedUrl !== url;
  return (
    <img
      src={useOriginal ? url : sizedUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={canRetry ? () => setUseOriginal(true) : onError}
      className="w-full h-full object-cover object-center opacity-85"
    />
  );
}

/** Cover picture, or the era-tinted initials when there is none. */
export function InspectorImage({ node, failed, onError }: InspectorImageProps) {
  if (node.image && !failed) {
    return <CoverPicture key={node.id} url={node.image} alt={node.label} onError={onError} />;
  }
  return (
    <div
      className="w-full h-full flex items-center justify-center relative"
      style={{
        background: `radial-gradient(circle at 25% 25%, ${node.eraColor}44, #090d16 75%)`,
      }}
    >
      <span className="text-5xl font-black tracking-tighter text-white/10 select-none">
        {node.label.slice(0, 2).toUpperCase()}
      </span>
    </div>
  );
}

export interface LineageCountsProps {
  lineage: LineageSets;
  /** Adds the peer count, so the row doubles as the full colour key. */
  showOverlaps?: boolean;
}

/** Highlighted relations, in the colours of their lines on the map. */
export function LineageCounts({ lineage, showOverlaps = false }: LineageCountsProps) {
  return (
    <div className="flex items-center gap-3 text-xs text-slate-400">
      <span className="text-amber-400 font-semibold">
        {lineage.ancestorNodes.size} ancestors
      </span>
      <span>•</span>
      <span className="text-cyan-400 font-semibold">
        {lineage.descendantNodes.size} descendants
      </span>
      {showOverlaps && (
        <>
          <span>•</span>
          <span className="text-purple-400 font-semibold">
            {lineage.peerNodes.size} overlaps
          </span>
        </>
      )}
    </div>
  );
}

export function WikiLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 pointer-coarse:min-h-10 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/40 text-fuchsia-300 text-xs font-semibold transition-colors"
    >
      <span>Aesthetics Wiki</span>
      <ExternalLink size={12} />
    </a>
  );
}

export interface InspectorDetailsProps {
  node: NormalizedNode;
  nodeMap: Map<string, NormalizedNode>;
  /** Lead paragraph from `aesthetics_summaries.json`; absent until it loads. */
  summary?: string;
  onFocusNode: (id: string) => void;
}

/** Everything below the inspector's heading, shared by the drawer and sheet. */
export function InspectorDetails({
  node,
  nodeMap,
  summary,
  onFocusNode,
}: InspectorDetailsProps) {
  const parsedSwatches = useMemo(
    () => parseColourSwatches(node.colours),
    [node]
  );

  const motifTags = useMemo(() => {
    return node.motifs
      .split(/[,•;\n]+/)
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 14);
  }, [node]);

  const platformTags = useMemo(() => {
    return node.platform
      .split(/[,•;\n]+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [node]);

  return (
    <>
      {(node.location || platformTags.length > 0) && (
        <div className="grid grid-cols-1 gap-2.5 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/90 text-xs">
          {node.location && (
            <div className="flex items-start gap-2">
              <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-500 font-semibold uppercase text-[10px] block">
                  Origin Location
                </span>
                <span className="text-slate-200">{node.location}</span>
              </div>
            </div>
          )}
          {platformTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {platformTags.map((plat, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md bg-slate-800/90 border border-slate-700/70 text-[11px] text-slate-300"
                >
                  {plat}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {summary && (
        <div>
          <p className="text-xs leading-relaxed text-slate-300">{summary}</p>
          <p className="mt-2 text-[10px] text-slate-500">
            Summary from{' '}
            <a
              href={node.url}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-slate-700 underline-offset-2 hover:text-slate-300"
            >
              Aesthetics Wiki
            </a>{' '}
            · CC BY-SA
          </p>
        </div>
      )}

      {node.colours && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
            <Palette size={13} className="text-fuchsia-400" /> Key Colours
          </h3>
          {parsedSwatches.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {parsedSwatches.map((sw, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span className="capitalize text-[11px]">{sw.label}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-300">{node.colours}</p>
          )}
        </div>
      )}

      {motifTags.length > 0 && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
            <Sparkles size={13} className="text-amber-400" /> Key Motifs
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {motifTags.map((motif, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 rounded-lg bg-slate-800/70 border border-slate-700/60 text-xs text-slate-200"
              >
                {motif}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4 pt-2 border-t border-slate-800">
        <div>
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1.5">
            <ArrowUpRight size={13} /> Influences & Roots ({node.parents.length})
          </h4>
          {node.parents.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {node.parents.map((pId) => {
                const pNode = nodeMap.get(pId);
                return (
                  <button
                    key={pId}
                    onClick={() => onFocusNode(pId)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-200 text-xs font-medium transition-colors pointer-coarse:min-h-10 flex items-center gap-1.5"
                  >
                    <span>{pNode?.label || pId}</span>
                    {pNode?.year && (
                      <span className="text-[10px] text-amber-400/75">{pNode.year}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500 italic">Root aesthetic (no earlier links)</p>
          )}
        </div>

        <div>
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 mb-2 flex items-center gap-1.5">
            <ArrowDownRight size={13} /> Subgenres & Successors ({node.children.length})
          </h4>
          {node.children.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {node.children.map((cId) => {
                const cNode = nodeMap.get(cId);
                return (
                  <button
                    key={cId}
                    onClick={() => onFocusNode(cId)}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-200 text-xs font-medium transition-colors pointer-coarse:min-h-10 flex items-center gap-1.5"
                  >
                    <span>{cNode?.label || cId}</span>
                    {cNode?.year && (
                      <span className="text-[10px] text-cyan-400/75">{cNode.year}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500 italic">No recorded downstream branches</p>
          )}
        </div>

        {node.peers.length > 0 && (
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-purple-400 mb-2">
              Lateral Overlaps & Peers ({node.peers.length})
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {node.peers.map((peerId) => {
                const peerNode = nodeMap.get(peerId);
                return (
                  <button
                    key={peerId}
                    onClick={() => onFocusNode(peerId)}
                    className="px-2.5 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-200 text-xs font-medium transition-colors pointer-coarse:min-h-10"
                  >
                    {peerNode?.label || peerId}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
