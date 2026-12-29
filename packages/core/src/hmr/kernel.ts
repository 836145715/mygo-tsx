// Phase 5 HMR module registry kernel (schema 1). Bundled into @mygo-tsx/core
// and instantiated by the stable ESM bootstrap produced by `mygo-tsx build
// --hmr` / compiler HMR builds. Classic-script hot payloads (compiled by the Go
// runtime and executed with Script.RunClassicScript) call the registry methods
// on globalThis.__mygo_hmr; no eval/new Function is used.
//
// M1 scope: stable module IDs/hashes/deps/component metadata, live export
// facades, component proxy targets/signatures, transactional update with
// rollback, module add/remove + __hmr_dispose, and selective component
// rerender. Dependency-graph accept propagation, hot.accept/dispose/data and
// top-level state cells are M2 (documented in docs/notes/phase5-hmr-design.md).
import { reportError } from "../errors";
import { __mountComponent } from "../entry";
import {
  rerenderHmrChangedInstances,
  disposeHmrModuleComponents,
} from "../host/mount";
import {
  createHmrProxy,
  functionText,
  hmrInstanceCount,
  hmrFailedInstanceCount,
  hmrInstanceSnapshot,
  type HmrProxy,
} from "./registry";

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
}

interface Transaction {
  generation: number;
  entry: string;
  allIds: Set<string>;
  snapshots: Map<string, any>;
  added: ModuleRecord[];
}

interface KernelStats {
  generation: number;
  updates: number;
  rollbacks: number;
  disposeErrors: number;
  lastChangedInstances: number;
}

/**
 * Create an HMR module registry kernel bound to the core namespace passed by
 * the bootstrap (`__createHMRKernel(__core)`).
 */
export function createHMRKernel(core: any): any {
  const modules = new Map<string, ModuleRecord>();
  const externals: Record<string, any> = Object.create(null);
  let txn: Transaction | null = null;
  let stats: KernelStats = {
    generation: 0,
    updates: 0,
    rollbacks: 0,
    disposeErrors: 0,
    lastChangedInstances: 0,
  };
  let lastResult: any = null;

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

  function evaluateRecord(rec: ModuleRecord): void {
    if (rec.evaluated) return;
    if (rec.evaluating) {
      throw new Error("HMR: circular module dependency involving '" + rec.id + "'");
    }
    rec.evaluating = true;
    rec.evalCount = (rec.evalCount || 0) + 1;
    const moduleObj: any = { exports: {} };
    try {
      rec.factory.call(undefined, moduleObj, moduleObj.exports, makeRequire(rec.id));
    } finally {
      rec.evaluating = false;
    }
    rec.evaluated = true;
    installExports(rec, moduleObj.exports);
  }

  function makeRequire(fromId: string): (spec: string) => any {
    return function requireModule(spec: string): any {
      if (spec === "@mygo-tsx/core") return core;
      if (spec === "@mygo-tsx/core/jsx-runtime") return jsxRuntime;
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
          proxy = createHmrProxy(rec.id + "#" + key);
          rec.proxies.set(key, proxy);
        }
        proxy.__mygoHmrTarget = value;
        const componentHash = components[key] || functionText(value);
        proxy.__mygoHmrSignature = rec.initHash + "|" + componentHash;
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
    txn.snapshots.set(rec.id, {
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
    });
  }

  function begin(generation: number, info: any): void {
    if (txn) throw new Error("HMR: overlapping update transaction");
    const gen = Number(generation) || 0;
    if (gen > 0 && gen <= stats.generation) {
      throw new Error(
        "HMR: update generation " + gen + " must exceed last generation " + stats.generation
      );
    }
    const active = info && Array.isArray(info.active) ? info.active : null;
    txn = {
      generation: gen,
      entry: info && typeof info.entry === "string" ? info.entry : "",
      allIds: new Set<string>(active || []),
      snapshots: new Map<string, any>(),
      added: [],
    };
  }

  function module(
    id: string,
    hash: string,
    initHash: string,
    meta: ModuleMeta | null | undefined,
    factory: any
  ): void {
    if (!txn) throw new Error("HMR: module() called outside an update transaction");
    const existing = modules.get(id);
    if (existing && existing.hash === hash) return;
    let rec: ModuleRecord;
    if (existing) {
      snapshotRecord(existing);
      existing.hash = hash;
      existing.initHash = initHash;
      existing.meta = meta || {};
      existing.factory = factory;
      existing.evaluated = false;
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
      };
      modules.set(id, rec);
      txn.added.push(rec);
    }
    evaluateRecord(rec);
  }

  function restoreSnapshot(id: string, snap: any): void {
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
    for (const rec of current.added) {
      if (modules.get(rec.id) === rec) modules.delete(rec.id);
    }
    for (const [id, snap] of current.snapshots.entries()) {
      restoreSnapshot(id, snap);
    }
  }

  function callDispose(rawExports: any): void {
    if (!rawExports) return;
    let dispose: any;
    try {
      dispose = rawExports.__hmr_dispose;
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

  function end(): any {
    if (!txn) throw new Error("HMR: end() called without an update transaction");
    const current = txn;
    const removed: ModuleRecord[] = [];
    const changedIDs: string[] = [];
    for (const [id, rec] of Array.from(modules.entries())) {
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
    for (const rec of removed) modules.delete(rec.id);
    for (const id of changedIDs) {
      callDispose(current.snapshots.get(id).rawExports);
    }
    for (const rec of removed) {
      callDispose(rec.rawExports);
    }
    const commitGeneration = current.generation > 0;
    txn = null;
    stats.generation = current.generation;
    if (commitGeneration) stats.updates++;
    const beforeInstances = hmrInstanceCount();
    const rerendered = rerenderHmrChangedInstances();
    for (const id of removedIDs) {
      disposeHmrModuleComponents(id);
    }
    const preserved = Math.max(0, beforeInstances - rerendered);
    const renderFailures = hmrFailedInstanceCount();
    stats.lastChangedInstances = rerendered;
    lastResult = {
      generation: stats.generation,
      entry: current.entry,
      updated: changedIDs,
      added: addedIDs,
      removed: removedIDs,
      disposed: changedIDs.concat(removedIDs),
      rerendered,
      preserved,
      renderFailures,
    };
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
      };
      for (const [key, proxy] of rec.proxies.entries()) {
        renders[id + "#" + key] = proxy.__mygoHmrRenders || 0;
      }
    }
    const instances = hmrInstanceSnapshot().map((inst) => ({
      id: inst.proxy.__mygoHmrId,
      renders: inst.renders,
      failed: inst.failed,
    }));
    return JSON.stringify({
      generation: stats.generation,
      updates: stats.updates,
      rollbacks: stats.rollbacks,
      disposeErrors: stats.disposeErrors,
      lastChangedInstances: stats.lastChangedInstances,
      failedInstances: hmrFailedInstanceCount(),
      modules: moduleStats,
      renders,
      instances,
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
    end,
    abort,
    external,
    mount,
    statsJson,
    probe,
  };
}
