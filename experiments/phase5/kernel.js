// Experimental Phase 5 HMR module registry kernel (spike only).
//
// It is bundled into a stable bootstrap ESM module together with the real
// core runtime. App modules are compiled by the spike to CJS-like module
// factories and re-evaluated inside the SAME moejs Runtime as classic scripts
// injected via __mygo_hot_update(source). Unchanged modules keep their module
// exports and module-level state; changed modules expose live getters through
// a stable exports facade and their component exports are stable proxies.
//
// Known spike simplifications (documented in docs/notes/phase5-hmr-design.md):
// - every exported function is wrapped as a component proxy (production needs
//   compiler-marked component exports, ordinary functions/classes untouched);
// - each update script carries all module factories and skips unchanged
//   modules by hash, instead of an incremental module manifest;
// - modules are evaluated synchronously in dependency order by the script
//   generator, without cycles or explicit accept() boundaries;
// - updates are transactional by restoring registry/proxy state on failure,
//   not by undoing arbitrary JS side effects already executed by a failing
//   module top level.
export function createKernel(core) {
  const modules = new Map();
  let txn = null;
  let generation = 0;
  let updates = 0;
  let rollbacks = 0;
  let compileFailures = 0;
  let disposeErrors = 0;
  let lastChangedInstances = 0;

  const jsxRuntime = {
    jsx: core.jsx,
    jsxs: core.jsxs,
    jsxDEV: core.jsxDEV,
    Fragment: core.Fragment
  };

  function normalizeRelative(fromId, spec) {
    const baseParts = fromId.split("/");
    baseParts.pop();
    for (const part of spec.split("/")) {
      if (part === "" || part === ".") continue;
      if (part === "..") baseParts.pop();
      else baseParts.push(part);
    }
    return baseParts.join("/");
  }

  function resolveToModuleId(base) {
    const candidates = [base, base + ".tsx", base + ".ts", base + ".js", base + ".jsx", base + "/index.tsx", base + "/index.ts"];
    for (const c of candidates) {
      if (modules.has(c)) return c;
    }
    return base;
  }

  function makeRequire(fromId) {
    return function (spec) {
      if (spec === "@mygo-tsx/core") return core;
      if (spec === "@mygo-tsx/core/jsx-runtime") return jsxRuntime;
      const base = spec.charAt(0) === "." ? normalizeRelative(fromId, spec) : spec;
      const id = resolveToModuleId(base);
      const rec = modules.get(id);
      if (!rec) {
        throw new Error("HMR: unknown module '" + spec + "' imported from '" + fromId + "'");
      }
      if (!rec.evaluated) {
        evaluateRecord(rec);
      }
      return rec.facade;
    };
  }

  function ensureFacade(rec) {
    if (rec.facade.__mygoHmrFacade) return;
    rec.facade.__mygoHmrFacade = true;
    Object.defineProperty(rec.facade, "__esModule", {
      enumerable: false,
      configurable: false,
      get: function () { return true; }
    });
  }

  function defineFacadeGetter(rec, key) {
    if (Object.prototype.hasOwnProperty.call(rec.facade, key)) return;
    Object.defineProperty(rec.facade, key, {
      enumerable: true,
      configurable: true,
      get: function () {
        return rec.values[key];
      }
    });
  }

  function functionText(target) {
    try {
      return Function.prototype.toString.call(target);
    } catch (_) {
      return String(target);
    }
  }

  function createProxy(id) {
    const proxy = function () {
      proxy.__mygoHmrRenders = (proxy.__mygoHmrRenders || 0) + 1;
      return proxy.__mygoHmrTarget.apply(this, arguments);
    };
    proxy.__mygoHmrProxy = true;
    proxy.__mygoHmrId = id;
    proxy.__mygoHmrRenders = 0;
    proxy.__mygoHmrTarget = null;
    proxy.__mygoHmrSignature = "";
    return proxy;
  }

  function installExports(rec, rawExports) {
    ensureFacade(rec);
    const values = {};
    const names = rawExports && (typeof rawExports === "object" || typeof rawExports === "function")
      ? Object.getOwnPropertyNames(rawExports)
      : [];
    for (const key of names) {
      if (key === "__esModule" || key === "__mygoHmrFacade") continue;
      let value;
      try {
        value = rawExports[key];
      } catch (_) {
        value = undefined;
      }
      defineFacadeGetter(rec, key);
      if (typeof value === "function") {
        let proxy = rec.proxies.get(key);
        if (!proxy) {
          proxy = createProxy(rec.id + "#" + key);
          rec.proxies.set(key, proxy);
        }
        proxy.__mygoHmrTarget = value;
        proxy.__mygoHmrSignature = rec.initHash + "|" + functionText(value);
        values[key] = proxy;
      } else {
        values[key] = value;
      }
    }
    rec.rawExports = rawExports;
    rec.values = values;
  }

  function evaluateRecord(rec) {
    const moduleObj = { exports: {} };
    rec.evalCount = (rec.evalCount || 0) + 1;
    rec.factory.call(undefined, moduleObj, moduleObj.exports, makeRequire(rec.id));
    rec.evaluated = true;
    installExports(rec, moduleObj.exports);
  }

  function snapshotRecord(rec) {
    if (txn.snapshots.has(rec.id)) return;
    const proxySnap = new Map();
    for (const [key, proxy] of rec.proxies) {
      proxySnap.set(key, {
        target: proxy.__mygoHmrTarget,
        signature: proxy.__mygoHmrSignature,
        renders: proxy.__mygoHmrRenders
      });
    }
    txn.snapshots.set(rec.id, {
      hash: rec.hash,
      initHash: rec.initHash,
      factory: rec.factory,
      evaluated: rec.evaluated,
      rawExports: rec.rawExports,
      values: rec.values,
      proxies: new Map(rec.proxies),
      proxySnap: proxySnap,
      facadeKeys: Object.keys(rec.facade),
      evalCount: rec.evalCount
    });
  }

  function begin(gen, allIds) {
    if (txn) {
      throw new Error("HMR: overlapping update transaction");
    }
    txn = {
      generation: gen,
      allIds: new Set(allIds || []),
      snapshots: new Map(),
      added: []
    };
  }

  function module(id, hash, initHash, factory) {
    if (!txn) throw new Error("HMR: module() called outside update transaction");
    let rec = modules.get(id);
    if (rec && rec.hash === hash) {
      return;
    }
    if (rec) {
      snapshotRecord(rec);
      rec.hash = hash;
      rec.initHash = initHash;
      rec.factory = factory;
      rec.evaluated = false;
    } else {
      rec = {
        id: id,
        hash: hash,
        initHash: initHash,
        factory: factory,
        evaluated: false,
        rawExports: undefined,
        values: {},
        proxies: new Map(),
        facade: {},
        evalCount: 0
      };
      modules.set(id, rec);
      txn.added.push(rec);
    }
    evaluateRecord(rec);
  }

  function restoreSnapshot(id, snap) {
    const rec = modules.get(id);
    if (!rec) return;
    rec.hash = snap.hash;
    rec.initHash = snap.initHash;
    rec.factory = snap.factory;
    rec.evaluated = snap.evaluated;
    rec.rawExports = snap.rawExports;
    rec.values = snap.values;
    rec.proxies = snap.proxies;
    rec.evalCount = snap.evalCount;
    for (const key of Object.keys(rec.facade)) {
      if (snap.facadeKeys.indexOf(key) < 0 && key !== "__mygoHmrFacade" && key !== "__esModule") {
        delete rec.facade[key];
      }
    }
    for (const [key, info] of snap.proxySnap) {
      const proxy = rec.proxies.get(key);
      if (proxy) {
        proxy.__mygoHmrTarget = info.target;
        proxy.__mygoHmrSignature = info.signature;
        proxy.__mygoHmrRenders = info.renders;
      }
    }
  }

  function abort() {
    if (!txn) return;
    const current = txn;
    txn = null;
    rollbacks++;
    for (const rec of current.added) {
      modules.delete(rec.id);
    }
    for (const [id, snap] of current.snapshots) {
      restoreSnapshot(id, snap);
    }
  }

  function callDispose(rawExports) {
    if (!rawExports) return;
    let dispose;
    try {
      dispose = rawExports.__hmr_dispose;
    } catch (_) {
      dispose = undefined;
    }
    if (typeof dispose === "function") {
      try {
        dispose();
      } catch (err) {
        disposeErrors++;
        if (core.reportError) core.reportError(err);
      }
    }
  }

  function end() {
    if (!txn) throw new Error("HMR: end() called without begin()");
    const current = txn;
    const removed = [];
    const changedOld = [];
    for (const [id, rec] of Array.from(modules.entries())) {
      if (!current.allIds.has(id)) {
        removed.push({ id: id, rec: rec });
      } else if (current.snapshots.has(id) && rec.values !== current.snapshots.get(id).values) {
        changedOld.push(current.snapshots.get(id));
      }
    }
    for (const item of removed) {
      modules.delete(item.id);
    }
    for (const snap of changedOld) {
      callDispose(snap.rawExports);
    }
    for (const item of removed) {
      callDispose(item.rec.rawExports);
    }
    txn = null;
    generation = current.generation;
    updates++;
    lastChangedInstances = core.__mygoHmrRerenderChanged ? core.__mygoHmrRerenderChanged() : 0;
    return lastChangedInstances;
  }

  function applyScript(source) {
    let fn;
    try {
      fn = new Function(source);
    } catch (err) {
      compileFailures++;
      throw err;
    }
    try {
      fn();
    } catch (err) {
      if (txn) abort();
      throw err;
    }
    if (txn) {
      abort();
      throw new Error("HMR: hot update script did not call begin/end");
    }
    return statsJson();
  }

  function mount(moduleId, props) {
    const rec = modules.get(moduleId);
    if (!rec || !rec.evaluated) {
      throw new Error("HMR: app module '" + moduleId + "' is not loaded");
    }
    const app = rec.values.default || rec.values.App;
    if (typeof app !== "function") {
      throw new Error("HMR: app module '" + moduleId + "' has no default component");
    }
    return core.__mountComponent(app, props || {});
  }

  function statsJson() {
    const moduleStats = {};
    for (const [id, rec] of modules) {
      moduleStats[id] = {
        hash: rec.hash,
        initHash: rec.initHash,
        evals: rec.evalCount || 0,
        exports: Object.keys(rec.values).sort()
      };
    }
    const renders = {};
    for (const [id, rec] of modules) {
      for (const [key, proxy] of rec.proxies) {
        renders[id + "#" + key] = proxy.__mygoHmrRenders || 0;
      }
    }
    return JSON.stringify({
      generation: generation,
      updates: updates,
      rollbacks: rollbacks,
      compileFailures: compileFailures,
      disposeErrors: disposeErrors,
      lastChangedInstances: lastChangedInstances,
      modules: moduleStats,
      renders: renders
    });
  }

  function probe(name) {
    return globalThis[String(name)];
  }

  return {
    begin: begin,
    module: module,
    end: end,
    abort: abort,
    applyScript: applyScript,
    mount: mount,
    statsJson: statsJson,
    probe: probe
  };
}
