// HMR source map registration helper (Phase 5 M3).
//
// Each module registration may carry esbuild's Source Map v3 JSON and the
// generated-script line offset where its transformed factory begins. The
// kernel forwards this through the bridge so the Go runtime can map JS stack
// frames back to original TSX locations (DevMode only; dropped in Release).
import { hmrRegisterSourceMap } from "__mygo_bridge";

export interface HmrSourceInfo {
  sourceName?: string;
  lineOffset?: number;
  sourceMap?: string;
}

export function reportHmrSourceMap(
  moduleId: string,
  sourceName: string,
  lineOffset: number,
  sourceMap: string
): void {
  if (!sourceMap) return;
  try {
    hmrRegisterSourceMap(
      String(moduleId),
      String(sourceName || moduleId),
      Number(lineOffset) || 0,
      String(sourceMap)
    );
  } catch (_) {
    // Source mapping is diagnostic-only: a bridge failure must never break
    // module registration or the hot update itself.
  }
}
