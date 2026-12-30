// Internal markdown parser for UIArcMarkdownView (not re-exported).

export type MarkdownBlock =
  | { key: string; kind: "heading"; level: number; text: string }
  | { key: string; kind: "paragraph"; text: string }
  | { key: string; kind: "list"; ordered: boolean; items: string[] }
  | { key: string; kind: "code"; lang: string; text: string }
  | { key: string; kind: "quote"; text: string }
  | { key: string; kind: "hr" };

export interface InlineSegment {
  text: string;
  bold: boolean;
  code: boolean;
}

export function parseMarkdownBlocks(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  let idx = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i++;
      continue;
    }
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        body.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ key: "b" + idx++, kind: "code", lang, text: body.join("\n") });
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({ key: "b" + idx++, kind: "heading", level: heading[1].length, text: heading[2] });
      i++;
      continue;
    }
    if (/^\s*(---|\*\*\*|___)\s*$/.test(line)) {
      blocks.push({ key: "b" + idx++, kind: "hr" });
      i++;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length) {
        const m = ordered ? /^\s*\d+\.\s+(.*)$/.exec(lines[i]) : /^\s*[-*]\s+(.*)$/.exec(lines[i]);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      blocks.push({ key: "b" + idx++, kind: "list", ordered, items });
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push({ key: "b" + idx++, kind: "quote", text: quote.join(" ") });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].startsWith("```") &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i])
    ) {
      para.push(lines[i]);
      i++;
    }
    blocks.push({ key: "b" + idx++, kind: "paragraph", text: para.join(" ") });
  }
  return blocks;
}

export function parseMarkdownInline(text: string): InlineSegment[] {
  const out: InlineSegment[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), bold: false, code: false });
    const tok = m[1];
    if (tok.startsWith("**")) out.push({ text: tok.slice(2, -2), bold: true, code: false });
    else out.push({ text: tok.slice(1, -1), bold: false, code: true });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false, code: false });
  return out.length ? out : [{ text, bold: false, code: false }];
}
