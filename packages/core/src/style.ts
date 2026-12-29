// Style spec resolution, stable dedup keys, interning and style-animation
// merging for the JS side of the __mygo_bridge protocol.
import { reportError } from "./errors";
import { queueOp } from "./bridge-ops";
import { withCapture, type SignalImpl } from "./reactive";

const styleCache = new Map<string, number>();
let nextStyleId = 1;

export function stableStringify(v: any): string {
  if (v === null || typeof v !== "object") {
    if (typeof v === "number" && !isFinite(v)) return "null";
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) {
    return "[" + v.map((x) => stableStringify(x)).join(",") + "]";
  }
  const keys = Object.keys(v).filter((k) => v[k] !== undefined).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(v[k])).join(",") + "}";
}

export function hasStyleFieldGetters(spec: any): boolean {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) return false;
  for (const k of Object.keys(spec)) {
    if (typeof spec[k] === "function") return true;
  }
  return false;
}

// StyleSpec fields may be getters (for example style={{ h: () => collapsed()
// ? 20 : 120 }}). Evaluate them inside the owning style effect so every
// signal read is tracked; undefined fields are omitted from the spec.
export function resolveStyleSpec(spec: any): any {
  if (!hasStyleFieldGetters(spec)) return spec;
  const out: Record<string, any> = {};
  for (const k of Object.keys(spec)) {
    const raw = spec[k];
    if (typeof raw === "function") {
      let v: any;
      try {
        v = raw();
      } catch (err) {
        reportError(err);
        continue;
      }
      if (v !== undefined) out[k] = v;
    } else if (raw !== undefined) {
      out[k] = raw;
    }
  }
  return out;
}

export function internStyle(spec: any): number {
  if (!spec || typeof spec !== "object") return 0;
  const key = stableStringify(spec);
  const existing = styleCache.get(key);
  if (existing !== undefined) return existing;
  const id = nextStyleId++;
  styleCache.set(key, id);
  queueOp({ op: "registerStyles", styles: { [String(id)]: spec } });
  return id;
}

export function mergeAnimStyle(sp: any, animSpec: Record<string, any> | null): any {
  if (animSpec === null) return sp;
  if (sp && typeof sp === "object" && !Array.isArray(sp)) {
    return { ...sp, ...animSpec };
  }
  return { ...animSpec };
}

export function resolveStyleGetter(getter: () => any, animSpec: Record<string, any> | null): any {
  return mergeAnimStyle(resolveStyleSpec(getter()), animSpec);
}

export function captureStyle(
  getter: () => any,
  animSpec: Record<string, any> | null
): { value: any; deps: Set<SignalImpl<any>> | null } {
  return withCapture(() => resolveStyleGetter(getter, animSpec));
}
