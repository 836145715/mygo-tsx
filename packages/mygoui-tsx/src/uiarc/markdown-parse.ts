// Block + inline Markdown parser for UIArcMarkdownView. Supports headings,
// paragraphs, ordered/unordered/nested lists, task lists, blockquotes,
// GitHub alerts, pipe tables, fenced and indented code, rules, links, images,
// autolinks, inline HTML formatting tags, entities and inline styles.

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
      depth: number;
      loose: boolean;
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
  underline?: boolean;
}

interface InlineStyle {
  bold: boolean;
  italic: boolean;
  code: boolean;
  link?: string;
  strike?: boolean;
  mark?: boolean;
  underline?: boolean;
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
  const space = lang.search(/\s/);
  if (space >= 0) lang = lang.slice(0, space);
  lang = lang.replace(/^\{?\.?/, "").replace(/\}$/, "");
  return { marker, length, lang };
}

function headingInfo(line: string): { level: number; text: string } | null {
  const m = /^\s{0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/.exec(line);
  if (!m) return null;
  let text = (m[2] || "").trim();
  // Closing hash sequence only counts when separated from the text.
  text = text.replace(/(?:^|[ \t]+)#+[ \t]*$/, "").trim();
  return { level: m[1].length, text };
}

function isHrLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 3) return false;
  const compact = trimmed.replace(/\s+/g, "");
  if (!/^(\*{3,}|-{3,}|_{3,})$/.test(compact)) return false;
  return /^(\*\s*){3,}$|^(-\s*){3,}$|^(_\s*){3,}$/.test(trimmed);
}

function setextLevel(line: string): number | null {
  if (/^\s{0,3}=+\s*$/.test(line)) return 1;
  if (/^\s{0,3}-+\s*$/.test(line)) return 2;
  return null;
}

interface ListMarker {
  indent: number;
  ordered: boolean;
  bullet: string;
  delimiter: string;
  start: number;
  text: string;
  contentIndent: number;
}

function listMarker(line: string): ListMarker | null {
  const m = /^(\s*)([-*+]|\d+[.)])([ \t]+)(.*)$/.exec(line);
  if (!m) return null;
  const rawIndent = m[1].replace(/\t/g, "    ").length;
  const marker = m[2];
  const ordered = /^\d/.test(marker);
  const start = ordered ? parseInt(marker, 10) : 1;
  const bullet = ordered ? "" : marker;
  const delimiter = ordered ? marker[marker.length - 1] : "";
  const columnIndent = rawIndent + 1 > 4 && !isBlank(line) ? 0 : rawIndent;
  const spaces = Math.min(m[3].replace(/\t/g, "    ").length, 4);
  return {
    indent: columnIndent,
    ordered,
    bullet,
    delimiter,
    start,
    text: m[4],
    contentIndent: columnIndent + marker.length + spaces,
  };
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
  if (!line.includes("-") || !line.includes("|")) return null;
  const cells = splitTableRow(line);
  if (cells.length === 0) return null;
  const align: MarkdownTableAlign[] = [];
  for (const cell of cells) {
    const trimmed = cell.trim();
    if (!/^:?-+:?$/.test(trimmed)) return null;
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

function isIndentedCode(line: string): boolean {
  return /^(?: {4}|\t)/.test(line);
}

function parseBlocks(
  lines: string[],
  start: number,
  end: number,
  keyPrefix: string,
  depth = 0,
  lineOffset = 0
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
        if (close && close.marker === fence.marker && close.length >= fence.length && close.lang === "") {
          i++;
          break;
        }
        body.push(lines[i]);
        i++;
      }
      blocks.push({ key: nextKey(), kind: "code", lang: fence.lang, text: body.join("\n") });
      continue;
    }
    // Indented code block.
    if (isIndentedCode(line) && (i === start || isBlank(lines[i - 1]))) {
      const body: string[] = [];
      while (i < end) {
        if (isBlank(lines[i])) {
          let j = i;
          while (j < end && isBlank(lines[j])) j++;
          if (j < end && isIndentedCode(lines[j])) {
            while (i < j) {
              body.push("");
              i++;
            }
            continue;
          }
          break;
        }
        if (!isIndentedCode(lines[i])) break;
        body.push(dedent(lines[i], 4));
        i++;
      }
      blocks.push({ key: nextKey(), kind: "code", lang: "", text: body.join("\n").replace(/\n+$/, "") });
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
      if (level !== null && line.trim() !== "" && !isHrLine(line)) {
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
        if (stripped === null) {
          // Lazy continuation of a quote paragraph.
          if (!isBlank(lines[i]) && !startsBlock(lines, i, end) && inner.length > 0 && !isBlank(inner[inner.length - 1])) {
            inner.push(lines[i].trim());
            i++;
            continue;
          }
          break;
        }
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
      const baseContentIndent = firstMarker.contentIndent;
      const ordered = firstMarker.ordered;
      const startNumber = firstMarker.start;
      const items: MarkdownListItem[] = [];
      let loose = false;
      let stopList = false;
      while (i < end && !stopList) {
        const m = listMarker(lines[i]);
        if (
          !m ||
          m.indent !== baseIndent ||
          m.ordered !== ordered ||
          (ordered && m.delimiter !== firstMarker.delimiter) ||
          (!ordered && m.bullet !== firstMarker.bullet && items.length > 0 && false)
        ) {
          break;
        }
        let text = m.text;
        const lineNo = i;
        i++;
        const childLines: string[] = [];
        let sawBlank = false;
        while (i < end) {
          const cur = lines[i];
          if (isBlank(cur)) {
            let j = i;
            while (j < end && isBlank(lines[j])) j++;
            if (j >= end) {
              i = j;
              stopList = true;
              break;
            }
            const nextM = listMarker(lines[j]);
            if (nextM && nextM.indent === baseIndent && nextM.ordered === ordered) {
              loose = true;
              i = j;
              break;
            }
            if (leadingSpaces(lines[j]) > baseIndent) {
              loose = true;
              sawBlank = true;
              childLines.push("");
              i = j;
              continue;
            }
            i = j;
            stopList = true;
            break;
          }
          const nextM = listMarker(cur);
          if (nextM) {
            if (nextM.indent <= baseIndent) break;
            childLines.push(dedent(cur, baseContentIndent));
            i++;
            continue;
          }
          const leading = leadingSpaces(cur);
          if (leading > baseIndent) {
            if (!sawBlank && childLines.length === 0 && !isIndentedCode(cur)) {
              text += " " + cur.trim();
            } else {
              childLines.push(dedent(cur, baseContentIndent));
            }
            i++;
            continue;
          }
          // Lazy continuation of item text unless a new block starts.
          if (startsBlock(lines, i, end)) break;
          text += " " + cur.trim();
          i++;
        }
        let task: MarkdownTask | undefined;
        const taskMatch = /^\[([ xX])\](?:\s+(.*)|$)/.exec(text);
        if (taskMatch) {
          task = { checked: taskMatch[1].toLowerCase() === "x", line: lineNo + 1 + lineOffset };
          text = taskMatch[2] || "";
        }
        const children =
          childLines.length > 0
            ? parseBlocks(
                childLines,
                0,
                childLines.length,
                keyPrefix + "l" + idx + ".i" + items.length + ".",
                depth + 1,
                lineNo + 1 + lineOffset
              )
            : [];
        items.push({ text, line: lineNo + 1 + lineOffset, task, children });
        if (stopList) break;
        if (i < end && isBlank(lines[i])) {
          let j = i;
          while (j < end && isBlank(lines[j])) j++;
          const nextM = j < end ? listMarker(lines[j]) : null;
          if (nextM && nextM.indent === baseIndent && nextM.ordered === ordered) {
            loose = true;
            i = j;
            continue;
          }
          i = j;
          stopList = true;
          break;
        }
      }
      blocks.push({
        key: nextKey(),
        kind: "list",
        ordered,
        start: startNumber,
        depth,
        loose,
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
    Boolean(last.mark) === Boolean(style.mark) &&
    Boolean(last.underline) === Boolean(style.underline)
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
    underline: style.underline,
  });
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  copy: "©",
  reg: "®",
  trade: "™",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  larr: "←",
  rarr: "→",
  uarr: "↑",
  darr: "↓",
};

function decodeEntity(match: string): string | null {
  const body = match.slice(1, -1);
  if (body.startsWith("#")) {
    const cp = body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff) return null;
    try {
      return String.fromCodePoint(cp);
    } catch {
      return null;
    }
  }
  const named = ENTITIES[body.toLowerCase()];
  return named === undefined ? null : named;
}

function countRun(text: string, i: number, ch: string): number {
  let n = 0;
  while (text[i + n] === ch) n++;
  return n;
}

function isWordChar(ch: string): boolean {
  return /[A-Za-z0-9]/.test(ch || "");
}

function intrawordOk(text: string, idx: number, marker: string, open: boolean): boolean {
  if (marker !== "_" && marker !== "__") return true;
  if (open) return !isWordChar(text[idx - 1] || "");
  return !isWordChar(text[idx + marker.length] || "");
}

interface DelimMatch {
  index: number;
  length: number;
}

function findDelimiterClose(
  text: string,
  from: number,
  marker: string,
  allowIntraword = true
): DelimMatch | null {
  const ch = marker[0];
  const openLen = marker.length;
  let i = from;
  while (i < text.length) {
    if (text[i] === "\\") {
      i += 2;
      continue;
    }
    if (text[i] !== ch) {
      i++;
      continue;
    }
    const run = countRun(text, i, ch);
    let closeIndex = -1;
    if (openLen === 1) {
      if (run === 1) closeIndex = i;
      else if (run >= 3) closeIndex = i + run - 1;
    } else if (openLen === 2) {
      if (run === 2) closeIndex = i;
      else if (run >= 3) closeIndex = i + run - 2;
    } else if (openLen === 3) {
      if (run >= 3) closeIndex = i + (run === 3 ? 0 : run - 3);
    }
    if (closeIndex >= 0) {
      if (closeIndex > from && text[closeIndex - 1] !== " " && text[closeIndex - 1] !== "\t") {
        if (allowIntraword || intrawordOk(text, closeIndex, marker, false)) {
          return { index: closeIndex, length: Math.min(openLen, run) };
        }
      }
    }
    i += Math.max(run, 1);
  }
  return null;
}

function parseLinkDestination(inner: string): string {
  let body = inner.trim();
  if (!body) return "";
  if (body.startsWith("<")) {
    const end = body.indexOf(">");
    if (end > 0) return body.slice(1, end).trim();
  }
  const space = body.search(/\s/);
  if (space >= 0) body = body.slice(0, space);
  return body;
}

function findBalanced(text: string, start: number, open: string, close: string): number {
  let depth = 1;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\") {
      i++;
      continue;
    }
    if (open === close) {
      if (ch === close) {
        depth--;
        if (depth === 0) return i;
      }
      continue;
    }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

interface LinkToken {
  label: string;
  url: string;
  end: number;
  image: boolean;
}

function parseLinkAt(text: string, i: number, image: boolean): LinkToken | null {
  const labelStart = image ? i + 2 : i + 1;
  const labelEnd = findBalanced(text, labelStart, "[", "]");
  if (labelEnd < 0) return null;
  if (text[labelEnd + 1] !== "(") return null;
  const destEnd = findBalanced(text, labelEnd + 2, "(", ")");
  if (destEnd < 0) return null;
  const label = text.slice(labelStart, labelEnd);
  const url = parseLinkDestination(text.slice(labelEnd + 2, destEnd));
  return { label, url, end: destEnd + 1, image };
}

interface HtmlTagToken {
  name: string;
  closing: boolean;
  selfClosing: boolean;
  attrs: string;
  end: number;
}

function parseHtmlTag(text: string, i: number): HtmlTagToken | null {
  if (text[i] !== "<") return null;
  const rest = text.slice(i);
  const m = /^<\s*(\/?)\s*([A-Za-z][A-Za-z0-9-]*)(?:(\s[^<>]*?)?)(\/?)\s*>/.exec(rest);
  if (!m) return null;
  const closing = m[1] === "/";
  const name = m[2].toLowerCase();
  const attrs = m[3] || "";
  const selfClosing = m[4] === "/" || ["br", "img", "hr", "input", "meta", "link", "source", "wbr"].includes(name);
  return { name, closing, selfClosing, attrs, end: i + m[0].length };
}

function htmlAttr(attrs: string, name: string): string | undefined {
  const re = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'>]+))", "i");
  const m = re.exec(attrs);
  return m ? (m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]) : undefined;
}

function findClosingHtmlTag(text: string, from: number, tag: HtmlTagToken): { start: number; end: number } | null {
  let depth = 1;
  let i = from;
  while (i < text.length) {
    const idx = text.indexOf("<", i);
    if (idx < 0) return null;
    const t = parseHtmlTag(text, idx);
    if (!t || t.name !== tag.name) {
      i = idx + 1;
      continue;
    }
    if (t.closing) {
      depth--;
      if (depth === 0) return { start: idx, end: t.end };
    } else if (!t.selfClosing) {
      depth++;
    }
    i = t.end;
  }
  return null;
}

const FORMAT_TAG_STYLE: Record<string, Partial<InlineStyle>> = {
  b: { bold: true },
  strong: { bold: true },
  i: { italic: true },
  em: { italic: true },
  u: { underline: true },
  ins: { underline: true },
  s: { strike: true },
  del: { strike: true },
  strike: { strike: true },
  code: { code: true },
  kbd: { code: true },
  samp: { code: true },
  mark: { mark: true },
  small: {},
  sub: {},
  sup: {},
};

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
      const next = text[i + 1];
      if (next === "\n") {
        flush();
        pushSegment(out, "\n", style);
        i += 2;
        continue;
      }
      if ("!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~".includes(next)) {
        buf += next;
        i += 2;
        continue;
      }
      buf += ch;
      i++;
      continue;
    }
    if (ch === "`") {
      const run = countRun(text, i, "`");
      const marker = "`".repeat(run);
      let search = i + run;
      let end = -1;
      while (search < text.length) {
        const idx = text.indexOf(marker, search);
        if (idx < 0) break;
        if (countRun(text, idx, "`") === run) {
          end = idx;
          break;
        }
        search = idx + 1;
      }
      if (end > i) {
        flush();
        let code = text.slice(i + run, end).replace(/\n/g, " ");
        if (code.startsWith(" ") && code.endsWith(" ") && code.trim() !== "") {
          code = code.slice(1, -1);
        }
        pushSegment(out, code, { ...style, code: true });
        i = end + run;
        continue;
      }
    }
    if (ch === "!" && text[i + 1] === "[") {
      const link = parseLinkAt(text, i, true);
      if (link) {
        flush();
        if (link.label) {
          parseInlineRange(link.label, link.url ? { ...style, link: link.url } : style, out);
        }
        i = link.end;
        continue;
      }
    }
    if (ch === "[") {
      const link = parseLinkAt(text, i, false);
      if (link) {
        flush();
        parseInlineRange(link.label, { ...style, link: link.url }, out);
        i = link.end;
        continue;
      }
    }
    if (ch === "<") {
      const auto = /^<((?:https?|mailto):[^>\s]+|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)>/i.exec(text.slice(i));
      if (auto) {
        flush();
        pushSegment(out, auto[1], { ...style, link: auto[1] });
        i += auto[0].length;
        continue;
      }
      const tag = parseHtmlTag(text, i);
      if (tag) {
        if (tag.closing) {
          buf += text.slice(i, tag.end);
          i = tag.end;
          continue;
        }
        if (tag.name === "br") {
          flush();
          pushSegment(out, "\n", style);
          i = tag.end;
          continue;
        }
        if (tag.name === "img") {
          const alt = htmlAttr(tag.attrs, "alt") || "image";
          flush();
          pushSegment(out, alt, style);
          i = tag.end;
          continue;
        }
        if (tag.name === "a") {
          const href = htmlAttr(tag.attrs, "href");
          if (href !== undefined && !tag.selfClosing) {
            const close = findClosingHtmlTag(text, tag.end, tag);
            if (close) {
              flush();
              parseInlineRange(text.slice(tag.end, close.start), { ...style, link: href }, out);
              i = close.end;
              continue;
            }
          }
        }
        const format = FORMAT_TAG_STYLE[tag.name];
        if (format && !tag.selfClosing) {
          const close = findClosingHtmlTag(text, tag.end, tag);
          if (close) {
            flush();
            const inner = text.slice(tag.end, close.start);
            if (format.code) {
              pushSegment(out, inner, { ...style, ...format });
            } else {
              parseInlineRange(inner, { ...style, ...format }, out);
            }
            i = close.end;
            continue;
          }
        }
        // Unknown or unmatched inline HTML stays literal text.
        buf += text.slice(i, tag.end);
        i = tag.end;
        continue;
      }
    }
    if (ch === "&") {
      const m = /^&(?:#[0-9]+|#x[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]+);/.exec(text.slice(i));
      if (m) {
        const decoded = decodeEntity(m[0]);
        if (decoded !== null) {
          buf += decoded;
          i += m[0].length;
          continue;
        }
      }
    }
    if (text.startsWith("***", i) || text.startsWith("___", i)) {
      const marker = text.slice(i, i + 3);
      const next = text[i + 3] || "";
      if (next !== "" && next !== " " && next !== "\t") {
        const close = findDelimiterClose(text, i + 3, marker, true);
        if (close) {
          flush();
          parseInlineRange(text.slice(i + 3, close.index), { ...style, bold: true, italic: true }, out);
          i = close.index + close.length;
          continue;
        }
      }
    }
    if (text.startsWith("**", i) || text.startsWith("__", i)) {
      const marker = text.slice(i, i + 2);
      const next = text[i + 2] || "";
      const canOpen = next !== "" && next !== " " && next !== "\t" && intrawordOk(text, i, marker, true);
      if (canOpen) {
        const close = findDelimiterClose(text, i + 2, marker, marker !== "__");
        if (close) {
          flush();
          parseInlineRange(text.slice(i + 2, close.index), { ...style, bold: true }, out);
          i = close.index + close.length;
          continue;
        }
      }
    }
    if (text.startsWith("~~", i)) {
      const next = text[i + 2] || "";
      if (next !== "" && next !== " " && next !== "\t") {
        const close = findDelimiterClose(text, i + 2, "~~", true);
        if (close) {
          flush();
          parseInlineRange(text.slice(i + 2, close.index), { ...style, strike: true }, out);
          i = close.index + close.length;
          continue;
        }
      }
    }
    if (text.startsWith("==", i)) {
      const next = text[i + 2] || "";
      if (next !== "" && next !== " " && next !== "\t") {
        const close = findDelimiterClose(text, i + 2, "==", true);
        if (close) {
          flush();
          parseInlineRange(text.slice(i + 2, close.index), { ...style, mark: true }, out);
          i = close.index + close.length;
          continue;
        }
      }
    }
    if (text.startsWith("++", i)) {
      const next = text[i + 2] || "";
      if (next !== "" && next !== " " && next !== "\t") {
        const close = findDelimiterClose(text, i + 2, "++", true);
        if (close) {
          flush();
          parseInlineRange(text.slice(i + 2, close.index), { ...style, underline: true }, out);
          i = close.index + close.length;
          continue;
        }
      }
    }
    if (ch === "*" || ch === "_") {
      const next = text[i + 1] || "";
      if (next !== "" && next !== " " && next !== "\t" && next !== ch && intrawordOk(text, i, ch, true)) {
        const close = findDelimiterClose(text, i + 1, ch, ch !== "_");
        if (close && close.index > i + 1 && text[close.index - 1] !== " ") {
          if (ch !== "_" || intrawordOk(text, close.index, ch, false)) {
            flush();
            parseInlineRange(text.slice(i + 1, close.index), { ...style, italic: true }, out);
            i = close.index + close.length;
            continue;
          }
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
