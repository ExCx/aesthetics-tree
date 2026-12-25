/**
 * Text folding and typo-tolerant word matching for `searchGraph`.
 */

/** Lowercases and strips diacritics, so "mudejar" finds "Mudéjar". */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Splits already-folded text into its letter/digit words. */
export function splitWords(folded: string): string[] {
  return folded.match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** Typos tolerated in a query word; short words are too ambiguous for any. */
function maxTypos(length: number): number {
  if (length < 4) return 0;
  return length < 8 ? 1 : 2;
}

/**
 * Typos needed to turn `query` into `word` or into a prefix of it (results must
 * survive half-typed words), or `Infinity` beyond the allowance. Insertions,
 * deletions, substitutions and swapped neighbours each count as one typo.
 */
export function typoDistance(query: string, word: string): number {
  if (word.startsWith(query)) return 0;
  const limit = maxTypos(query.length);
  if (limit === 0 || word.length < query.length - limit) return Infinity;

  // Prefixes longer than this cannot be within the limit.
  const cols = Math.min(word.length, query.length + limit);
  let beforePrev: number[] = [];
  let prev = Array.from({ length: cols + 1 }, (_, j) => j);
  for (let i = 1; i <= query.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= cols; j++) {
      const cost = query[i - 1] === word[j - 1] ? 0 : 1;
      let best = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (
        i > 1 &&
        j > 1 &&
        query[i - 1] === word[j - 2] &&
        query[i - 2] === word[j - 1]
      ) {
        best = Math.min(best, beforePrev[j - 2] + 1);
      }
      row.push(best);
      rowMin = Math.min(rowMin, best);
    }
    // A swap can reach back two rows, so both must be over the limit.
    if (rowMin > limit && Math.min(...prev) > limit) return Infinity;
    beforePrev = prev;
    prev = row;
  }

  const distance = Math.min(...prev);
  return distance <= limit ? distance : Infinity;
}
