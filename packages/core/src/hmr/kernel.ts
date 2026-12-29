// Phase 5 HMR module registry kernel (schema 1, M1 + M2).
//
// Bundled into @mygo-tsx/core and instantiated by the stable ESM bootstrap
// produced by `mygo-tsx build --hmr` / compiler HMR builds. Classic-script hot
// payloads (compiled by the Go runtime and executed with
// Script.RunClassicScript) call the registry methods on globalThis.__mygo_hmr;
// no eval/new Function is used.
//
// M2 adds dependency-graph invalidation propagation, per-module hot API
// (accept/dispose/data), top-level state cells (initHash+dependency signature
// gated), Instance store transaction integration and component-tree reuse in
// host/reconcile.ts.
import { reportError } from "../errors";
import { __mountComponent } from "../entry";
import {
  rerenderHmrChangedInstances,
  disposeHmrModuleComponents,
  hmrFailedInstances,
} from "../host/reconcile";
import {
  createHmrProxy,
  functionText,
  hmrInstanceCount,
  hmrFailedInstanceCount,
  hmrInstanceSnapshot,
  type HmrProxy,
} from "./registry";
import {
  setHmrStateContext,
  snapshotHmrStateCells,
  restoreHmrStateCells,
  deleteHmrModuleStateCells,
  pruneHmrModuleStateCells,
  hmrStateCellCount,
} from "./state";
import {
  beginStoreTransaction,
  abortStoreTransaction,
  commitStoreTransaction,
  storeRegistrySnapshot,
} from "../store";
import { reportHmrSourceMap, type HmrSourceInfo } from "./sourcemap";
import {
  validateHmrStyleSpec,
  applyHmrStyleSites,
  hmrStyleSiteStats,
} from "../style-sites";
import { flushOps } from "../bridge-ops";

interface ModuleMeta {
  components?: Record<string, string>;
  deps?: string[];
  exports?: string[];
}

interface ModuleRecord {
  id: string;
  hash: string;
  initHash: string;
  meta: ModuleMeta;
  factory: any;
  evaluated: boolean;
  evaluating: boolean;
  evalCount: number;
  rawExports: any;
  values: Record<string, any>;
  proxies: Map<string, HmrProxy>;
  facade: Record<string, any>;
  hotApi: any;
  // Current-generation hot handlers.
  selfAccept: boolean;
  selfAcceptCb: ((ctx: any) => void) | null;
  acceptSpecs: string[];
  acceptCb: ((ctx: any) => void) | null;
  disposeCbs: Array<(data: any) => void>;
  // Cross-generation hot.data object/value.
  data: any;
  // Top-level state-cell lifecycle: dependency signature at evaluation,
  // whether the module touched state cells, and the invalidation epoch mixed
  // into component signatures so state resets rerender dependent components.
  depsSigAtEval: string;
  usesCells: boolean;
  stateEpoch: number;
}

interface Transaction {
  generation: number;
  entry: string;
  allIds: Set<string>;
  snapshots: Map<string, any>;
  added: ModuleRecord[];
  stateCellsSnapshot: Map<string, any>;
  styleDefs: Map<string, any>;
}

interface Snapshot {
  hash: string;
  initHash: string;
  meta: ModuleMeta;
  factory: any;
  evaluated: boolean;
  rawExports: any;
  values: Record<string, any>;
  proxies: Map<string, HmrProxy>;
  proxySnap: Map<string, any>;
  facadeKeys: string[];
  evalCount: number;
  selfAccept: boolean;
  selfAcceptCb: ((ctx: any) => void) | null;
  acceptSpecs: string[];
  acceptCb: ((ctx: any) => void) | null;
  disposeCbs: Array<(data: any) => void>;
  data: any;
  depsSigAtEval: string;
  usesCells: boolean;
  stateEpoch: number;
}

interface KernelStats {
  generation: number;
  updates: number;
  rollbacks: number;
  disposeErrors: number;
  acceptErrors: number;
  lastChangedInstances: number;
  lastReevaluated: number;
  lastAccepted: number;
  lastAppliedStyles: number;
}

interface AcceptNotification {
  moduleId: string;
  depId: string | null;
  self: boolean;
}

/**
 * Create an HMR module registry kernel bound to the core namespace passed by
 * the bootstrap (`__createHMRKernel(__core)`).
 */
export function createHMRKernel(core: any): any {
  const kernelToken = {};
  const modules = new Map<string, ModuleRecord>();
  const externals: Record<string, any> = Object.create(null);
  let txn: Transaction | null = null;
  const stats: KernelStats = {
    generation: 0,
    updates: 0,
    rollbacks: 0,
    disposeErrors: 0,
    acceptErrors: 0,
    lastChangedInstances: 0,
    lastReevaluated: 0,
    lastAccepted: 0,
    lastAppliedStyles: 0,
  };
  let lastResult: any = null;
  const history: any[] = [];
  const historyLimit = 50;
  const recordHistory = (entry: any) => {
    history.push(entry);
    while (history.length > historyLimit) history.shift();
  };

  function summarizePropValue(v: any): string {
    if (v === null) return "null";
    if (v === undefined) return "undefined";
    const t = typeof v;
    if (t === "function") return "function";
    if (t === "string") return v.length > 40 ? "string(" + v.length + ")" : "string";
    if (t === "number" || t === "boolean" || t === "bigint") return t;
    if (t === "object") {
      if (typeof v.get === "function" && typeof v.set === "function") return "signal";
      if (Array.isArray(v)) return "array(" + v.length + ")";
      return "object";
    }
    return t;
  }

  function summarizeProps(props: any): any {
    const out: Record<string, any> = { keys: [], types: {} };
    if (!props || typeof props !== "object") return out;
    const keys = Object.keys(props).sort();
    out.keys = keys;
    for (const k of keys) out.types[k] = summarizePropValue(props[k]);
    return out;
  }

  const jsxRuntime = {
    jsx: core.jsx,
    jsxs: core.jsxs,
    jsxDEV: core.jsxDEV,
    Fragment: core.Fragment,
  };

  function normalizeRelative(fromId: string, spec: string): string {
    const parts = fromId.split("/");
    parts.pop();
    for (const part of spec.split("/")) {
      if (part === "" || part === ".") continue;
      if (part === "..") {
        if (parts.length > 0) parts.pop();
      } else {
        parts.push(part);
      }
    }
    return parts.join("/");
  }

  function resolveModuleId(base: string): string | null {
    const candidates = [
      base,
      base + ".tsx",
      base + ".ts",
      base + ".js",
      base + ".jsx",
      base + "/index.tsx",
      base + "/index.ts",
      base + "/index.js",
    ];
    for (const candidate of candidates) {
      if (modules.has(candidate)) return candidate;
    }
    return null;
  }

  function resolveHotSpec(fromId: string, spec: string): string | null {
    if (!spec) return null;
    if (spec.charAt(0) === ".") {
      const base = normalizeRelative(fromId, spec);
      return resolveModuleId(base) || base;
    }
    return spec;
  }

  function depSignature(rec: ModuleRecord, seen?: Set<string>): string {
    const deps = rec.meta && Array.isArray(rec.meta.deps) ? rec.meta.deps : [];
    if (deps.length === 0) return "";
    const visited = seen || new Set<string>();
    visited.add(rec.id);
    const parts: string[] = [];
    const sorted = deps.slice().sort();
    for (const depId of sorted) {
      const dep = modules.get(depId);
      if (!dep) {
        parts.push(depId + "=missing");
        continue;
      }
      let inner = "";
      if (!visited.has(depId)) {
        visited.add(depId);
        inner = depSignature(dep, visited);
      }
      parts.push(depId + "=" + dep.hash + (inner ? "{" + inner + "}" : ""));
    }
    return parts.join(",");
  }

  // stateSignature includes this module's own state-cell reset epoch plus the
  // epochs of transitive dependencies. Component signatures include it so a
  // reset state cell (including one in an imported module) rerenders mounted
  // components that may still bind the previous cell.
  function stateSignature(rec: ModuleRecord, seen?: Set<string>): string {
    const visited = seen || new Set<string>();
    if (visited.has(rec.id)) return "";
    visited.add(rec.id);
    const parts: string[] = [];
    if (rec.stateEpoch > 0) parts.push(rec.id + ":" + rec.stateEpoch);
    const deps = rec.meta && Array.isArray(rec.meta.deps) ? rec.meta.deps : [];
    for (const depId of deps.slice().sort()) {
      const dep = modules.get(depId);
      if (!dep) continue;
      const sub = stateSignature(dep, visited);
      if (sub) parts.push(sub);
    }
    return parts.join(",");
  }

  function componentSignature(rec: ModuleRecord, key: string, target: any): string {
    const components =
      rec.meta && rec.meta.components && typeof rec.meta.components === "object"
        ? rec.meta.components
        : {};
    const componentHash = components[key] || functionText(target);
    const stateTag = stateSignature(rec);
    return (
      rec.initHash +
      "|" +
      componentHash +
      (stateTag ? "|" + stateTag : "")
    );
  }

  function refreshRecordSignatures(rec: ModuleRecord): void {
    for (const [key, proxy] of rec.proxies.entries()) {
      proxy.__mygoHmrSignature = componentSignature(rec, key, proxy.__mygoHmrTarget);
    }
  }

  function evaluateRecord(rec: ModuleRecord): void {
    if (rec.evaluated) return;
    if (rec.evaluating) {
      throw new Error("HMR: circular module dependency involving '" + rec.id + "'");
    }
    rec.evaluating = true;
    rec.evalCount = (rec.evalCount || 0) + 1;
    const moduleObj: any = { exports: {} };
    const depsSig = depSignature(rec);
    let usedCells = false;
    const prevCtx = setHmrStateContext({
      moduleId: rec.id,
      initHash: rec.initHash,
      depsSig,
      onAccess: () => {
        usedCells = true;
      },
    });
    try {
      rec.factory.call(undefined, moduleObj, moduleObj.exports, makeRequire(rec.id));
    } finally {
      setHmrStateContext(prevCtx);
      rec.evaluating = false;
    }
    const snap = txn && txn.snapshots.has(rec.id) ? (txn.snapshots.get(rec.id) as Snapshot) : null;
    if (snap) {
      const stateInvalidated =
        snap.initHash !== rec.initHash || snap.depsSigAtEval !== depsSig;
      if (stateInvalidated && (usedCells || snap.usesCells)) {
        // Preserve epoch increments relative to previous generation.
        rec.stateEpoch = snap.stateEpoch + 1;
      } else if (snap.depsSigAtEval === depsSig) {
        rec.stateEpoch = snap.stateEpoch;
      }
    } else {
      rec.stateEpoch = 0;
    }
    rec.depsSigAtEval = depsSig;
    rec.usesCells = usedCells;
    rec.evaluated = true;
    installExports(rec, moduleObj.exports);
  }

  function makeRequire(fromId: string): (spec: string) => any {
    return function requireModule(spec: string): any {
      if (spec === "@mygo-tsx/core") return core;
      if (spec === "@mygo-tsx/core/jsx-runtime") return jsxRuntime;
      if (spec === "@mygo-tsx/core/hmr") {
        const rec = modules.get(fromId);
        if (!rec) throw new Error("HMR: unknown module '" + fromId + "'");
        return { hot: getHotApi(rec) };
      }
      if (Object.prototype.hasOwnProperty.call(externals, spec)) return externals[spec];
      if (spec.charAt(0) === ".") {
        const base = normalizeRelative(fromId, spec);
        const id = resolveModuleId(base);
        if (!id) {
          throw new Error("HMR: unknown module '" + spec + "' imported from '" + fromId + "'");
        }
        const rec = modules.get(id)!;
        if (!rec.evaluated) evaluateRecord(rec);
        return rec.facade;
      }
      throw new Error("HMR: unknown external module '" + spec + "' imported from '" + fromId + "'");
    };
  }

  function getHotApi(rec: ModuleRecord): any {
    if (rec.hotApi) return rec.hotApi;
    const api: any = {
      accept: function (depsOrCb?: any, cb?: any): any {
        let deps: string[] = [];
        let callback: any = null;
        if (typeof depsOrCb === "function") {
          callback = depsOrCb;
        } else {
          if (typeof depsOrCb === "string") deps = [depsOrCb];
          else if (Array.isArray(depsOrCb)) deps = depsOrCb.map((d: any) => String(d));
          callback = typeof cb === "function" ? cb : null;
        }
        if (deps.length === 0) {
          rec.selfAccept = true;
          rec.selfAcceptCb = callback;
        } else {
          for (const spec of deps) {
            if (rec.acceptSpecs.indexOf(spec) < 0) rec.acceptSpecs.push(spec);
          }
          if (callback) rec.acceptCb = callback;
        }
        return api;
      },
      dispose: function (fn: any): any {
        if (typeof fn === "function") rec.disposeCbs.push(fn);
        return api;
      },
      decline: function (): any {
        rec.selfAccept = false;
        rec.selfAcceptCb = null;
        rec.acceptSpecs = [];
        rec.acceptCb = null;
        return api;
      },
    };
    Object.defineProperty(api, "data", {
      enumerable: true,
      configurable: true,
      get: function () {
        return rec.data;
      },
      set: function (value: any) {
        rec.data = value;
      },
    });
    rec.hotApi = api;
    return api;
  }

  function ensureFacade(rec: ModuleRecord): void {
    if (Object.prototype.hasOwnProperty.call(rec.facade, "__esModule")) return;
    Object.defineProperty(rec.facade, "__esModule", {
      enumerable: false,
      configurable: false,
      get: function () {
        return true;
      },
    });
  }

  function defineFacadeGetter(rec: ModuleRecord, key: string): void {
    if (Object.prototype.hasOwnProperty.call(rec.facade, key)) return;
    Object.defineProperty(rec.facade, key, {
      enumerable: true,
      configurable: true,
      get: function () {
        return rec.values[key];
      },
    });
  }

  function installExports(rec: ModuleRecord, rawExports: any): void {
    ensureFacade(rec);
    const components: Record<string, string> =
      rec.meta && rec.meta.components && typeof rec.meta.components === "object"
        ? rec.meta.components
        : {};
    const values: Record<string, any> = Object.create(null);
    const names =
      rawExports && (typeof rawExports === "object" || typeof rawExports === "function")
        ? Object.getOwnPropertyNames(rawExports)
        : [];
    const present = new Set<string>();
    for (const key of names) {
      if (key === "__esModule" || key === "__mygoHmrFacade") continue;
      let value: any;
      try {
        value = rawExports[key];
      } catch (_) {
        value = undefined;
      }
      present.add(key);
      const isComponent = Object.prototype.hasOwnProperty.call(components, key);
      if (typeof value === "function" && isComponent) {
        let proxy = rec.proxies.get(key);
        if (!proxy) {
          proxy = createHmrProxy(rec.id + "#" + key, kernelToken);
          rec.proxies.set(key, proxy);
        }
        proxy.__mygoHmrTarget = value;
        proxy.__mygoHmrSignature = componentSignature(rec, key, value);
        values[key] = proxy;
      } else {
        values[key] = value;
      }
      defineFacadeGetter(rec, key);
    }
    const oldKeys = Object.keys(rec.facade);
    for (const key of oldKeys) {
      if (key === "__esModule" || key === "__mygoHmrFacade") continue;
      if (!present.has(key)) {
        delete rec.facade[key];
      }
    }
    for (const key of Array.from(rec.proxies.keys())) {
      if (!present.has(key)) rec.proxies.delete(key);
    }
    rec.rawExports = rawExports;
    rec.values = values;
  }

  function snapshotRecord(rec: ModuleRecord): void {
    if (!txn || txn.snapshots.has(rec.id)) return;
    const proxySnap = new Map<string, any>();
    for (const [key, proxy] of rec.proxies) {
      proxySnap.set(key, {
        target: proxy.__mygoHmrTarget,
        signature: proxy.__mygoHmrSignature,
        renders: proxy.__mygoHmrRenders,
      });
    }
    const snap: Snapshot = {
      hash: rec.hash,
      initHash: rec.initHash,
      meta: rec.meta,
      factory: rec.factory,
      evaluated: rec.evaluated,
      rawExports: rec.rawExports,
      values: rec.values,
      proxies: new Map(rec.proxies),
      proxySnap,
      facadeKeys: Object.keys(rec.facade),
      evalCount: rec.evalCount,
      selfAccept: rec.selfAccept,
      selfAcceptCb: rec.selfAcceptCb,
      acceptSpecs: rec.acceptSpecs.slice(),
      acceptCb: rec.acceptCb,
      disposeCbs: rec.disposeCbs.slice(),
      data: rec.data,
      depsSigAtEval: rec.depsSigAtEval,
      usesCells: rec.usesCells,
      stateEpoch: rec.stateEpoch,
    };
    txn.snapshots.set(rec.id, snap);
  }

  function verifyUpdateBaseline(generation: number, info: any): void {
    if (!info || typeof info !== "object") {
      throw new Error(
        "HMR: update generation " + generation + " is missing baseline info (baseGeneration/prevHashes)"
      );
    }
    const base = info.baseGeneration;
    if (typeof base !== "number" || !Number.isInteger(base) || base < 0) {
      throw new Error(
        "HMR: update generation " + generation + " is missing baseGeneration baseline"
      );
    }
    if (base !== stats.generation) {
      throw new Error(
        "HMR: baseline generation mismatch: update expects base " +
          base +
          " but kernel is at generation " +
          stats.generation
      );
    }
    if (generation !== base + 1) {
      throw new Error(
        "HMR: generation jump/skip: update generation " +
          generation +
          " must be " +
          (base + 1) +
          " after base generation " +
          base
      );
    }
    const prev = info.prevHashes;
    if (!prev || typeof prev !== "object" || Array.isArray(prev)) {
      throw new Error(
        "HMR: update generation " + generation + " is missing prevHashes baseline"
      );
    }
    const prevKeys = Object.keys(prev).sort();
    const currentKeys = Array.from(modules.keys()).sort();
    if (prevKeys.length !== currentKeys.length) {
      throw new Error(
        "HMR: prevHashes baseline mismatch: update expects " +
          prevKeys.length +
          " modules but kernel has " +
          currentKeys.length
      );
    }
    for (const id of currentKeys) {
      if (!Object.prototype.hasOwnProperty.call(prev, id)) {
        throw new Error("HMR: prevHashes baseline mismatch: missing module '" + id + "'");
      }
      const rec = modules.get(id)!;
      const expected = String(prev[id]);
      if (expected !== rec.hash) {
        throw new Error(
          "HMR: prevHashes baseline mismatch for module '" +
            id +
            "': update expects hash " +
            expected +
            " but kernel has " +
            rec.hash
        );
      }
    }
  }

  function begin(generation: number, info: any): void {
    if (txn) throw new Error("HMR: overlapping update transaction");
    const gen = Number(generation) || 0;
    if (gen > 0 && gen <= stats.generation) {
      throw new Error(
        "HMR: update generation " + gen + " must exceed last generation " + stats.generation
      );
    }
    if (gen > 0) {
      verifyUpdateBaseline(gen, info);
    }
    const active = info && Array.isArray(info.active) ? info.active : null;
    beginStoreTransaction();
    txn = {
      generation: gen,
      entry: info && typeof info.entry === "string" ? info.entry : "",
      allIds: new Set<string>(active || []),
      snapshots: new Map<string, any>(),
      added: [],
      stateCellsSnapshot: snapshotHmrStateCells(),
      styleDefs: new Map<string, any>(),
    };
  }

  // styles stages extracted static style-site definitions for the current
  // transaction. Specs are preflight-validated through the adapter compiler
  // (for hot updates) so an invalid update throws inside the transaction and
  // rolls back without touching nodes. Definitions are applied only on commit.
  function styles(defs: any): void {
    if (!txn) throw new Error("HMR: styles() called outside an update transaction");
    if (!defs || typeof defs !== "object" || Array.isArray(defs)) {
      throw new Error("HMR: styles() expects a map of style sites");
    }
    for (const site of Object.keys(defs)) {
      const raw = defs[site];
      let spec = raw;
      if (
        raw &&
        typeof raw === "object" &&
        !Array.isArray(raw) &&
        Object.prototype.hasOwnProperty.call(raw, "spec")
      ) {
        spec = raw.spec;
      }
      if (spec !== null && spec !== undefined) {
        if (typeof spec !== "object" || Array.isArray(spec)) {
          throw new Error("HMR: style site '" + site + "' expects an object or null spec");
        }
        if (txn.generation > 0) validateHmrStyleSpec(spec);
      }
      txn.styleDefs.set(site, spec);
    }
  }

  function module(
    id: string,
    hash: string,
    initHash: string,
    meta: ModuleMeta | null | undefined,
    factory: any,
    sourceInfo?: HmrSourceInfo
  ): void {
    if (!txn) throw new Error("HMR: module() called outside an update transaction");
    const existing = modules.get(id);
    if (existing && existing.hash === hash) return;
    if (sourceInfo && sourceInfo.sourceMap) {
      reportHmrSourceMap(
        id,
        sourceInfo.sourceName || id,
        Number(sourceInfo.lineOffset) || 0,
        sourceInfo.sourceMap
      );
    }
    let rec: ModuleRecord;
    if (existing) {
      snapshotRecord(existing);
      existing.hash = hash;
      existing.initHash = initHash;
      existing.meta = meta || {};
      existing.factory = factory;
      existing.evaluated = false;
      // Reset current-generation handlers for the new evaluation; old
      // handlers remain in the snapshot for dispose on commit or restore.
      existing.selfAccept = false;
      existing.selfAcceptCb = null;
      existing.acceptSpecs = [];
      existing.acceptCb = null;
      existing.disposeCbs = [];
      rec = existing;
    } else {
      rec = {
        id,
        hash,
        initHash,
        meta: meta || {},
        factory,
        evaluated: false,
        evaluating: false,
        evalCount: 0,
        rawExports: undefined,
        values: Object.create(null),
        proxies: new Map<string, HmrProxy>(),
        facade: {},
        hotApi: null,
        selfAccept: false,
        selfAcceptCb: null,
        acceptSpecs: [],
        acceptCb: null,
        disposeCbs: [],
        data: {},
        depsSigAtEval: "",
        usesCells: false,
        stateEpoch: 0,
      };
      modules.set(id, rec);
      txn.added.push(rec);
    }
    evaluateRecord(rec);
  }

  function restoreSnapshot(id: string, snap: Snapshot): void {
    const rec = modules.get(id);
    if (!rec) return;
    rec.hash = snap.hash;
    rec.initHash = snap.initHash;
    rec.meta = snap.meta;
    rec.factory = snap.factory;
    rec.evaluated = snap.evaluated;
    rec.evaluating = false;
    rec.rawExports = snap.rawExports;
    rec.values = snap.values;
    rec.proxies = snap.proxies;
    rec.evalCount = snap.evalCount;
    rec.selfAccept = snap.selfAccept;
    rec.selfAcceptCb = snap.selfAcceptCb;
    rec.acceptSpecs = snap.acceptSpecs.slice();
    rec.acceptCb = snap.acceptCb;
    rec.disposeCbs = snap.disposeCbs.slice();
    rec.data = snap.data;
    rec.depsSigAtEval = snap.depsSigAtEval;
    rec.usesCells = snap.usesCells;
    rec.stateEpoch = snap.stateEpoch;
    const currentKeys = Object.keys(rec.facade);
    for (const key of currentKeys) {
      if (key === "__esModule" || key === "__mygoHmrFacade") continue;
      if (snap.facadeKeys.indexOf(key) < 0) delete rec.facade[key];
    }
    for (const key of snap.facadeKeys) {
      if (key === "__esModule" || key === "__mygoHmrFacade") continue;
      defineFacadeGetter(rec, key);
    }
    for (const [key, info] of snap.proxySnap.entries()) {
      const proxy = rec.proxies.get(key);
      if (proxy) {
        proxy.__mygoHmrTarget = info.target;
        proxy.__mygoHmrSignature = info.signature;
        proxy.__mygoHmrRenders = info.renders;
      }
    }
  }

  function abort(): void {
    if (!txn) return;
    const current = txn;
    txn = null;
    stats.rollbacks++;
    if (current.generation > 0) {
      recordHistory({
        generation: current.generation,
        ok: false,
        rolledBack: true,
        updated: Array.from(current.snapshots.keys()),
        added: current.added.map((rec) => rec.id),
        removed: [],
        reevaluated: [],
        accepted: [],
        styles: [],
        rerendered: 0,
        preserved: 0,
        renderFailures: 0,
      });
    }
    for (const rec of current.added) {
      if (modules.get(rec.id) === rec) modules.delete(rec.id);
    }
    for (const [id, snap] of current.snapshots.entries()) {
      restoreSnapshot(id, snap);
    }
    restoreHmrStateCells(current.stateCellsSnapshot);
    abortStoreTransaction();
  }

  function moduleAcceptsDep(rec: ModuleRecord, depId: string): boolean {
    for (const spec of rec.acceptSpecs) {
      if (resolveHotSpec(rec.id, spec) === depId) return true;
    }
    return false;
  }

  function buildImporters(): Map<string, string[]> {
    const importers = new Map<string, string[]>();
    for (const rec of modules.values()) {
      const deps = rec.meta && Array.isArray(rec.meta.deps) ? rec.meta.deps : [];
      for (const dep of deps) {
        let list = importers.get(dep);
        if (!list) {
          list = [];
          importers.set(dep, list);
        }
        if (list.indexOf(rec.id) < 0) list.push(rec.id);
      }
    }
    return importers;
  }

  function topoSort(ids: Set<string>): string[] {
    // Preserve module registry order (bootstrap/update scripts provide
    // dependency-topological registration) but ensure dependencies of ids in
    // the set come first.
    const order: string[] = [];
    const state = new Map<string, number>();
    const visit = (id: string) => {
      const st = state.get(id);
      if (st === 2) return;
      if (st === 1) return;
      state.set(id, 1);
      const rec = modules.get(id);
      const deps = rec && rec.meta && Array.isArray(rec.meta.deps) ? rec.meta.deps : [];
      for (const dep of deps) {
        if (ids.has(dep)) visit(dep);
      }
      state.set(id, 2);
      if (ids.has(id)) order.push(id);
    };
    for (const id of Array.from(ids)) visit(id);
    return order;
  }

  function callDisposeFor(
    oldRawExports: any,
    disposeCbs: Array<(data: any) => void>,
    data: any
  ): void {
    for (const fn of disposeCbs) {
      try {
        fn(data);
      } catch (err) {
        stats.disposeErrors++;
        reportError(err);
      }
    }
    if (!oldRawExports) return;
    let dispose: any;
    try {
      dispose = oldRawExports.__hmr_dispose;
    } catch (_) {
      dispose = undefined;
    }
    if (typeof dispose === "function") {
      try {
        dispose();
      } catch (err) {
        stats.disposeErrors++;
        reportError(err);
      }
    }
  }

  function invokeAccept(rec: ModuleRecord, note: AcceptNotification, ctx: any): void {
    const cb = note.self ? rec.selfAcceptCb : rec.acceptCb;
    if (typeof cb !== "function") return;
    try {
      cb(ctx);
    } catch (err) {
      stats.acceptErrors++;
      reportError(err);
    }
  }

  function end(): any {
    if (!txn) throw new Error("HMR: end() called without an update transaction");
    const current = txn;
    const commitGeneration = current.generation > 0;
    const removed: ModuleRecord[] = [];
    const changedIDs: string[] = [];
    for (const [id, rec] of modules.entries()) {
      if (!current.allIds.has(id)) {
        removed.push(rec);
      } else if (current.snapshots.has(id)) {
        changedIDs.push(id);
      }
    }
    const addedIDs = current.added
      .map((rec) => rec.id)
      .filter((id) => current.allIds.has(id) && modules.has(id));
    const removedIDs = removed.map((rec) => rec.id);

    const directChanged = new Set<string>();
    for (const id of changedIDs) directChanged.add(id);
    for (const id of addedIDs) directChanged.add(id);
    for (const id of removedIDs) directChanged.add(id);

    const reevalIDs = new Set<string>();
    const accepted: AcceptNotification[] = [];
    const acceptSeen = new Set<string>();

    if (commitGeneration) {
      // Propagate changes upward along the dependency graph. Directly
      // changed/added modules are already evaluated with their new factory;
      // affected importers are re-evaluated with their registered factory in
      // topological order unless an accept boundary stops propagation.
      const importers = buildImporters();
      const reevaluated = new Map<string, boolean>();
      const propagateQueue: string[] = [];
      const queued = new Set<string>();
      const pushQueue = (id: string) => {
        if (queued.has(id)) return;
        queued.add(id);
        propagateQueue.push(id);
      };
      for (const id of directChanged) pushQueue(id);
      while (propagateQueue.length > 0) {
        const sourceId = propagateQueue.shift()!;
        const sourceRec = modules.get(sourceId);
        if (sourceRec && sourceRec.selfAccept) {
          if (changedIDs.indexOf(sourceId) >= 0 || reevaluated.has(sourceId)) {
            const key = "self:" + sourceId;
            if (!acceptSeen.has(key)) {
              acceptSeen.add(key);
              accepted.push({ moduleId: sourceId, depId: null, self: true });
            }
          }
          // Self-accepting module boundary stops propagation to importers.
          continue;
        }
        if (sourceId === current.entry && !sourceRec) continue;
        const list = importers.get(sourceId) || [];
        for (const importerId of list) {
          if (!current.allIds.has(importerId)) continue;
          const importer = modules.get(importerId);
          if (!importer) continue;
          if (directChanged.has(importerId)) {
            // Importer itself is being updated in this transaction already.
            continue;
          }
          if (moduleAcceptsDep(importer, sourceId)) {
            const key = importerId + "->" + sourceId;
            if (!acceptSeen.has(key)) {
              acceptSeen.add(key);
              accepted.push({ moduleId: importerId, depId: sourceId, self: false });
            }
            continue;
          }
          if (reevalIDs.has(importerId)) {
            continue;
          }
          reevalIDs.add(importerId);
          reevaluated.set(importerId, true);
          // Snapshot old generation before resetting for re-evaluation.
          snapshotRecord(importer);
          importer.evaluated = false;
          importer.selfAccept = false;
          importer.selfAcceptCb = null;
          importer.acceptSpecs = [];
          importer.acceptCb = null;
          importer.disposeCbs = [];
          pushQueue(importerId);
        }
      }
      // Evaluate affected importers in dependency order. A failure throws and
      // the hot script's catch calls abort() to restore every snapshot.
      const order = topoSort(reevalIDs);
      for (const id of order) {
        const rec = modules.get(id);
        if (!rec) continue;
        evaluateRecord(rec);
      }
      // Recompute signatures for every module (including accepted importers
      // that were not re-evaluated) so cross-module state cell resets bump
      // importer signatures and trigger UI rerenders.
      for (const rec of modules.values()) {
        refreshRecordSignatures(rec);
      }
    }

    // Commit. From here on the transaction is closed; dispose/accept errors and
    // any other post-commit step failure are isolated and reported so a
    // failure cannot surface as a fake rollback after the registry/UI commit.
    txn = null;
    const postCommitValue = <T>(_label: string, fallback: T, fn: () => T): T => {
      try {
        return fn();
      } catch (err) {
        reportError(err);
        return fallback;
      }
    };
    const postCommit = (_label: string, fn: () => void): void => {
      try {
        fn();
      } catch (err) {
        reportError(err);
      }
    };
    postCommit("remove-modules", () => {
      for (const rec of removed) modules.delete(rec.id);
      for (const id of removedIDs) deleteHmrModuleStateCells(id);
    });

    // Dispose old generations of changed/re-evaluated/removed modules.
    const disposedIDs: string[] = [];
    const disposedSeen = new Set<string>();
    const pushDisposed = (id: string) => {
      if (disposedSeen.has(id)) return;
      disposedSeen.add(id);
      disposedIDs.push(id);
    };
    postCommit("dispose-old", () => {
      for (const id of changedIDs) {
        const snap = current.snapshots.get(id) as Snapshot | undefined;
        const rec = modules.get(id);
        if (snap && rec) {
          callDisposeFor(snap.rawExports, snap.disposeCbs || [], rec.data);
          pushDisposed(id);
        }
      }
      for (const id of Array.from(reevalIDs)) {
        const snap = current.snapshots.get(id) as Snapshot | undefined;
        const rec = modules.get(id);
        if (snap && rec) {
          callDisposeFor(snap.rawExports, snap.disposeCbs || [], rec.data);
          pushDisposed(id);
        }
      }
      for (const rec of removed) {
        callDisposeFor(rec.rawExports, rec.disposeCbs || [], rec.data);
        pushDisposed(rec.id);
      }
    });

    // Accept callbacks run after old generations are disposed and before
    // component rerenders so callbacks can update reactive state first.
    postCommit("accept", () => {
      for (const note of accepted) {
        const rec = modules.get(note.moduleId);
        if (!rec) continue;
        const ctx = {
          moduleId: note.moduleId,
          dependency: note.depId,
          self: note.self,
          generation: current.generation,
          updatedModules: changedIDs.slice(),
          addedModules: addedIDs.slice(),
          removedModules: removedIDs.slice(),
          data: rec.data,
        };
        invokeAccept(rec, note, ctx);
      }
    });

    if (commitGeneration) {
      stats.generation = current.generation;
      stats.updates++;
    }
    // Store transaction commit (resets resetOn:"hmr" stores on HMR updates and
    // flushes dirty store values to the Go InstanceStore).
    postCommit("stores", () => commitStoreTransaction(commitGeneration));
    // Apply staged style-site definitions to bound nodes only (no component
    // rerender or node rebuild). Runs before component rerenders so rerendered
    // components also bind the latest definitions.
    let appliedStyleSites: string[] = [];
    postCommit("styles", () => {
      if (current.styleDefs.size > 0) {
        const defs: Record<string, any> = Object.create(null);
        for (const [site, spec] of current.styleDefs) defs[site] = spec;
        appliedStyleSites = applyHmrStyleSites(defs);
      }
    });
    // Prune top-level state cells for modules whose initHash/dependency
    // signature no longer matches their current cells.
    postCommit("prune-state", () => {
      for (const id of changedIDs.concat(Array.from(reevalIDs))) {
        const rec = modules.get(id);
        if (rec) pruneHmrModuleStateCells(id, rec.initHash, depSignature(rec));
      }
    });
    const beforeInstances = postCommitValue("instance-count", 0, () => hmrInstanceCount());
    const rerendered = postCommitValue("rerender", 0, () => rerenderHmrChangedInstances());
    postCommit("dispose-removed-components", () => {
      for (const id of removedIDs) {
        disposeHmrModuleComponents(id);
      }
    });
    const preserved = Math.max(0, beforeInstances - rerendered);
    const renderFailures = postCommitValue("failed-instances", 0, () => hmrFailedInstances(kernelToken));
    stats.lastChangedInstances = rerendered;
    stats.lastReevaluated = reevalIDs.size;
    stats.lastAccepted = accepted.length;
    stats.lastAppliedStyles = appliedStyleSites.length;
    postCommit("flush-styles", () => {
      if (appliedStyleSites.length > 0) flushOps();
    });
    if (commitGeneration) {
      const acceptedNames = accepted.map((n) =>
        n.self ? n.moduleId : n.moduleId + "<-" + n.depId
      );
      lastResult = {
        generation: stats.generation,
        entry: current.entry,
        updated: changedIDs,
        added: addedIDs,
        removed: removedIDs,
        disposed: disposedIDs,
        reevaluated: Array.from(reevalIDs),
        accepted: acceptedNames,
        styles: appliedStyleSites,
        rerendered,
        preserved,
        renderFailures,
      };
      recordHistory({
        generation: stats.generation,
        ok: true,
        rolledBack: false,
        updated: changedIDs.slice(),
        added: addedIDs.slice(),
        removed: removedIDs.slice(),
        reevaluated: Array.from(reevalIDs),
        accepted: acceptedNames,
        styles: appliedStyleSites.slice(),
        rerendered,
        preserved,
        renderFailures,
      });
    } else {
      lastResult = {
        generation: stats.generation,
        entry: current.entry,
        updated: changedIDs,
        added: addedIDs,
        removed: removedIDs,
        disposed: disposedIDs,
        reevaluated: Array.from(reevalIDs),
        accepted: accepted.map((n) => (n.self ? n.moduleId : n.moduleId + "<-" + n.depId)),
        styles: appliedStyleSites,
        rerendered,
        preserved,
        renderFailures,
      };
    }
    return lastResult;
  }

  function mount(entryId: string, props: any): number {
    const rec = modules.get(entryId);
    if (!rec || !rec.evaluated) {
      throw new Error("HMR: app module '" + entryId + "' is not loaded");
    }
    const app = rec.values.default || rec.values.App;
    if (typeof app !== "function") {
      throw new Error("HMR: app module '" + entryId + "' has no default/App component");
    }
    return __mountComponent(app, props || {});
  }

  function statsJson(): string {
    const moduleStats: Record<string, any> = {};
    const renders: Record<string, number> = {};
    for (const [id, rec] of modules.entries()) {
      moduleStats[id] = {
        hash: rec.hash,
        initHash: rec.initHash,
        evals: rec.evalCount || 0,
        deps: rec.meta && Array.isArray(rec.meta.deps) ? rec.meta.deps : [],
        components: rec.meta && rec.meta.components ? rec.meta.components : {},
        exports: Object.keys(rec.values).sort(),
        selfAccept: !!rec.selfAccept,
        acceptSpecs: rec.acceptSpecs.slice(),
      };
      for (const [key, proxy] of rec.proxies.entries()) {
        renders[id + "#" + key] = proxy.__mygoHmrRenders || 0;
      }
    }
    const instances = hmrInstanceSnapshot().map((inst) => ({
      id: inst.proxy.__mygoHmrId,
      proxyId: inst.proxy.__mygoHmrId,
      signature: inst.signature || "",
      renders: inst.renders,
      failed: inst.failed,
      hostId: inst.entry && inst.entry.parentHost ? inst.entry.parentHost.id : 0,
      props: summarizeProps(inst.props),
    }));
    return JSON.stringify({
      generation: stats.generation,
      updates: stats.updates,
      rollbacks: stats.rollbacks,
      disposeErrors: stats.disposeErrors,
      acceptErrors: stats.acceptErrors,
      lastChangedInstances: stats.lastChangedInstances,
      lastReevaluated: stats.lastReevaluated,
      lastAccepted: stats.lastAccepted,
      lastAppliedStyles: stats.lastAppliedStyles,
      failedInstances: hmrFailedInstanceCount(kernelToken),
      stateCells: hmrStateCellCount(),
      styles: hmrStyleSiteStats(),
      stores: storeRegistrySnapshot(),
      modules: moduleStats,
      renders,
      instances,
      history,
      lastResult,
    });
  }

  function probe(name: string): any {
    return (globalThis as any)[String(name)];
  }

  function external(spec: string, ns: any): void {
    externals[spec] = ns;
  }

  return {
    begin,
    module,
    styles,
    end,
    abort,
    external,
    mount,
    statsJson,
    probe,
  };
}
