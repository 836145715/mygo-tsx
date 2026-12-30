// Internal JSON line tokenizer for UIArcJsonViewer (not re-exported).

export interface JsonSegment {
  text: string;
  kind: "key" | "string" | "number" | "literal" | "punct" | "plain";
}

export function tokenizeJsonLine(line: string): JsonSegment[] {
  const segments: JsonSegment[] = [];
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) segments.push({ text: line.slice(last, m.index), kind: "plain" });
    if (m[1] !== undefined) {
      if (m[2] !== undefined) {
        segments.push({ text: m[1], kind: "key" });
        segments.push({ text: m[2], kind: "punct" });
      } else {
        segments.push({ text: m[1], kind: "string" });
      }
    } else if (m[3] !== undefined) {
      segments.push({ text: m[3], kind: "number" });
    } else if (m[4] !== undefined) {
      segments.push({ text: m[4], kind: "literal" });
    } else if (m[5] !== undefined) {
      segments.push({ text: m[5], kind: "punct" });
    }
    last = re.lastIndex;
  }
  if (last < line.length) segments.push({ text: line.slice(last), kind: "plain" });
  return segments;
}
