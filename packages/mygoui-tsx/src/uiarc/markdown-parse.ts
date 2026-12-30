// Block + inline Markdown parser for UIArcMarkdownView. Supports headings,
// paragraphs, ordered/unordered/nested lists, task lists, blockquotes,
// GitHub alerts, pipe tables, fenced code, rules, links and inline styles.

export interface MarkdownTask {
  checked: boolean;
  line: number;
}

export interface MarkdownListItem {
  text: string;
  line: number;
  task?: MarkdownTask;
  children: MarkdownBlock[];
}

export type MarkdownTableAlign = "left" | "center" | "right";

export type MarkdownBlock =
  | { key: string; kind: "heading"; level: number; text: string }
  | { key: string; kind: "paragraph"; text: string }
  | {
      key: string;
      kind: "list";
      ordered: boolean;
      start: number;
      items: MarkdownListItem[];
    }
  | { key: string; kind: "code"; lang: string; text: string }
  | { key: string; kind: "quote"; blocks: MarkdownBlock[] }
  | {
      key: string;
      kind: "alert";
      alert: "note" | "tip" | "important" | "warning" | "caution";
      title: string;
      blocks: MarkdownBlock[];
    }
  | {
      key: string;
      kind: "table";
      align: MarkdownTableAlign[];
      header: string[];
      rows: string[][];
    }
  | { key: string; kind: "hr" };

export interface InlineSegment {
  text: string;
  bold: boolean;
  italic: boolean;
  code: boolean;
  link?: string;
  strike?: boolean;
  mark?: boolean;
}

interface InlineStyle {
  bold: boolean;
  italic: boolean;
  code: boolean;
  link?: string;
  strike?: boolean;
  mark?: boolean;
}

function leadingSpaces(line: string): number {
  let n = 0;
  while (n < line.length && (line[n] === " " || line[n] === "\t")) n++;
  return n;
}

function dedent(line: string, amount: number): string {
  let i = 0;
  let removed = 0;
  while (i < line.length && removed < amount) {
    if (line[i] === " ") {
      i++;
      removed++;
    } else if (line[i] === "\t") {
      i++;
      removed += 4;
    } else {
      break;
    }
  }
  return line.slice(i);
}

function isBlank(line: string): boolean {
  return line.trim() === "";
}

function fenceInfo(line: string): { marker: string; length: number; lang: string } | null {
  const m = /^\s{0,3}(`{3,}|~{3,})\s*(.*)$/.exec(line);
  if (!m) return null;
  const marker = m[1][0];
  const length = m[1].length;
  let lang = (m[2] || "").trim();
  // Strip optional fence info attributes after language token.
  const space = lang.search(/\s/);
  if (space >= 0) lang = lang.slice(0, space);
  return { marker, length, lang };
}

function headingInfo(line: string): { level: number; text: string } | null {
  const m = /^\s{0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*#*[ \t]*$/.exec(line);
  if (!m) return null;
  if (m[2] === undefined && !/^\s{0,3}#{1,6}\s*$/.test(line)) return null;
  return { level: m[1].length, text: (m[2] || "").trim() };
}

function isHrLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 3) return false;
  const compact = trimmed.replace(/\s+/g, "");
  return /^(\*{3,}|-{3,}|_{3,})$/.test(compact);
}

function setextLevel(line: string): number | null {
  if (/^\s{0,3}=+\s*$/.test(line)) return 1;
  if (/^\s{0,3}-+\s*$/.test(line)) return 2;
  return null;
}

function listMarker(line: string): { indent: number; ordered: boolean; start: number; text: string } | null {
  const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
  if (!m) return null;
  const ordered = /^\d/.test(m[2]);
  const start = ordered ? parseInt(m[2], 10) : 1;
  return { indent: m[1].replace(/\t/g, "    ").length, ordered, start, text: m[3] };
}

function quoteLine(line: string): string | null {
  const m = /^\s{0,3}>\s?(.*)$/.exec(line);
  return m ? m[1] : null;
}

function splitTableRow(line: string): string[] {
  let body = line.trim();
  if (body.startsWith("|")) body = body.slice(1);
  if (body.endsWith("|") && !body.endsWith("\\|")) body = body.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "\\" && body[i + 1] === "|") {
      cur += "|";
      i++;
      continue;
    }
    if (ch === "|") {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function tableDelimiter(line: string): MarkdownTableAlign[] | null {
  if (!line.includes("-")) return null;
  const cells = splitTableRow(line);
  if (cells.length === 0) return null;
  const align: MarkdownTableAlign[] = [];
  for (const cell of cells) {
    const trimmed = cell.trim();
    if (!/^:?-{1,}:?$/.test(trimmed)) return null;
    const left = trimmed.startsWith(":");
    const right = trimmed.endsWith(":");
    align.push(left && right ? "center" : right ? "right" : "left");
  }
  return align;
}

function isTableStart(lines: string[], i: number, end: number): boolean {
  if (i + 1 >= end) return false;
  if (!lines[i].includes("|")) return false;
  return tableDelimiter(lines[i + 1]) !== null;
}

function startsBlock(lines: string[], i: number, end: number): boolean {
  const line = lines[i];
  if (isBlank(line)) return true;
  if (fenceInfo(line)) return true;
  if (headingInfo(line)) return true;
  if (isHrLine(line)) return true;
  if (quoteLine(line) !== null) return true;
  if (listMarker(line)) return true;
  if (isTableStart(lines, i, end)) return true;
  return false;
}

function parseBlocks(
  lines: string[],
  start: number,
  end: number,
  keyPrefix: string,
  depth = 0
): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let i = start;
  let idx = 0;
  const nextKey = () => keyPrefix + "b" + idx++;
  while (i < end) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }
    // Fenced code block.
    const fence = fenceInfo(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < end) {
        const close = fenceInfo(lines[i]);
        if (close && close.marker === fence.marker && close.length >= fence.length) {
          i++;
          break;
        }
        body.push(lines[i]);
        i++;
      }
      blocks.push({ key: nextKey(), kind: "code", lang: fence.lang, text: body.join("\n") });
      continue;
    }
    // ATX heading.
    const heading = headingInfo(line);
    if (heading) {
      blocks.push({ key: nextKey(), kind: "heading", level: heading.level, text: heading.text });
      i++;
      continue;
    }
    // Setext heading (two-line underline).
    if (i + 1 < end && !startsBlock(lines, i, end)) {
      const level = setextLevel(lines[i + 1]);
      if (level !== null && line.trim() !== "") {
        blocks.push({ key: nextKey(), kind: "heading", level, text: line.trim() });
        i += 2;
        continue;
      }
    }
    if (isHrLine(line)) {
      blocks.push({ key: nextKey(), kind: "hr" });
      i++;
      continue;
    }
    // Blockquote / GitHub alert.
    if (quoteLine(line) !== null) {
      const inner: string[] = [];
      while (i < end) {
        const stripped = quoteLine(lines[i]);
        if (stripped === null) break;
        inner.push(stripped);
        i++;
      }
      const alertMatch =
        inner.length > 0
          ? /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i.exec(inner[0])
          : null;
      if (alertMatch) {
        const kind = alertMatch[1].toLowerCase() as
          | "note"
          | "tip"
          | "important"
          | "warning"
          | "caution";
        const title = kind.charAt(0).toUpperCase() + kind.slice(1);
        const rest = inner.slice(1);
        blocks.push({
          key: nextKey(),
          kind: "alert",
          alert: kind,
          title,
          blocks: parseBlocks(rest, 0, rest.length, keyPrefix + "a" + idx + ".", depth + 1),
        });
      } else {
        blocks.push({
          key: nextKey(),
          kind: "quote",
          blocks: parseBlocks(inner, 0, inner.length, keyPrefix + "q" + idx + ".", depth + 1),
        });
      }
      continue;
    }
    // Pipe table.
    if (isTableStart(lines, i, end)) {
      const align = tableDelimiter(lines[i + 1])!;
      const header = splitTableRow(lines[i]);
      const cols = Math.max(align.length, header.length);
      const padRow = (cells: string[]) => {
        const out = cells.slice(0, cols);
        while (out.length < cols) out.push("");
        return out;
      };
      const paddedAlign = align.slice();
      while (paddedAlign.length < cols) paddedAlign.push("left");
      const rows: string[][] = [];
      i += 2;
      while (i < end && !isBlank(lines[i]) && lines[i].includes("|")) {
        if (fenceInfo(lines[i]) || headingInfo(lines[i]) || quoteLine(lines[i]) !== null) break;
        rows.push(padRow(splitTableRow(lines[i])));
        i++;
      }
      blocks.push({
        key: nextKey(),
        kind: "table",
        align: paddedAlign,
        header: padRow(header),
        rows,
      });
      continue;
    }
    // Lists.
    const firstMarker = listMarker(line);
    if (firstMarker) {
      const baseIndent = firstMarker.indent;
      const ordered = firstMarker.ordered;
      const startNumber = firstMarker.start;
      const items: MarkdownListItem[] = [];
      while (i < end) {
        const m = listMarker(lines[i]);
        if (!m || m.indent !== baseIndent || m.ordered !== ordered) break;
        let text = m.text;
        const lineNo = i;
        i++;
        const childLines: string[] = [];
        while (i < end) {
          const cur = lines[i];
          if (isBlank(cur)) break;
          const nextMarker = listMarker(cur);
          if (nextMarker) {
            if (nextMarker.indent <= baseIndent) break;
            childLines.push(dedent(cur, baseIndent + 2));
            i++;
            continue;
          }
          const leading = leadingSpaces(cur);
          if (leading > baseIndent) {
            childLines.push(dedent(cur, baseIndent + 2));
            i++;
            continue;
          }
          // Lazy continuation of the item text unless a new block starts.
          if (startsBlock(lines, i, end)) break;
          text += " " + cur.trim();
          i++;
        }
        let task: MarkdownTask | undefined;
        const taskMatch = /^\[([ xX])\]\s+(.*)$/.exec(text);
        if (taskMatch) {
          task = { checked: taskMatch[1].toLowerCase() === "x", line: lineNo };
          text = taskMatch[2];
        }
        const children =
          childLines.length > 0
            ? parseBlocks(childLines, 0, childLines.length, keyPrefix + "l" + idx + ".", depth + 1)
            : [];
        items.push({ text, line: lineNo, task, children });
        if (i < end && isBlank(lines[i])) break;
      }
      blocks.push({
        key: nextKey(),
        kind: "list",
        ordered,
        start: startNumber,
        items,
      });
      continue;
    }
    // Paragraph.
    const para: string[] = [];
    while (i < end) {
      if (isBlank(lines[i])) break;
      // Setext underline turns the accumulated paragraph into a heading.
      if (para.length > 0) {
        const level = setextLevel(lines[i]);
        if (level !== null) {
          blocks.push({
            key: nextKey(),
            kind: "heading",
            level,
            text: para.join(" ").trim(),
          });
          para.length = 0;
          i++;
          break;
        }
      }
      if (para.length > 0 && startsBlock(lines, i, end)) break;
      para.push(lines[i]);
      i++;
    }
    if (para.length > 0) {
      blocks.push({ key: nextKey(), kind: "paragraph", text: para.join("\n") });
    }
  }
  return blocks;
}

/** Parse Markdown source into renderable blocks. */
export function parseMarkdownBlocks(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  return parseBlocks(lines, 0, lines.length, "", 0);
}

function pushSegment(out: InlineSegment[], text: string, style: InlineStyle): void {
  if (!text) return;
  const last = out[out.length - 1];
  if (
    last &&
    last.bold === style.bold &&
    last.italic === style.italic &&
    last.code === style.code &&
    last.link === style.link &&
    Boolean(last.strike) === Boolean(style.strike) &&
    Boolean(last.mark) === Boolean(style.mark)
  ) {
    last.text += text;
    return;
  }
  out.push({
    text,
    bold: style.bold,
    italic: style.italic,
    code: style.code,
    link: style.link,
    strike: style.strike,
    mark: style.mark,
  });
}

function findClosing(text: string, marker: string, from: number): number {
  let idx = text.indexOf(marker, from);
  while (idx >= 0) {
    if (marker.length === 1 && (text[idx + 1] === marker || text[idx - 1] === marker)) {
      // Skip doubled markers when looking for single emphasis.
      idx = text.indexOf(marker, idx + 1);
      continue;
    }
    return idx;
  }
  return -1;
}

function parseInlineRange(text: string, style: InlineStyle, out: InlineSegment[]): void {
  let buf = "";
  const flush = () => {
    if (buf) {
      pushSegment(out, buf, style);
      buf = "";
    }
  };
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < text.length) {
      buf += text[i + 1];
      i += 2;
      continue;
    }
    if (ch === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i) {
        flush();
        pushSegment(out, text.slice(i + 1, end), { ...style, code: true });
        i = end + 1;
        continue;
      }
    }
    if (ch === "!" && text[i + 1] === "[") {
      const close = text.indexOf("](", i + 2);
      if (close > 0) {
        const paren = text.indexOf(")", close + 2);
        if (paren > 0) {
          flush();
          const alt = text.slice(i + 2, close);
          const url = text.slice(close + 2, paren).trim().split(/\s+/)[0];
          pushSegment(out, alt || url, { ...style, link: url });
          i = paren + 1;
          continue;
        }
      }
    }
    if (ch === "[") {
      const close = text.indexOf("](", i + 1);
      if (close > 0) {
        const paren = text.indexOf(")", close + 2);
        if (paren > 0) {
          flush();
          const label = text.slice(i + 1, close);
          const url = text.slice(close + 2, paren).trim().split(/\s+/)[0];
          parseInlineRange(label, { ...style, link: url }, out);
          i = paren + 1;
          continue;
        }
      }
    }
    if (ch === "<") {
      const m = /^<((?:https?|mailto):[^>\s]+)>/i.exec(text.slice(i));
      if (m) {
        flush();
        pushSegment(out, m[1], { ...style, link: m[1] });
        i += m[0].length;
        continue;
      }
    }
    if (text.startsWith("**", i) || text.startsWith("__", i)) {
      const marker = text.slice(i, i + 2);
      const end = text.indexOf(marker, i + 2);
      if (end > i + 2) {
        flush();
        parseInlineRange(text.slice(i + 2, end), { ...style, bold: true }, out);
        i = end + 2;
        continue;
      }
    }
    if (text.startsWith("~~", i)) {
      const end = text.indexOf("~~", i + 2);
      if (end > i + 2) {
        flush();
        parseInlineRange(text.slice(i + 2, end), { ...style, strike: true }, out);
        i = end + 2;
        continue;
      }
    }
    if (text.startsWith("==", i)) {
      const end = text.indexOf("==", i + 2);
      if (end > i + 2) {
        flush();
        parseInlineRange(text.slice(i + 2, end), { ...style, mark: true }, out);
        i = end + 2;
        continue;
      }
    }
    if (ch === "*" || ch === "_") {
      const next = text[i + 1] || "";
      if (next !== "" && next !== " ") {
        const end = findClosing(text, ch, i + 1);
        if (end > i + 1 && text[end - 1] !== " ") {
          flush();
          parseInlineRange(text.slice(i + 1, end), { ...style, italic: true }, out);
          i = end + 1;
          continue;
        }
      }
    }
    buf += ch;
    i++;
  }
  flush();
}

/** Parse inline Markdown into styled segments. */
export function parseMarkdownInline(text: string): InlineSegment[] {
  const out: InlineSegment[] = [];
  parseInlineRange(text, { bold: false, italic: false, code: false }, out);
  return out.length ? out : [{ text, bold: false, italic: false, code: false }];
}
