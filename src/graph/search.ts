import { foldText, splitWords, typoDistance } from './fuzzy';
import type { NormalizedNode, SearchOutcome } from './types';

/** Folded text of one node, computed once and reused on every keystroke. */
interface SearchEntry {
  label: string;
  /** Label without spaces or punctuation: "darkacademia". */
  compactLabel: string;
  labelWords: string[];
  details: string;
  detailWords: string[];
}

interface Match {
  node: NormalizedNode;
  /** Higher is better; exact matches always outrank misspelled ones. */
  score: number;
  typos: number;
  /** Label length not covered by the query; ranks misspelled matches only. */
  lengthGap: number;
}

const entryCache = new WeakMap<NormalizedNode, SearchEntry>();

function getEntry(node: NormalizedNode): SearchEntry {
  let entry = entryCache.get(node);
  if (!entry) {
    const label = foldText(node.label);
    const labelWords = splitWords(label);
    const compactLabel = labelWords.join('');
    // Newline-separated so a query can never match across two fields.
    const details = foldText([node.motifs, node.platform, node.origin_raw].join('\n'));
    entry = {
      label,
      compactLabel,
      labelWords,
      details,
      detailWords: [...new Set(splitWords(details))],
    };
    entryCache.set(node, entry);
  }
  return entry;
}

function exactScore(entry: SearchEntry, q: string): number {
  if (entry.label === q) return 4;
  if (entry.label.startsWith(q)) return 3;
  if (entry.label.includes(q)) return 2;
  return entry.details.includes(q) ? 1 : 0;
}

/** Total typos when every query word must match some word; Infinity if one fails. */
function wordTypos(queryWords: string[], words: string[], text: string): number {
  let total = 0;
  for (const queryWord of queryWords) {
    let best = text.includes(queryWord) ? 0 : Infinity;
    for (let i = 0; i < words.length && best > 0; i++) {
      best = Math.min(best, typoDistance(queryWord, words[i]));
    }
    if (best === Infinity) return Infinity;
    total += best;
  }
  return total;
}

/**
 * Instant typo-tolerant search across label, motifs, platform and origin.
 *
 * Misspellings are a fallback so they never add noise to a correct query: they
 * are tried on labels only when no label contains the query, and on the other
 * fields only when nothing else matched at all.
 *
 * `searchResults` holds the best `limit` matches for the dropdown;
 * `searchMatchSet` holds every match, for the progressive-disclosure bypass and
 * search-lineage edge highlighting. One or two letters match too much of the map to
 * be useful (and are slow to draw), so they only highlight the listed results.
 */
export function searchGraph(
  nodes: NormalizedNode[],
  query: string,
  limit = 12
): SearchOutcome {
  const q = foldText(query.trim());
  if (!q) {
    return { searchResults: [], searchMatchSet: new Set<string>() };
  }

  const matches: Match[] = [];
  let hasLabelMatch = false;
  for (const node of nodes) {
    const score = exactScore(getEntry(node), q);
    if (score === 0) continue;
    if (score > 1) hasLabelMatch = true;
    matches.push({ node, score, typos: 0, lengthGap: 0 });
  }

  const queryWords = splitWords(q);
  if (!hasLabelMatch && queryWords.length > 0) {
    const compactQuery = queryWords.join('');
    const matched = new Set(matches.map((m) => m.node));
    for (const node of nodes) {
      if (matched.has(node)) continue;
      const { labelWords, label, compactLabel } = getEntry(node);
      const typos = Math.min(
        wordTypos(queryWords, labelWords, label),
        typoDistance(compactQuery, compactLabel)
      );
      if (typos === Infinity) continue;
      const lengthGap = Math.abs(compactLabel.length - compactQuery.length);
      matches.push({ node, score: 0, typos, lengthGap });
    }

    if (matches.length === 0) {
      for (const node of nodes) {
        const { labelWords, label, details, detailWords } = getEntry(node);
        const typos = wordTypos(
          queryWords,
          [...labelWords, ...detailWords],
          `${label}\n${details}`
        );
        if (typos !== Infinity) matches.push({ node, score: 0, typos, lengthGap: 0 });
      }
    }
  }

  matches.sort(
    (a, b) =>
      b.score - a.score ||
      a.typos - b.typos ||
      a.lengthGap - b.lengthGap ||
      a.node.tier - b.node.tier ||
      b.node.pagerank - a.node.pagerank ||
      b.node.degree - a.node.degree
  );
  const topMatches = matches.slice(0, limit);
  const highlighted = q.length > 2 ? matches : topMatches;
  return {
    searchResults: topMatches.map((m) => m.node),
    searchMatchSet: new Set(highlighted.map((m) => m.node.id)),
  };
}
