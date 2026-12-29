// Top-level module state cells for HMR (Phase 5 M2).
//
// The HMR compiler wraps top-level `signal(...)` calls with
// `__mygo_hmr_state(siteId, () => signal(...))`. Cells are keyed by
// (moduleId, siteId) and carry the module's initHash plus a dependency
// signature (current dependency hashes). Re-evaluating a module factory keeps
// the previous value only when both the module's own non-component code
// (initHash) and its dependency hashes are unchanged; otherwise the cell is
// recreated (reset). Kernel transactions snapshot/restore cells so failed
// updates do not disturb the old state.

interface StateCell {
  value: any;
  initHash: string;
  depsSig: string;
}

interface StateContext {
  moduleId: string;
  initHash: string;
  depsSig: string;
  onAccess?: () => void;
}

let activeContext: StateContext | null = null;
const cells = new Map<string, StateCell>();

export function setHmrStateContext(ctx: StateContext | null): StateContext | null {
  const prev = activeContext;
  activeContext = ctx;
  return prev;
}

/** @internal Runtime helper injected by HMR compiler state-cell wrapping. */
export function __mygo_hmr_state<T>(siteId: number, init: () => T): T {
  const ctx = activeContext;
  if (!ctx) return init();
  if (ctx.onAccess) ctx.onAccess();
  const key = ctx.moduleId + "#" + String(siteId);
  const prev = cells.get(key);
  if (
    prev &&
    prev.initHash === ctx.initHash &&
    prev.depsSig === ctx.depsSig
  ) {
    return prev.value as T;
  }
  const value = init();
  cells.set(key, { value, initHash: ctx.initHash, depsSig: ctx.depsSig });
  return value;
}

export function snapshotHmrStateCells(): Map<string, StateCell> {
  return new Map(cells);
}

export function restoreHmrStateCells(snap: Map<string, StateCell>): void {
  cells.clear();
  for (const [key, cell] of snap) cells.set(key, cell);
}

export function deleteHmrModuleStateCells(moduleId: string): void {
  const prefix = moduleId + "#";
  for (const key of Array.from(cells.keys())) {
    if (key.indexOf(prefix) === 0) cells.delete(key);
  }
}

export function pruneHmrModuleStateCells(moduleId: string, initHash: string, depsSig: string): void {
  const prefix = moduleId + "#";
  for (const [key, cell] of Array.from(cells.entries())) {
    if (key.indexOf(prefix) !== 0) continue;
    if (cell.initHash !== initHash || cell.depsSig !== depsSig) {
      cells.delete(key);
    }
  }
}

export function hmrStateCellCount(): number {
  return cells.size;
}
