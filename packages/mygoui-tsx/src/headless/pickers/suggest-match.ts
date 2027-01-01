/** Reference matchSuggestions: prefix matches precede substring matches. */
export function matchSuggestionOptions(all: string[], query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return all;
  const starts: string[] = [];
  const contains: string[] = [];
  for (const opt of all) {
    const lower = opt.toLowerCase();
    if (lower.startsWith(q)) starts.push(opt);
    else if (lower.includes(q)) contains.push(opt);
  }
  return [...starts, ...contains];
}
