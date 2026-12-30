// Line diff engine and legacy unified-diff parser for UIArcDiffViewer.

export type DiffOpType = "equal" | "insert" | "delete";

export interface DiffOp {
  type: DiffOpType;
  oldNo: number | null;
  newNo: number | null;
  text: string;
}

export interface SplitDiffRow {
  left: DiffOp | null;
  right: DiffOp | null;
}

function splitLines(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n");
  if (normalized === "") return [];
  const lines = normalized.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** Myers O((N+M)D) line diff with 1-based line numbers. */
export function diffLines(oldText: string, newText: string): DiffOp[] {
  const a = splitLines(oldText);
  const b = splitLines(newText);
  const n = a.length;
  const m = b.length;
  const ops: DiffOp[] = [];
  if (n === 0) {
    for (let j = 0; j < m; j++) {
      ops.push({ type: "insert", oldNo: null, newNo: j + 1, text: b[j] });
    }
    return ops;
  }
  if (m === 0) {
    for (let i = 0; i < n; i++) {
      ops.push({ type: "delete", oldNo: i + 1, newNo: null, text: a[i] });
    }
    return ops;
  }
  const max = n + m;
  const offset = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  let foundD = -1;
  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      const idx = k + offset;
      let x: number;
      if (k === -d || (k !== d && v[idx - 1] < v[idx + 1])) {
        x = v[idx + 1];
      } else {
        x = v[idx - 1] + 1;
      }
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[idx] = x;
      if (x >= n && y >= m) {
        foundD = d;
        break;
      }
    }
    if (foundD >= 0) break;
  }
  if (foundD < 0) foundD = max;

  let x = n;
  let y = m;
  const back: DiffOp[] = [];
  for (let d = foundD; d >= 0; d--) {
    const vp = trace[d];
    const k = x - y;
    const idx = k + offset;
    let prevK: number;
    if (k === -d || (k !== d && vp[idx - 1] < vp[idx + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = vp[prevK + offset];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      back.push({ type: "equal", oldNo: x, newNo: y, text: a[x - 1] });
      x--;
      y--;
    }
    if (d > 0) {
      if (x === prevX) {
        back.push({ type: "insert", oldNo: null, newNo: y, text: b[y - 1] });
        y--;
      } else {
        back.push({ type: "delete", oldNo: x, newNo: null, text: a[x - 1] });
        x--;
      }
    }
  }
  back.reverse();
  return back;
}

export function diffStats(ops: DiffOp[]): { added: number; deleted: number } {
  let added = 0;
  let deleted = 0;
  for (const op of ops) {
    if (op.type === "insert") added++;
    else if (op.type === "delete") deleted++;
  }
  return { added, deleted };
}

/** Pair deleted/inserted runs side-by-side for Split layout. */
export function buildSplitRows(ops: DiffOp[]): SplitDiffRow[] {
  const rows: SplitDiffRow[] = [];
  let i = 0;
  while (i < ops.length) {
    const op = ops[i];
    if (op.type === "equal") {
      rows.push({ left: op, right: op });
      i++;
      continue;
    }
    const dels: DiffOp[] = [];
    const ins: DiffOp[] = [];
    while (i < ops.length && ops[i].type !== "equal") {
      if (ops[i].type === "delete") dels.push(ops[i]);
      else ins.push(ops[i]);
      i++;
    }
    const count = Math.max(dels.length, ins.length);
    for (let j = 0; j < count; j++) {
      rows.push({ left: dels[j] || null, right: ins[j] || null });
    }
  }
  return rows;
}

export interface ParsedUnifiedDiff {
  oldText: string;
  newText: string;
  ops: DiffOp[];
  added: number;
  deleted: number;
}

/** Parse a unified diff string into ops plus reconstructed old/new text. */
export function parseUnifiedDiff(diff: string): ParsedUnifiedDiff {
  const lines = diff.replace(/\r\n/g, "\n").split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  const oldLines: string[] = [];
  const newLines: string[] = [];
  const ops: DiffOp[] = [];
  let oldNo = 1;
  let newNo = 1;
  let added = 0;
  let deleted = 0;
  let sawHunk = false;
  for (const line of lines) {
    if (line.startsWith("@@")) {
      const m = /@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/.exec(line);
      if (m) {
        oldNo = Number(m[1]);
        newNo = Number(m[2]);
      }
      sawHunk = true;
      continue;
    }
    if (
      line.startsWith("diff ") ||
      line.startsWith("index ") ||
      line.startsWith("--- ") ||
      line.startsWith("+++ ") ||
      line.startsWith("\\ No newline")
    ) {
      continue;
    }
    if (!sawHunk && !line.startsWith("+") && !line.startsWith("-") && !line.startsWith(" ")) {
      continue;
    }
    if (line.startsWith("+")) {
      const text = line.slice(1);
      ops.push({ type: "insert", oldNo: null, newNo: newNo++, text });
      newLines.push(text);
      added++;
    } else if (line.startsWith("-")) {
      const text = line.slice(1);
      ops.push({ type: "delete", oldNo: oldNo++, newNo: null, text });
      oldLines.push(text);
      deleted++;
    } else if (line.startsWith(" ")) {
      const text = line.slice(1);
      ops.push({ type: "equal", oldNo: oldNo++, newNo: newNo++, text });
      oldLines.push(text);
      newLines.push(text);
    } else if (line === "") {
      ops.push({ type: "equal", oldNo: oldNo++, newNo: newNo++, text: "" });
      oldLines.push("");
      newLines.push("");
    }
  }
  const joinLines = (items: string[]) => (items.length ? items.join("\n") + "\n" : "");
  return {
    oldText: joinLines(oldLines),
    newText: joinLines(newLines),
    ops,
    added,
    deleted,
  };
}
