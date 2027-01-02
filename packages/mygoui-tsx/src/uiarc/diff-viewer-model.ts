// Diff viewer layout model: line diff hunks, inline word ranges, fold gaps,
// split alignment and unified deleted blocks. Pure data, no rendering.
import { diffLines, type DiffOp } from "./diff-parse";
import { tokenizeCodeLines, type SyntaxTokenKind } from "./syntax-highlight";

export interface WordRange {
  start: number;
  end: number;
}

export interface DiffHunk {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
  offset: number;
  oldWords: Map<number, WordRange[]>;
  newWords: Map<number, WordRange[]>;
}

export interface DiffGap {
  key: string;
  a: number;
  b: number;
  n: number;
  before: boolean;
  after: boolean;
  hidden: number;
  hideA: number;
  hideB: number;
}

export interface DiffLineRun {
  text: string;
  kind: SyntaxTokenKind;
}

export type LineRole = "text" | "deletion" | "insertion";
export type LineTint = "none" | "added" | "deleted";

export interface DiffLineSpec {
  key: string;
  raw: string;
  display: string;
  runs: DiffLineRun[];
  words: WordRange[];
  num: number;
  role: LineRole;
  desc: string;
  tint: LineTint;
  sign: "+" | "-" | "";
  endMark: string;
}

export type SplitCell =
  | { kind: "line"; line: DiffLineSpec }
  | { kind: "filler"; phase: number };

export type SplitItem =
  | { kind: "separator"; key: string; gap: DiffGap }
  | { kind: "row"; key: string; left: SplitCell; right: SplitCell };

export type UnifiedItem =
  | { kind: "separator"; key: string; gap: DiffGap }
  | { kind: "row"; key: string; line: DiffLineSpec };

export interface DiffModel {
  oldLines: string[];
  newLines: string[];
  hunks: DiffHunk[];
  gaps: DiffGap[];
  added: number;
  deleted: number;
  updatedText: string;
  oldText: string;
  newText: string;
  oldNoNewline: boolean;
  newNoNewline: boolean;
  splitItems: SplitItem[];
  unifiedItems: UnifiedItem[];
}

export interface DiffModelOptions {
  language: string;
  filename: string;
  contextLines: number;
  expandUnchanged: boolean;
  expanded: Set<string>;
}

export function splitTextLines(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n");
  if (normalized === "") return [];
  const lines = normalized.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function isWordChar(ch: string): boolean {
  return ch === "_" || /[\p{L}\p{N}]/u.test(ch);
}

function wordTokens(s: string): WordRange[] {
  const out: WordRange[] = [];
  let i = 0;
  while (i < s.length) {
    const cp = s.codePointAt(i) || 0;
    const ch = String.fromCodePoint(cp);
    const step = ch.length;
    let j = i + step;
    if (isWordChar(ch)) {
      while (j < s.length) {
        const c2 = String.fromCodePoint(s.codePointAt(j) || 0);
        if (!isWordChar(c2)) break;
        j += c2.length;
      }
    } else if (ch !== "\n" && /\s/u.test(ch)) {
      while (j < s.length) {
        const c2 = String.fromCodePoint(s.codePointAt(j) || 0);
        if (c2 === "\n" || !/\s/u.test(c2)) break;
        j += c2.length;
      }
    }
    out.push({ start: i, end: j });
    i = j;
  }
  return out;
}

interface TokenHunk {
  a0: number;
  a1: number;
  b0: number;
  b1: number;
}

function diffTokenIds(a: string[], b: string[]): TokenHunk[] {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const hunks: TokenHunk[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j] && dp[i][j] === dp[i + 1][j + 1] + 1) {
      i++;
      j++;
      continue;
    }
    const a0 = i;
    const b0 = j;
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j] && dp[i][j] === dp[i + 1][j + 1] + 1) break;
      if (j >= m || (i < n && dp[i + 1][j] >= dp[i][j + 1])) {
        i++;
      } else {
        j++;
      }
    }
    if (i > a0 || j > b0) hunks.push({ a0, a1: i, b0, b1: j });
  }
  return hunks;
}

function joinWhitespaceRanges(rs: WordRange[], s: string): WordRange[] {
  if (rs.length < 2) return rs;
  const out: WordRange[] = [rs[0]];
  for (let k = 1; k < rs.length; k++) {
    const r = rs[k];
    const last = out[out.length - 1];
    const gap = s.slice(last.end, r.start);
    let blank = true;
    for (const ch of gap) {
      if (ch === "\n" || !/\s/u.test(ch)) {
        blank = false;
        break;
      }
    }
    if (blank) {
      last.end = r.end;
    } else {
      out.push({ start: r.start, end: r.end });
    }
  }
  return out;
}

function joinWordAlt(rs: WordRange[], s: string): WordRange[] {
  if (rs.length < 2) return rs;
  const out: WordRange[] = [rs[0]];
  for (let k = 1; k < rs.length; k++) {
    const r = rs[k];
    const last = out[out.length - 1];
    const gap = s.slice(last.end, r.start);
    if (Array.from(gap).length <= 1) {
      last.end = r.end;
    } else {
      out.push({ start: r.start, end: r.end });
    }
  }
  return out;
}

function inlineWordDiff(a: string, b: string): [WordRange[], WordRange[]] {
  const ta = wordTokens(a);
  const tb = wordTokens(b);
  const sa = ta.map((r) => a.slice(r.start, r.end));
  const sb = tb.map((r) => b.slice(r.start, r.end));
  const hunks = diffTokenIds(sa, sb);
  const conv = (rs: WordRange[], s: string): WordRange[] => {
    let out: WordRange[] = [];
    for (const r of rs) {
      out = joinWhitespaceRanges([...out, r], s);
    }
    return joinWordAlt(out, s);
  };
  // Merge changed token spans sharing whitespace only (reference diff.join),
  // then word-alt joins ranges one character apart.
  const rawA: WordRange[] = [];
  const rawB: WordRange[] = [];
  for (const h of hunks) {
    if (h.a1 > h.a0) rawA.push({ start: ta[h.a0].start, end: ta[h.a1 - 1].end });
    if (h.b1 > h.b0) rawB.push({ start: tb[h.b0].start, end: tb[h.b1 - 1].end });
  }
  return [conv(rawA, a), conv(rawB, b)];
}

function similarity(a: string, b: string): number {
  const na = a.replace(/\s+/g, "");
  const nb = b.replace(/\s+/g, "");
  if (na === nb) return 1;
  const n = Math.max(na.length, nb.length);
  if (n === 0) return 1;
  let p = 0;
  while (p < na.length && p < nb.length && na[p] === nb[p]) p++;
  let s = 0;
  while (s < na.length - p && s < nb.length - p && na[na.length - 1 - s] === nb[nb.length - 1 - s]) s++;
  return (p + s) / n;
}

function alignBySimilarity(a: string[], b: string[]): number {
  let short = a;
  let long = b;
  if (a.length > b.length) {
    short = b;
    long = a;
  }
  if (short.length === long.length || short.length === 0 || short.length * (long.length - short.length + 1) > 4096) {
    return 0;
  }
  const score = (off: number): number => {
    let s = 0;
    for (let i = 0; i < short.length; i++) s += similarity(short[i], long[i + off]);
    return s;
  };
  let best = 0;
  let bestScore = score(0);
  for (let off = 1; off <= long.length - short.length; off++) {
    const s = score(off);
    if (s > bestScore + 0.5 * short.length) {
      best = off;
      bestScore = s;
    }
  }
  return best;
}

function buildHunkRanges(ops: DiffOp[]): Array<{ a0: number; a1: number; b0: number; b1: number }> {
  const out: Array<{ a0: number; a1: number; b0: number; b1: number }> = [];
  let oi = 0;
  let ni = 0;
  let i = 0;
  while (i < ops.length) {
    if (ops[i].type === "equal") {
      oi++;
      ni++;
      i++;
      continue;
    }
    const a0 = oi;
    const b0 = ni;
    while (i < ops.length && ops[i].type !== "equal") {
      if (ops[i].type === "delete") oi++;
      else if (ops[i].type === "insert") ni++;
      i++;
    }
    out.push({ a0, a1: oi, b0, b1: ni });
  }
  return out;
}

function expandTabsWithMap(raw: string, tabSize: number): { display: string; map: number[] } {
  let display = "";
  let col = 0;
  const map: number[] = new Array(raw.length + 1).fill(0);
  map[0] = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\t") {
      const w = tabSize - (col % tabSize);
      display += " ".repeat(w);
      col += w;
    } else {
      display += ch;
      if (ch !== "\r") col++;
    }
    map[i + 1] = display.length;
  }
  return { display, map };
}

function prepareLine(
  raw: string,
  opts: {
    key: string;
    num: number;
    role: LineRole;
    desc: string;
    tint: LineTint;
    sign: "+" | "-" | "";
    endMark: string;
    words: WordRange[];
    language: string;
    filename: string;
  }
): DiffLineSpec {
  const tokenized = raw === "" ? [] : tokenizeCodeLines(raw, opts.language, opts.filename)[0]?.tokens || [];
  const { display, map } = expandTabsWithMap(raw, 4);
  const runs: DiffLineRun[] = [];
  let off = 0;
  for (const tok of tokenized) {
    const start = off;
    const end = off + tok.text.length;
    off = end;
    const text = display.slice(map[Math.min(start, raw.length)], map[Math.min(end, raw.length)]);
    if (text !== "") runs.push({ text, kind: tok.kind });
  }
  if (off < raw.length) {
    const text = display.slice(map[off], display.length);
    if (text !== "") runs.push({ text, kind: "plain" });
  }
  const words: WordRange[] = [];
  for (const r of opts.words) {
    const start = map[Math.max(0, Math.min(raw.length, r.start))];
    const end = map[Math.max(0, Math.min(raw.length, r.end))];
    if (end > start) words.push({ start, end });
  }
  return {
    key: opts.key,
    raw,
    display,
    runs,
    words,
    num: opts.num,
    role: opts.role,
    desc: opts.desc,
    tint: opts.tint,
    sign: opts.sign,
    endMark: opts.endMark,
  };
}

function fillerPhases(valid: boolean[]): Array<number | null> {
  const out: Array<number | null> = new Array(valid.length).fill(null);
  let r = 0;
  while (r < valid.length) {
    if (valid[r]) {
      r++;
      continue;
    }
    let end = r;
    while (end < valid.length && !valid[end]) end++;
    const rows = end - r;
    const height = rows * 20;
    for (let k = 0; k < rows; k++) out[r + k] = height - k * 20;
    r = end;
  }
  return out;
}

function buildHunkWords(
  hunks: Array<{ a0: number; a1: number; b0: number; b1: number }>,
  oldLines: string[],
  newLines: string[]
): DiffHunk[] {
  return hunks.map((h) => {
    const oldWords = new Map<number, WordRange[]>();
    const newWords = new Map<number, WordRange[]>();
    const a = oldLines.slice(h.a0, h.a1);
    const b = newLines.slice(h.b0, h.b1);
    const offset = a.length > 0 && b.length > 0 ? alignBySimilarity(a, b) : 0;
    if (a.length > 0 && b.length > 0) {
      for (let i = 0; i < a.length; i++) {
        let j = i - offset;
        if (a.length < b.length) j = i + offset;
        if (j < 0 || j >= b.length) continue;
        if (a[i].length > 1000 || b[j].length > 1000) continue;
        const [ra, rb] = inlineWordDiff(a[i], b[j]);
        if (ra.length > 0) oldWords.set(h.a0 + i, ra);
        if (rb.length > 0) newWords.set(h.b0 + j, rb);
      }
    }
    return { ...h, offset, oldWords, newWords };
  });
}

export function buildDiffModel(oldText: string, newText: string, options: DiffModelOptions): DiffModel {
  const oldLines = splitTextLines(oldText);
  const newLines = splitTextLines(newText);
  const ops = diffLines(oldText, newText);
  const hunkRanges = buildHunkRanges(ops);
  const hunks = buildHunkWords(hunkRanges, oldLines, newLines);
  let added = 0;
  let deleted = 0;
  for (const h of hunks) {
    added += h.b1 - h.b0;
    deleted += h.a1 - h.a0;
  }

  const nOld = oldLines.length;
  const nNew = newLines.length;
  const gaps: DiffGap[] = [];
  const ctx = options.contextLines;
  let pa = 0;
  let pb = 0;
  for (let i = 0; i <= hunks.length; i++) {
    const na = i < hunks.length ? hunks[i].a0 : nOld;
    const nb = i < hunks.length ? hunks[i].b0 : nNew;
    let n = nb - pb;
    if (na - pa !== n) n = Math.min(n, na - pa);
    const key = String(pa) + ":" + String(pb) + ":" + String(n);
    const gap: DiffGap = {
      key,
      a: pa,
      b: pb,
      n,
      before: i === 0,
      after: i === hunks.length,
      hidden: 0,
      hideA: 0,
      hideB: 0,
    };
    if (!options.expandUnchanged && n > 0 && !options.expanded.has(key)) {
      let top = ctx;
      let bottom = ctx;
      if (gap.before) top = 0;
      if (gap.after) bottom = 0;
      const hidden = n - top - bottom;
      if (hidden > 1) {
        gap.hidden = hidden;
        gap.hideA = pa + top;
        gap.hideB = pb + top;
      }
    }
    gaps.push(gap);
    if (i < hunks.length) {
      pa = hunks[i].a1;
      pb = hunks[i].b1;
    }
  }

  const oldNoNewline = oldText.length > 0 && !oldText.endsWith("\n");
  const newNoNewline = newText.length > 0 && !newText.endsWith("\n");
  const endMark = "  No newline at end of file";

  const oldSpec = (index: number, tint: LineTint, role: LineRole, desc: string, sign: "+" | "-" | "", words: WordRange[]) =>
    prepareLine(oldLines[index], {
      key: "o:" + String(index),
      num: index + 1,
      role,
      desc,
      tint,
      sign,
      endMark: oldNoNewline && index === nOld - 1 ? endMark : "",
      words,
      language: options.language,
      filename: options.filename,
    });
  const newSpec = (index: number, tint: LineTint, role: LineRole, desc: string, sign: "+" | "-" | "", words: WordRange[]) =>
    prepareLine(newLines[index], {
      key: "n:" + String(index),
      num: index + 1,
      role,
      desc,
      tint,
      sign,
      endMark: newNoNewline && index === nNew - 1 ? endMark : "",
      words,
      language: options.language,
      filename: options.filename,
    });

  const splitItems: SplitItem[] = [];
  for (let gi = 0; gi < gaps.length; gi++) {
    const gap = gaps[gi];
    const emitEqual = (from: number, count: number) => {
      for (let k = 0; k < count; k++) {
        const i = from + k;
        const oi = gap.a + i;
        const ni = gap.b + i;
        splitItems.push({
          kind: "row",
          key: "eq:" + String(oi) + ":" + String(ni),
          left: { kind: "line", line: oldSpec(oi, "none", "text", "Line " + String(oi + 1), "", []) },
          right: { kind: "line", line: newSpec(ni, "none", "text", "Line " + String(ni + 1), "", []) },
        });
      }
    };
    if (gap.hidden > 0) {
      const topCount = gap.hideA - gap.a;
      emitEqual(0, topCount);
      splitItems.push({ kind: "separator", key: "sep:" + gap.key, gap });
      const bottomCount = gap.n - topCount - gap.hidden;
      emitEqual(topCount + gap.hidden, bottomCount);
    } else {
      emitEqual(0, gap.n);
    }
    if (gi < hunks.length) {
      const h = hunks[gi];
      const nA = h.a1 - h.a0;
      const nB = h.b1 - h.b0;
      const rows = Math.max(nA, nB);
      const oldValid: boolean[] = [];
      const newValid: boolean[] = [];
      const oldIdx: number[] = [];
      const newIdx: number[] = [];
      for (let r = 0; r < rows; r++) {
        let oi = r;
        if (nA < rows) oi = r - h.offset;
        let ni = r;
        if (nB < rows) ni = r - h.offset;
        oldIdx.push(oi);
        newIdx.push(ni);
        oldValid.push(oi >= 0 && oi < nA);
        newValid.push(ni >= 0 && ni < nB);
      }
      const oldPhases = fillerPhases(oldValid);
      const newPhases = fillerPhases(newValid);
      for (let r = 0; r < rows; r++) {
        const left: SplitCell = oldValid[r]
          ? {
              kind: "line",
              line: oldSpec(
                h.a0 + oldIdx[r],
                "deleted",
                "deletion",
                "Line " + String(h.a0 + oldIdx[r] + 1),
                "-",
                h.oldWords.get(h.a0 + oldIdx[r]) || []
              ),
            }
          : { kind: "filler", phase: oldPhases[r] || 0 };
        const right: SplitCell = newValid[r]
          ? {
              kind: "line",
              line: newSpec(
                h.b0 + newIdx[r],
                "added",
                "insertion",
                "Line " + String(h.b0 + newIdx[r] + 1),
                "+",
                h.newWords.get(h.b0 + newIdx[r]) || []
              ),
            }
          : { kind: "filler", phase: newPhases[r] || 0 };
        splitItems.push({ kind: "row", key: "h:" + String(gi) + ":" + String(r), left, right });
      }
    }
  }

  // Unified layout: new text lines, deletion blocks above each hunk's first
  // new line (or below the last line when the change sits at the end), and
  // separators over hidden unchanged runs.
  const unifiedItems: UnifiedItem[] = [];
  const sepBefore = new Map<number, DiffGap>();
  const sepAfter = new Map<number, DiffGap>();
  const hiddenNew = new Set<number>();
  for (const gap of gaps) {
    if (gap.hidden <= 0) continue;
    for (let i = gap.hideB; i < gap.hideB + gap.hidden; i++) hiddenNew.add(i);
    const after = gap.hideB + gap.hidden;
    if (after < nNew) {
      sepBefore.set(after, gap);
    } else if (gap.hideB > 0) {
      sepAfter.set(gap.hideB - 1, gap);
    } else if (nNew > 0) {
      sepBefore.set(0, gap);
    }
  }
  const deletedBefore = new Map<number, DiffHunk>();
  const deletedAfter = new Map<number, DiffHunk>();
  const hunkNew = new Map<number, DiffHunk>();
  for (const h of hunks) {
    if (h.a1 > h.a0) {
      if (h.b0 < nNew) deletedBefore.set(h.b0, h);
      else if (nNew === 0) deletedBefore.set(0, h);
      else deletedAfter.set(nNew - 1, h);
    }
    for (let i = h.b0; i < h.b1; i++) hunkNew.set(i, h);
  }
  const pushDeleted = (h: DiffHunk, gi: number) => {
    for (let oi = h.a0; oi < h.a1; oi++) {
      unifiedItems.push({
        kind: "row",
        key: "d:" + String(gi) + ":" + String(oi),
        line: oldSpec(
          oi,
          "deleted",
          "deletion",
          "Old line " + String(oi + 1),
          "-",
          h.oldWords.get(oi) || []
        ),
      });
    }
  };
  for (let i = 0; i < nNew; i++) {
    const sep = sepBefore.get(i);
    if (sep) unifiedItems.push({ kind: "separator", key: "useb:" + sep.key, gap: sep });
    const del = deletedBefore.get(i);
    if (del) pushDeleted(del, hunks.indexOf(del));
    if (!hiddenNew.has(i)) {
      const h = hunkNew.get(i);
      const line = h
        ? newSpec(i, "added", "insertion", "Line " + String(i + 1), "+", h.newWords.get(i) || [])
        : newSpec(i, "none", "text", "Line " + String(i + 1), "", []);
      unifiedItems.push({ kind: "row", key: "u:" + String(i), line });
    }
    const afterSep = sepAfter.get(i);
    if (afterSep) unifiedItems.push({ kind: "separator", key: "usea:" + afterSep.key, gap: afterSep });
    const delAfter = deletedAfter.get(i);
    if (delAfter) pushDeleted(delAfter, hunks.indexOf(delAfter));
  }
  if (nNew === 0) {
    const del = deletedBefore.get(0);
    if (del) pushDeleted(del, 0);
  }

  return {
    oldLines,
    newLines,
    hunks,
    gaps,
    added,
    deleted,
    updatedText: newText,
    oldText,
    newText,
    oldNoNewline,
    newNoNewline,
    splitItems,
    unifiedItems,
  };
}

export function unmodifiedLabel(count: number): string {
  return count === 1 ? "1 unmodified line" : String(count) + " unmodified lines";
}

export function unmodifiedDesc(oldFrom: number, oldTo: number, newFrom: number, newTo: number): string {
  if (oldFrom === newFrom && oldTo === newTo) {
    return "Lines " + String(newFrom) + " to " + String(newTo);
  }
  return (
    "Old lines " + String(oldFrom) + " to " + String(oldTo) +
    ", new lines " + String(newFrom) + " to " + String(newTo)
  );
}
