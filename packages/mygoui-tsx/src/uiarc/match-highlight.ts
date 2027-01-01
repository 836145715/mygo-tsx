// Shared match highlighting for combobox/autocomplete/tag suggestions.
// Mirrors reference pickers.go matchHighlightColor: Foreground alpha .13 on
// Neutral accents, Accent alpha .18 light / .24 dark otherwise.

import type { RichTextRun } from "@mygo-tsx/core";
import { alpha, Palette, type Tokens } from "../theme";

export function matchHighlightColor(t: Tokens): string {
  if (t.accent === Palette(t.dark, "Neutral").accent) return alpha(t.foreground, 0.13);
  return alpha(t.accent, t.dark ? 0.24 : 0.18);
}

// Reference picker_strings.go matchSuggestions: case-insensitive prefix
// matches precede other substring matches; empty queries preserve order and
// excludeExact drops an option equal to the query (autocomplete typing).
export function matchSuggestions(all: string[], query: string, excludeExact = false): string[] {
  const q = query.trim().toLowerCase();
  if (q === "") return all.slice();
  const starts: string[] = [];
  const contains: string[] = [];
  for (const option of all) {
    const lower = option.toLowerCase();
    if (excludeExact && lower === q) continue;
    if (lower.startsWith(q)) starts.push(option);
    else if (lower.includes(q)) contains.push(option);
  }
  return starts.concat(contains);
}

export function matchHighlightRuns(text: string, query: string, t: Tokens): RichTextRun[] {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length > 0);
  if (terms.length === 0 || text === "") return [{ text }];
  const lower = text.toLowerCase();
  const ranges: Array<[number, number]> = [];
  for (const term of terms) {
    let from = 0;
    while (from <= lower.length - term.length) {
      const at = lower.indexOf(term, from);
      if (at < 0) break;
      ranges.push([at, at + term.length]);
      from = at + term.length;
    }
  }
  if (ranges.length === 0) return [{ text }];
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const range of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && range[0] <= prev[1]) prev[1] = Math.max(prev[1], range[1]);
    else merged.push([range[0], range[1]]);
  }
  const ink = matchHighlightColor(t);
  const runs: RichTextRun[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) runs.push({ text: text.slice(cursor, start) });
    runs.push({ text: text.slice(start, end), background: ink });
    cursor = end;
  }
  if (cursor < text.length) runs.push({ text: text.slice(cursor) });
  return runs;
}
