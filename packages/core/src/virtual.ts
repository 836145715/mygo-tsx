// Pure virtualization layout helpers shared by windowed list/grid components.
// They compute prefix offsets, visible ranges plus overscan spacers and
// scroll-to-index offsets from values (offsets/viewport) supplied by the
// caller (typically a ScrollView's native metrics signals). No frames or
// bridge calls happen here.

export interface VirtualOffsets {
  count: number;
  /** Prefix offsets: offsets[i] is the start of item i, offsets[count] == total. */
  offsets: number[];
  total: number;
}

export type VirtualSizeAt = number | ((index: number) => number);

function finiteNonNegative(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function clampNumber(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

/** Build prefix offsets for count items with a fixed or per-index size. */
export function buildVirtualOffsets(count: number, size: VirtualSizeAt = 32): VirtualOffsets {
  const n = Math.max(0, Math.floor(finiteNonNegative(count)));
  const fn = typeof size === "function" ? size : () => size;
  const offsets = new Array<number>(n + 1);
  offsets[0] = 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const h = finiteNonNegative(fn(i), 1) || 1;
    total += h;
    offsets[i + 1] = total;
  }
  return { count: n, offsets, total };
}

function resolveOffsets(options: {
  count: number;
  offsets?: ArrayLike<number>;
  itemSize?: VirtualSizeAt;
}): VirtualOffsets {
  if (options.offsets && options.offsets.length >= 1) {
    const n = Math.max(0, Math.min(Math.floor(finiteNonNegative(options.count, options.offsets.length - 1)), options.offsets.length - 1));
    const offsets = new Array<number>(n + 1);
    offsets[0] = 0;
    for (let i = 1; i <= n; i++) {
      offsets[i] = Math.max(offsets[i - 1], finiteNonNegative(options.offsets[i]));
    }
    return { count: n, offsets, total: offsets[n] };
  }
  return buildVirtualOffsets(options.count, options.itemSize === undefined ? 32 : options.itemSize);
}

export interface VirtualRangeOptions {
  /** Current vertical scroll offset in DIPs. */
  offset: number;
  /** Visible viewport height in DIPs. */
  viewport: number;
  /** Number of items. */
  count: number;
  /** Fixed item size in DIPs or per-index resolver. */
  itemSize?: VirtualSizeAt;
  /** Optional prefix offsets from buildVirtualOffsets (overrides itemSize). */
  offsets?: ArrayLike<number>;
  /** Extra items mounted above/below the viewport (default 0). */
  overscan?: number;
}

export interface VirtualRange {
  /** First mounted item (includes overscan). */
  start: number;
  /** End mounted item, exclusive (includes overscan). */
  end: number;
  /** First item intersecting the viewport without overscan. */
  visibleStart: number;
  /** End visible item, exclusive, without overscan. */
  visibleEnd: number;
  /** Spacer height before start in DIPs. */
  top: number;
  /** Spacer height after end in DIPs. */
  bottom: number;
  /** Total content height in DIPs. */
  total: number;
  /** Clamped scroll offset used for the calculation. */
  offset: number;
  /** Maximum vertical scroll offset. */
  maxOffset: number;
}

/** Compute the mounted row window for a vertical list. */
export function virtualRange(options: VirtualRangeOptions): VirtualRange {
  const lay = resolveOffsets(options);
  const viewport = Math.max(0, finiteNonNegative(options.viewport));
  const maxOffset = Math.max(0, lay.total - viewport);
  const offset = clampNumber(Number(options.offset) || 0, 0, maxOffset);
  const overscan = Math.max(0, Math.floor(finiteNonNegative(options.overscan)));
  if (lay.count === 0 || viewport <= 0) {
    return {
      start: 0,
      end: 0,
      visibleStart: 0,
      visibleEnd: 0,
      top: 0,
      bottom: lay.total,
      total: lay.total,
      offset,
      maxOffset,
    };
  }
  let visibleStart = 0;
  while (visibleStart < lay.count && lay.offsets[visibleStart + 1] <= offset) visibleStart++;
  let visibleEnd = visibleStart;
  const bottomEdge = offset + viewport;
  while (visibleEnd < lay.count && lay.offsets[visibleEnd] < bottomEdge) visibleEnd++;
  const start = clampNumber(visibleStart - overscan, 0, lay.count);
  const end = clampNumber(visibleEnd + overscan, start, lay.count);
  return {
    start,
    end,
    visibleStart,
    visibleEnd,
    top: lay.offsets[start],
    bottom: Math.max(0, lay.total - lay.offsets[end]),
    total: lay.total,
    offset,
    maxOffset,
  };
}

export interface VirtualGridRangeOptions {
  offset: number;
  viewport: number;
  itemCount: number;
  columns: number;
  rowHeight: number;
  overscan?: number;
}

export interface VirtualGridRange {
  /** First mounted row (includes overscan). */
  startRow: number;
  /** End mounted row, exclusive (includes overscan). */
  endRow: number;
  startIndex: number;
  endIndex: number;
  top: number;
  bottom: number;
  totalRows: number;
  totalHeight: number;
  rowHeight: number;
  columns: number;
  offset: number;
  maxOffset: number;
}

/** Compute mounted row/cell windows for a fixed-geometry grid. */
export function virtualGridRange(options: VirtualGridRangeOptions): VirtualGridRange {
  const columns = Math.max(1, Math.floor(finiteNonNegative(options.columns, 1)) || 1);
  const rowHeight = Math.max(1, finiteNonNegative(options.rowHeight, 1) || 1);
  const count = Math.max(0, Math.floor(finiteNonNegative(options.itemCount)));
  const totalRows = Math.ceil(count / columns);
  const totalHeight = totalRows * rowHeight;
  const viewport = Math.max(0, finiteNonNegative(options.viewport));
  const maxOffset = Math.max(0, totalHeight - viewport);
  const offset = clampNumber(Number(options.offset) || 0, 0, maxOffset);
  const overscan = Math.max(0, Math.floor(finiteNonNegative(options.overscan)));
  if (totalRows === 0 || viewport <= 0) {
    return {
      startRow: 0,
      endRow: 0,
      startIndex: 0,
      endIndex: 0,
      top: 0,
      bottom: totalHeight,
      totalRows,
      totalHeight,
      rowHeight,
      columns,
      offset,
      maxOffset,
    };
  }
  let startRow = Math.floor(offset / rowHeight);
  const endRowVisible = Math.min(totalRows, Math.floor((offset + viewport - 1) / rowHeight) + 1);
  startRow = clampNumber(startRow - overscan, 0, totalRows);
  const endRow = clampNumber(endRowVisible + overscan, startRow, totalRows);
  return {
    startRow,
    endRow,
    startIndex: Math.min(count, startRow * columns),
    endIndex: Math.min(count, endRow * columns),
    top: startRow * rowHeight,
    bottom: Math.max(0, (totalRows - endRow) * rowHeight),
    totalRows,
    totalHeight,
    rowHeight,
    columns,
    offset,
    maxOffset,
  };
}

export interface VirtualScrollToIndexOptions {
  count: number;
  viewport: number;
  /** Current scroll offset (used by align "nearest"). */
  currentOffset?: number;
  itemSize?: VirtualSizeAt;
  offsets?: ArrayLike<number>;
  /** Default "start". */
  align?: "start" | "center" | "end" | "nearest";
}

/** Offset in DIPs that reveals item index with alignment/clamping. */
export function virtualScrollToIndex(index: number, options: VirtualScrollToIndexOptions): number {
  const lay = resolveOffsets(options);
  if (lay.count === 0) return 0;
  const i = clampNumber(Math.floor(finiteNonNegative(index)), 0, lay.count - 1);
  const start = lay.offsets[i];
  const end = lay.offsets[i + 1];
  const viewport = Math.max(0, finiteNonNegative(options.viewport));
  const maxOffset = Math.max(0, lay.total - viewport);
  const current = clampNumber(Number(options.currentOffset) || 0, 0, maxOffset);
  const align = options.align || "start";
  let target: number;
  switch (align) {
    case "center":
      target = start - (viewport - (end - start)) / 2;
      break;
    case "end":
      target = end - viewport;
      break;
    case "nearest":
      if (start < current) target = start;
      else if (end > current + viewport) target = end - viewport;
      else target = current;
      break;
    default:
      target = start;
      break;
  }
  return clampNumber(target, 0, maxOffset);
}
