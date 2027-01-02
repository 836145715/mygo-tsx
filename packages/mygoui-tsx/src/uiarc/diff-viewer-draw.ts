// Canvas command builders for the DiffViewer's painted code rows.
import { measureText } from "@mygo-tsx/core";
import type { CanvasCommand, CanvasGlyphRun } from "@mygo-tsx/core";
import { alpha, type Tokens } from "../theme";
import { mixOklabFallback } from "../theme/color";
import type { DiffLineSpec, LineTint, WordRange } from "./diff-viewer-model";
import { syntaxTokenColor } from "./syntax-highlight";

export const CODE_FONT_SIZE = 13;
export const CODE_LINE_HEIGHT = 20;
const FALLBACK_CHAR_WIDTH = 7.6171875;

let cachedCharWidth = 0;
export function codeCharWidth(): number {
  if (cachedCharWidth > 0) return cachedCharWidth;
  let w = FALLBACK_CHAR_WIDTH;
  try {
    const m = measureText("0", { style: { fontFamily: "monospace", fontSize: CODE_FONT_SIZE, noWrap: true } });
    if (m && Number.isFinite(m.width) && m.width > 0) w = m.width;
  } catch (_) {
    // headless tests have no native text system
  }
  cachedCharWidth = w;
  return w;
}

let cachedBaseline: number | null = null;
export function codeBaselineY(): number {
  if (cachedBaseline !== null) return cachedBaseline;
  let baseline = 14.8455;
  try {
    const m = measureText("0", { style: { fontFamily: "monospace", fontSize: CODE_FONT_SIZE, noWrap: true } });
    const line = m && m.lines && m.lines[0];
    if (line && line.ascent > 0) {
      const asc = line.ascent;
      const desc = line.descent > 0 ? line.descent : 0;
      baseline = (CODE_LINE_HEIGHT - (asc + desc)) / 2 + asc;
    }
  } catch (_) {
    // fallback baseline for headless tests
  }
  cachedBaseline = baseline;
  return baseline;
}

export function gutterWidthFor(maxLines: number): number {
  const cw = codeCharWidth();
  const digits = Math.max(3, String(Math.max(1, maxLines)).length);
  return Math.ceil(digits * cw + cw * 1.5 + 4 + 6);
}

export function codeTextX(gutterW: number): number {
  return gutterW + 4 + codeCharWidth() * 2;
}

export interface DiffColors {
  line: string;
  gutter: string;
  word: string;
  number: string;
  sign: string;
}

export function diffColors(tk: Tokens, tint: LineTint): DiffColors {
  if (tint === "added") {
    const tone = tk.tones.green;
    return {
      line: mixOklabFallback(tk.surface, tone, tk.dark ? 0.2 : 0.12),
      gutter: mixOklabFallback(tk.surface, tone, tk.dark ? 0.15 : 0.09),
      word: alpha(tone, tk.dark ? 0.2 : 0.15),
      number: tone,
      sign: tone,
    };
  }
  if (tint === "deleted") {
    const tone = tk.tones.rose;
    return {
      line: mixOklabFallback(tk.surface, tone, tk.dark ? 0.2 : 0.12),
      gutter: mixOklabFallback(tk.surface, tone, tk.dark ? 0.15 : 0.09),
      word: alpha(tone, tk.dark ? 0.2 : 0.15),
      number: tone,
      sign: tone,
    };
  }
  return {
    line: tk.surface,
    gutter: tk.surface,
    word: "#00000000",
    number: tk.textMuted,
    sign: tk.textMuted,
  };
}

function wordCommands(
  words: WordRange[],
  textX: number,
  cw: number,
  color: string
): CanvasCommand[] {
  if (words.length === 0 || color === "#00000000") return [];
  const out: CanvasCommand[] = [];
  for (const r of words) {
    const w = (r.end - r.start) * cw;
    if (w <= 0) continue;
    out.push(["rect", textX + r.start * cw, 0, w, CODE_LINE_HEIGHT, color, 3]);
  }
  return out;
}

export function lineCanvasCommands(
  line: DiffLineSpec,
  tk: Tokens,
  gutterW: number,
  unified = false
): CanvasCommand[] {
  const cw = codeCharWidth();
  const baseline = codeBaselineY();
  const colors = diffColors(tk, line.tint);
  const textX = codeTextX(gutterW);
  const occurrence = alpha(tk.dark ? "#ffffff" : "#000000", tk.dark ? 0.1 : 0.07);
  const wordColor = unified && line.tint === "deleted" ? colors.word : occurrence;
  const cmds: CanvasCommand[] = [];
  cmds.push(...wordCommands(line.words, textX, cw, wordColor));
  if (line.sign !== "") {
    const sx = textX - cw * 1.5;
    const runs: CanvasGlyphRun[] = [[line.sign, colors.sign, 400, false]];
    cmds.push(["glyphline", sx, baseline, "monospace", CODE_FONT_SIZE, colors.sign, runs]);
  }
  const runs: CanvasGlyphRun[] = [];
  for (const run of line.runs) {
    if (run.text === "") continue;
    const c = syntaxTokenColor(run.kind, tk);
    runs.push([run.text, c.fg, c.bold ? 700 : 400, Boolean(c.italic)]);
  }
  if (line.endMark !== "") {
    runs.push([line.endMark, tk.textMuted, 400, false]);
  }
  if (runs.length > 0) {
    cmds.push(["glyphline", textX, baseline, "monospace", CODE_FONT_SIZE, tk.foreground, runs]);
  }
  const numText = String(line.num);
  const numWidth = numText.length * cw;
  const numX = gutterW - 4 - cw * 0.5 - numWidth;
  const numRuns: CanvasGlyphRun[] = [[numText, colors.number, 400, false]];
  cmds.push(["glyphline", numX, baseline, "monospace", CODE_FONT_SIZE, colors.number, numRuns]);
  return cmds;
}

export function hatchCanvasCommands(
  phase: number,
  gutterW: number,
  maxX: number,
  tk: Tokens
): CanvasCommand[] {
  const color = alpha(tk.foreground, 0.07);
  const cmds: CanvasCommand[] = [["glyphline", 0, 0, "monospace", CODE_FONT_SIZE, tk.foreground, []]];
  // Drawn in a Canvas clipped to the text column (x' = x - gutterW), with
  // full diagonals from the row bottom to its top so the clip, not a segment
  // end, cuts the stripes at both sides as in the editor's filler.
  const room = Math.max(0, maxX - gutterW);
  const maxS = room + CODE_LINE_HEIGHT;
  const base = ((phase % 8) + 8) % 8;
  for (let s = base; s < maxS; s += 8) {
    if (s <= 0) continue;
    // x' + y = s, from y = row height to y = 0.
    cmds.push(["line", s - CODE_LINE_HEIGHT, CODE_LINE_HEIGHT, s, 0, 1, color]);
  }
  return cmds;
}
