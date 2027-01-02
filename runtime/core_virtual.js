// packages/core/src/meta.ts
var __mygo_tsx_meta__ = {
  protocolVersion: 1,
  minEngineVersion: "0.5.0"
};
var Fragment = /* @__PURE__ */ Symbol.for("mygo-tsx.fragment");

// packages/core/src/errors.ts
import { reportError as bridgeReportError } from "__mygo_bridge";
function reportError(err) {
  let message = "unknown error";
  let stack = "";
  try {
    if (err && typeof err === "object") {
      message = err.message !== void 0 ? String(err.message) : String(err);
      stack = err.stack ? String(err.stack) : "";
    } else {
      message = String(err);
    }
  } catch (_) {
  }
  try {
    bridgeReportError(message, stack);
  } catch (_) {
  }
}
var renderFailureCount = 0;
function reportRenderError(err) {
  renderFailureCount++;
  reportError(err);
}
function resetRenderFailures() {
  renderFailureCount = 0;
}
function renderFailureTotal() {
  return renderFailureCount;
}

// packages/core/src/bridge-ops.ts
import { batchCommit as bridgeBatchCommit } from "__mygo_bridge";
var opsPending = false;
var bufferedOps = null;
var nextNodeId = 1;
function hasPendingOps() {
  return opsPending;
}
function markOps() {
  opsPending = true;
}
function queueOp(op) {
  markOps();
  if (bufferedOps === null) bufferedOps = [];
  bufferedOps.push(op);
}
function opCreateNode(type, props, dynamic) {
  const id = nextNodeId++;
  const op = { op: "createNode", id, type, props: props === void 0 ? {} : props };
  op.dynamic = dynamic || [];
  queueOp(op);
  return op;
}
function opCreateText(initial, dynamic) {
  const id = nextNodeId++;
  const op = { op: "createText", id, text: initial };
  op.dynamic = dynamic || [];
  queueOp(op);
  return op;
}
function opSetProp(id, key, value, rev) {
  queueOp({ op: "setProp", id, key, value, rev: rev === void 0 || rev === null ? 0 : rev });
}
function opInsertChild(parent, child, anchor) {
  queueOp({ op: "insertChild", parent, child, anchor: anchor === void 0 ? 0 : anchor });
}
function opRemoveChild(parent, child) {
  queueOp({ op: "removeChild", parent, child });
}
function opRemoveEvent(id, event, cbId) {
  queueOp({ op: "removeEvent", id, event, cbId });
}
function opAddEvent(id, event, cbId) {
  queueOp({ op: "addEvent", id, event, cbId });
}
function checkpointOps() {
  return {
    length: bufferedOps === null ? -1 : bufferedOps.length,
    pending: opsPending
  };
}
function dropOpsSince(checkpoint) {
  if (!checkpoint) return;
  if (checkpoint.length < 0) {
    bufferedOps = null;
    opsPending = checkpoint.pending;
    return;
  }
  if (bufferedOps === null) bufferedOps = [];
  if (bufferedOps.length > checkpoint.length) bufferedOps.length = checkpoint.length;
  opsPending = checkpoint.pending;
  if (checkpoint.length === 0 && !checkpoint.pending) bufferedOps = null;
}
function flushOps() {
  if (!opsPending) return;
  opsPending = false;
  const ops = bufferedOps;
  bufferedOps = null;
  try {
    if (ops !== null && ops.length > 0) {
      bridgeBatchCommit(ops);
    } else {
      bridgeBatchCommit();
    }
  } catch (err) {
    reportError(err);
  }
}
var nextCallbackId = 1;
var callbacks = /* @__PURE__ */ new Map();
function registerCallback(fn) {
  const cbId = nextCallbackId++;
  callbacks.set(cbId, fn);
  return cbId;
}
function unregisterCallback(cbId) {
  callbacks.delete(cbId);
}
function hasCallback(cbId) {
  return callbacks.has(cbId);
}
function getCallback(cbId) {
  return callbacks.get(cbId);
}

// packages/core/src/text.ts
function normalizeText(v) {
  return v === void 0 || v === null ? "" : String(v);
}
function isSignalLike(v) {
  return !!v && typeof v === "object" && typeof v.get === "function" && typeof v.set === "function";
}
function toTextProp(value) {
  if (isSignalLike(value)) return value;
  if (typeof value === "function") return value;
  if (Array.isArray(value)) {
    const parts = value.map(toTextProp);
    if (parts.every((p) => typeof p === "string")) return parts.join("");
    return () => parts.map((p) => typeof p === "function" ? p() : p).join("");
  }
  if (value === null || value === void 0 || typeof value === "boolean") return "";
  if (typeof value === "object") return "";
  return String(value);
}

// packages/core/src/metrics.ts
var runtimeMetrics = {
  enabled: false,
  signalsCreated: 0,
  effectsCreated: 0,
  activeEffects: 0,
  ownersCreated: 0,
  activeOwners: 0,
  cleanupsRegistered: 0,
  activeCleanups: 0
};
function __mygo_devtools_set_enabled(enabled) {
  runtimeMetrics.enabled = !!enabled;
}
function __mygo_core_metrics() {
  return JSON.stringify({
    enabled: runtimeMetrics.enabled,
    signalsCreated: runtimeMetrics.signalsCreated,
    effectsCreated: runtimeMetrics.effectsCreated,
    activeEffects: runtimeMetrics.activeEffects,
    ownersCreated: runtimeMetrics.ownersCreated,
    activeOwners: runtimeMetrics.activeOwners,
    cleanupsRegistered: runtimeMetrics.cleanupsRegistered,
    activeCleanups: runtimeMetrics.activeCleanups
  });
}

// packages/core/src/reactive.ts
var Owner = class {
  disposed = false;
  cleanups = null;
  childOwners = null;
  parent = null;
  constructor(parent) {
    if (runtimeMetrics.enabled) {
      runtimeMetrics.ownersCreated++;
      runtimeMetrics.activeOwners++;
    }
    if (parent) {
      this.parent = parent;
      (parent.childOwners || (parent.childOwners = /* @__PURE__ */ new Set())).add(this);
    }
  }
  addCleanup(fn) {
    if (this.disposed) {
      try {
        fn();
      } catch (err) {
        reportError(err);
      }
      return;
    }
    if (runtimeMetrics.enabled) {
      runtimeMetrics.cleanupsRegistered++;
      runtimeMetrics.activeCleanups++;
    }
    (this.cleanups || (this.cleanups = [])).push(fn);
  }
  addDisposable(target) {
    if (this.disposed) {
      try {
        target.dispose();
      } catch (err) {
        reportError(err);
      }
      return;
    }
    if (runtimeMetrics.enabled) {
      runtimeMetrics.cleanupsRegistered++;
      runtimeMetrics.activeCleanups++;
    }
    (this.cleanups || (this.cleanups = [])).push(target);
  }
  // removeDisposable detaches an explicitly disposed disposable (for example a
  // Show/For effect replaced on HMR reconcile) so owner cleanups and active
  // cleanup metrics do not accumulate stale disposable references until the
  // owner unmounts.
  removeDisposable(target) {
    const cleanups = this.cleanups;
    if (!cleanups) return;
    const idx = cleanups.indexOf(target);
    if (idx < 0) return;
    cleanups.splice(idx, 1);
    if (runtimeMetrics.enabled && runtimeMetrics.activeCleanups > 0) {
      runtimeMetrics.activeCleanups--;
    }
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (runtimeMetrics.enabled && runtimeMetrics.activeOwners > 0) {
      runtimeMetrics.activeOwners--;
    }
    if (this.parent) {
      this.parent.childOwners?.delete(this);
      this.parent = null;
    }
    this.disposeCleanups();
    const childOwners = this.childOwners;
    if (childOwners) {
      this.childOwners = null;
      for (const child of childOwners) {
        child.dispose();
      }
      childOwners.clear();
    }
  }
  // disposeCleanups runs and clears this owner's direct cleanup functions and
  // disposable effects without disposing nested child owners. It is used when
  // a host node is reused by a parent rerender: old prop/event/style bindings
  // are torn down and rebuilt while the node identity and child entries stay.
  disposeCleanups() {
    const cleanups = this.cleanups;
    if (cleanups) {
      this.cleanups = null;
      for (let i = cleanups.length - 1; i >= 0; i--) {
        if (runtimeMetrics.enabled && runtimeMetrics.activeCleanups > 0) {
          runtimeMetrics.activeCleanups--;
        }
        try {
          const item = cleanups[i];
          if (typeof item === "function") item();
          else item.dispose();
        } catch (err) {
          reportError(err);
        }
      }
      cleanups.length = 0;
    }
  }
};
var currentOwner = null;
var rootOwner = new Owner();
function getCurrentOwner() {
  return currentOwner;
}
function setCurrentOwner(owner) {
  currentOwner = owner;
}
function onCleanup(fn) {
  if (typeof fn !== "function") return;
  (currentOwner || rootOwner).addCleanup(fn);
}
var SignalImpl = class {
  value;
  subs = /* @__PURE__ */ new Set();
  equals;
  constructor(value, equals) {
    this.value = value;
    this.equals = equals || Object.is;
    if (runtimeMetrics.enabled) runtimeMetrics.signalsCreated++;
  }
  get() {
    if (capturing) {
      if (captureDeps === null) captureDeps = /* @__PURE__ */ new Set();
      captureDeps.add(this);
      return this.value;
    }
    if (currentComputation) {
      currentComputation.deps.add(this);
      this.subs.add(currentComputation);
    }
    return this.value;
  }
  peek() {
    return this.value;
  }
  set(v) {
    if (this.equals(this.value, v)) return;
    this.value = v;
    this.notifySubscribers();
  }
  update(fn) {
    this.set(fn(this.value));
  }
  notifySubscribers() {
    for (const sub of this.subs) {
      sub.schedule();
    }
    scheduleFlush();
  }
  /** Internal write used by memos. */
  writeMemo(v) {
    if (this.equals(this.value, v)) return;
    this.value = v;
    this.notifySubscribers();
  }
};
function signal(initial, opts) {
  return new SignalImpl(initial, opts && opts.equals);
}
var currentComputation = null;
var capturing = false;
var captureDeps = null;
function withCapture(read) {
  const prevCapturing = capturing;
  const prevDeps = captureDeps;
  capturing = true;
  captureDeps = null;
  try {
    const value = read();
    return { value, deps: captureDeps };
  } finally {
    capturing = prevCapturing;
    captureDeps = prevDeps;
  }
}
function captureValue(getter) {
  return withCapture(getter);
}
function captureText(getter) {
  return withCapture(() => normalizeText(getter()));
}
var dirty = /* @__PURE__ */ new Set();
var microtaskQueued = false;
var batchDepth = 0;
var Effect = class {
  deps;
  owner;
  runOwner = null;
  disposed = false;
  queued = false;
  fn;
  // Simple effects run pure getter/updater bodies that never register
  // cleanups or child owners, so they skip allocating a per-run Owner.
  simple;
  constructor(fn, owner, simple = false, deps) {
    this.fn = fn;
    this.owner = owner;
    this.simple = simple;
    this.deps = deps || /* @__PURE__ */ new Set();
    if (runtimeMetrics.enabled) {
      runtimeMetrics.effectsCreated++;
      runtimeMetrics.activeEffects++;
    }
    owner.addDisposable(this);
  }
  schedule() {
    if (this.disposed || this.queued) return;
    this.queued = true;
    dirty.add(this);
    if (batchDepth === 0) scheduleFlush();
  }
  run() {
    if (this.disposed || this.owner.disposed) return;
    if (!this.simple && this.runOwner) this.runOwner.dispose();
    if (!this.simple) this.runOwner = new Owner(this.owner);
    for (const dep of this.deps) dep.subs.delete(this);
    this.deps.clear();
    const prevComp = currentComputation;
    const prevOwner = currentOwner;
    currentComputation = this;
    currentOwner = this.simple ? this.owner : this.runOwner;
    try {
      this.fn();
    } catch (err) {
      reportError(err);
    } finally {
      currentComputation = prevComp;
      currentOwner = prevOwner;
    }
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.owner.removeDisposable(this);
    if (runtimeMetrics.enabled && runtimeMetrics.activeEffects > 0) {
      runtimeMetrics.activeEffects--;
    }
    dirty.delete(this);
    for (const dep of this.deps) dep.subs.delete(this);
    this.deps.clear();
    if (this.runOwner) {
      this.runOwner.dispose();
      this.runOwner = null;
    }
  }
};
function effect(fn) {
  const eff = new Effect(fn, currentOwner || rootOwner);
  eff.run();
}
function createOwnedEffect(owner, fn, simple = false) {
  const prevOwner = currentOwner;
  currentOwner = owner;
  try {
    const eff = new Effect(fn, owner, simple);
    eff.run();
    return eff;
  } finally {
    currentOwner = prevOwner;
  }
}
function createSeededEffect(owner, fn, deps) {
  const eff = new Effect(fn, owner, true, deps);
  for (const dep of deps) {
    dep.subs.add(eff);
  }
  return eff;
}
function memo(fn) {
  const sig = new SignalImpl(void 0);
  let initialized = false;
  const eff = new Effect(() => {
    const v = fn();
    if (!initialized) {
      initialized = true;
      sig.value = v;
    } else {
      sig.writeMemo(v);
    }
  }, currentOwner || rootOwner);
  eff.run();
  return () => sig.get();
}
function batch(fn) {
  batchDepth++;
  try {
    return fn();
  } finally {
    batchDepth--;
    if (batchDepth === 0) scheduleFlush();
  }
}
function scheduleFlush() {
  if (batchDepth > 0 || microtaskQueued) return;
  if (dirty.size === 0 && !hasPendingOps()) return;
  microtaskQueued = true;
  queueMicrotask(runFlush);
}
function runFlush() {
  microtaskQueued = false;
  let guard = 0;
  while (dirty.size > 0) {
    const list = Array.from(dirty);
    dirty.clear();
    for (const eff of list) {
      eff.queued = false;
      eff.run();
    }
    if (++guard > 1e3) {
      reportError(new Error("reactive update loop detected"));
      break;
    }
  }
  flushOps();
}
function flushDirtyEffectsForTests() {
  while (dirty.size > 0) {
    const list = Array.from(dirty);
    dirty.clear();
    for (const eff of list) {
      eff.queued = false;
      eff.run();
    }
  }
}

// packages/core/src/context.ts
var providerContexts = /* @__PURE__ */ new WeakMap();
var ownerContexts = /* @__PURE__ */ new WeakMap();
function createContext(defaultValue) {
  const ctx = {
    defaultValue,
    Provider: null
  };
  const provider = (props = {}) => ({
    kind: "context",
    context: ctx,
    value: props.value,
    children: props.children,
    key: props.key
  });
  providerContexts.set(provider, ctx);
  ctx.Provider = provider;
  return ctx;
}
function contextForProvider(type) {
  if (typeof type !== "function") return null;
  return providerContexts.get(type) || null;
}
function setOwnerContext(owner, ctx, value) {
  let map = ownerContexts.get(owner);
  if (!map) {
    map = /* @__PURE__ */ new Map();
    ownerContexts.set(owner, map);
  }
  map.set(ctx, value);
}
function lookupContext(ctx) {
  let owner = getCurrentOwner();
  while (owner) {
    const map = ownerContexts.get(owner);
    if (map && map.has(ctx)) return map.get(ctx);
    owner = owner.parent;
  }
  return ctx.defaultValue;
}
function useContext(ctx) {
  return lookupContext(ctx);
}
function isReactiveContextValue(value) {
  return typeof value === "function" || isSignalLike(value);
}
function resolveContextValue(value) {
  if (typeof value === "function") return value();
  if (isSignalLike(value)) return value.get();
  return value;
}

// packages/core/src/components/controlflow.ts
function Show(props = {}) {
  return {
    kind: "show",
    when: props.when,
    children: props.children,
    fallback: props.fallback !== void 0 ? props.fallback : props.otherwise
  };
}
function For(props = {}) {
  return {
    kind: "for",
    each: props.each,
    key: props.key,
    render: props.children !== void 0 ? props.children : props.render
  };
}
function Dynamic(props = {}) {
  return {
    kind: "dynamic",
    component: props.component,
    props: props.props !== void 0 ? props.props : props
  };
}
function FragmentComponent(props = {}) {
  return { kind: "fragment", children: props.children };
}

// packages/core/src/store.ts
import * as bridge from "__mygo_bridge";
var registry = /* @__PURE__ */ new Map();
var syncSuspended = false;
var dirtyKeys = /* @__PURE__ */ new Set();
var pendingDeletes = /* @__PURE__ */ new Set();
var txnSnapshot = null;
function safeJSON(value) {
  try {
    return JSON.stringify(value);
  } catch (_) {
    return "";
  }
}
function bridgeSnapshot() {
  try {
    const raw = typeof bridge.storeSnapshot === "function" ? bridge.storeSnapshot() : "";
    if (!raw || typeof raw !== "string") return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_) {
    return {};
  }
}
function bridgeContext() {
  try {
    const raw = typeof bridge.storeContext === "function" ? bridge.storeContext() : "";
    if (raw && typeof raw === "string") {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return { mode: String(parsed.mode || "load"), generation: Number(parsed.generation) || 1 };
      }
    }
  } catch (_) {
  }
  return { mode: "load", generation: 1 };
}
function reportDiagnostic(key, reason) {
  try {
    if (typeof bridge.storeDiagnostic === "function") {
      bridge.storeDiagnostic(key, reason);
    }
  } catch (_) {
  }
}
function entryJSON(rec) {
  return safeJSON({ version: rec.version, value: rec.sig.peek() });
}
function syncRecord(rec) {
  if (syncSuspended) {
    pendingDeletes.delete(rec.key);
    dirtyKeys.add(rec.key);
    return;
  }
  const json = entryJSON(rec);
  if (json === "" || json === rec.syncedJSON) return;
  rec.syncedJSON = json;
  try {
    if (typeof bridge.storeSet === "function") {
      bridge.storeSet(rec.key, { version: rec.version, value: rec.sig.peek() });
    }
  } catch (_) {
  }
}
function deletePersistedRecord(rec) {
  if (syncSuspended) {
    pendingDeletes.add(rec.key);
    dirtyKeys.delete(rec.key);
    return;
  }
  rec.syncedJSON = "";
  dirtyKeys.delete(rec.key);
  pendingDeletes.delete(rec.key);
  try {
    if (typeof bridge.storeDelete === "function") {
      bridge.storeDelete(rec.key);
    }
  } catch (_) {
  }
}
function resetRecord(rec) {
  const next = initialValue(rec, rec.key);
  if (!Object.is(rec.sig.peek(), next)) {
    rec.sig.set(next);
    notify(rec, next);
  }
  deletePersistedRecord(rec);
}
function notify(rec, value) {
  if (rec.listeners.size === 0) return;
  for (const fn of Array.from(rec.listeners)) {
    try {
      fn(value);
    } catch (_) {
    }
  }
}
function initialValue(rec, key) {
  try {
    return rec.initial();
  } catch (err) {
    reportDiagnostic(key, "initializer threw: " + String(err));
    throw err;
  }
}
function resolveStoredValue(key, initial, version, migrate, stored, resetByReload) {
  if (stored === void 0 || stored === null || typeof stored !== "object") {
    return { value: initialValue({ initial }, key), storedJSON: "" };
  }
  const storedJSON = safeJSON({ version: stored.version, value: stored.value });
  if (resetByReload) {
    return { value: initialValue({ initial }, key), storedJSON: "" };
  }
  const fromVersion = Number(stored.version) || 0;
  if (fromVersion !== version) {
    if (typeof migrate === "function") {
      try {
        return { value: migrate(stored.value, fromVersion, version), storedJSON: "" };
      } catch (err) {
        reportDiagnostic(key, "migration failed from v" + fromVersion + " to v" + version + ": " + String(err));
        return { value: initialValue({ initial }, key), storedJSON: "" };
      }
    }
    reportDiagnostic(key, "version mismatch stored v" + fromVersion + " != v" + version + "; reset to initial");
    return { value: initialValue({ initial }, key), storedJSON: "" };
  }
  return { value: stored.value, storedJSON };
}
function makeHandle(rec) {
  return {
    get key() {
      return rec.key;
    },
    get version() {
      return rec.version;
    },
    get: () => rec.sig.get(),
    peek: () => rec.sig.peek(),
    set: (value) => {
      const next = typeof value === "function" ? value(rec.sig.peek()) : value;
      if (Object.is(rec.sig.peek(), next)) return;
      rec.sig.set(next);
      notify(rec, next);
      syncRecord(rec);
    },
    update: (fn) => {
      const next = fn(rec.sig.peek());
      if (Object.is(rec.sig.peek(), next)) return;
      rec.sig.set(next);
      notify(rec, next);
      syncRecord(rec);
    },
    reset: () => {
      resetRecord(rec);
    },
    subscribe: (fn) => {
      if (typeof fn !== "function") return () => {
      };
      rec.listeners.add(fn);
      return () => rec.listeners.delete(fn);
    }
  };
}
function getOrCreateHandle(rec) {
  if (rec.handle === null) {
    rec.handle = makeHandle(rec);
  }
  return rec.handle;
}
function normalizeOptions(options, version) {
  const v = version !== void 0 ? version : options && options.version !== void 0 ? options.version : 1;
  const resetOn = options && options.resetOn ? options.resetOn : "never";
  if (resetOn !== "hmr" && resetOn !== "reload" && resetOn !== "never") {
    throw new Error("createStore: invalid resetOn " + String(resetOn));
  }
  return {
    version: Math.max(1, Math.floor(Number(v) || 1)),
    migrate: options ? options.migrate : void 0,
    resetOn
  };
}
function createStore(key, initial, options) {
  const storeKey = String(key || "");
  if (!storeKey) throw new Error("createStore: key must be a non-empty string");
  const opts = normalizeOptions(options);
  const initialFn = typeof initial === "function" ? initial : () => initial;
  let rec = registry.get(storeKey);
  if (rec) {
    if (rec.version !== opts.version || rec.resetOn !== opts.resetOn) {
      const stored2 = { version: rec.version, value: rec.sig.peek() };
      const resolved2 = resolveStoredValue(
        storeKey,
        initialFn,
        opts.version,
        opts.migrate,
        stored2,
        false
      );
      rec.version = opts.version;
      rec.resetOn = opts.resetOn;
      rec.initial = initialFn;
      rec.migrate = opts.migrate;
      if (!Object.is(rec.sig.peek(), resolved2.value)) {
        rec.sig.set(resolved2.value);
        notify(rec, resolved2.value);
      }
      rec.syncedJSON = resolved2.storedJSON;
      syncRecord(rec);
    }
    return getOrCreateHandle(rec);
  }
  const ctx = bridgeContext();
  const snapshot = bridgeSnapshot();
  const stored = snapshot[storeKey];
  const resetByReload = ctx.mode === "reload" && opts.resetOn === "reload";
  const resolved = resolveStoredValue(
    storeKey,
    initialFn,
    opts.version,
    opts.migrate,
    stored,
    resetByReload
  );
  rec = {
    key: storeKey,
    version: opts.version,
    resetOn: opts.resetOn,
    initial: initialFn,
    migrate: opts.migrate,
    sig: signal(resolved.value),
    listeners: /* @__PURE__ */ new Set(),
    syncedJSON: resolved.storedJSON,
    handle: null
  };
  registry.set(storeKey, rec);
  syncRecord(rec);
  return getOrCreateHandle(rec);
}
function resetStore(key) {
  const rec = registry.get(String(key));
  if (!rec) return false;
  resetRecord(rec);
  return true;
}
function resetAllStores() {
  for (const rec of registry.values()) {
    resetRecord(rec);
  }
}
function listStores() {
  return Array.from(registry.keys()).sort();
}
function getRegisteredStore(key) {
  const rec = registry.get(String(key));
  return rec ? getOrCreateHandle(rec) : void 0;
}
var currentScope = null;
function getCurrentProviderScope() {
  return currentScope;
}
function setCurrentProviderScope(scope) {
  const prev = currentScope;
  currentScope = scope;
  return prev;
}
function createProviderScope(parent, stores) {
  return { parent, stores };
}
function lookupStoreInScope(key) {
  for (let scope = currentScope; scope; scope = scope.parent) {
    const hit = scope.stores.get(key);
    if (hit) return hit;
  }
  return getRegisteredStore(key);
}
function StoreProvider(props = {}) {
  return {
    kind: "provider",
    store: props.store,
    stores: props.stores,
    children: props.children,
    key: props.key
  };
}
function useStore(arg) {
  if (arg && typeof arg === "object" && typeof arg.get === "function") {
    return arg;
  }
  if (typeof arg === "string") {
    return lookupStoreInScope(arg);
  }
  return void 0;
}
function beginStoreTransaction() {
  txnSnapshot = /* @__PURE__ */ new Map();
  for (const [key, rec] of registry) {
    txnSnapshot.set(key, {
      rec,
      value: rec.sig.peek(),
      version: rec.version,
      resetOn: rec.resetOn,
      initial: rec.initial,
      migrate: rec.migrate,
      syncedJSON: rec.syncedJSON
    });
  }
  syncSuspended = true;
  dirtyKeys.clear();
  pendingDeletes.clear();
}
function abortStoreTransaction() {
  const snap = txnSnapshot;
  txnSnapshot = null;
  syncSuspended = false;
  dirtyKeys.clear();
  pendingDeletes.clear();
  if (!snap) return;
  for (const key of Array.from(registry.keys())) {
    if (!snap.has(key)) registry.delete(key);
  }
  for (const [key, s] of snap) {
    registry.set(key, s.rec);
    s.rec.version = s.version;
    s.rec.resetOn = s.resetOn;
    s.rec.initial = s.initial;
    s.rec.migrate = s.migrate;
    s.rec.syncedJSON = s.syncedJSON;
    if (!Object.is(s.rec.sig.peek(), s.value)) {
      s.rec.sig.set(s.value);
    }
  }
}
function commitStoreTransaction(resetOnHMR) {
  txnSnapshot = null;
  syncSuspended = false;
  try {
    if (resetOnHMR) {
      for (const rec of registry.values()) {
        if (rec.resetOn !== "hmr") continue;
        try {
          const next = rec.initial();
          if (!Object.is(rec.sig.peek(), next)) {
            rec.sig.set(next);
          }
          notify(rec, next);
          deletePersistedRecord(rec);
        } catch (err) {
          reportDiagnostic(rec.key, "resetOn hmr initializer threw: " + String(err));
          reportError(err);
        }
      }
    }
    const deletes = Array.from(pendingDeletes);
    pendingDeletes.clear();
    for (const key of deletes) {
      const rec = registry.get(key);
      if (rec) deletePersistedRecord(rec);
    }
    const keys = Array.from(dirtyKeys);
    dirtyKeys.clear();
    for (const key of keys) {
      if (deletes.indexOf(key) >= 0) continue;
      const rec = registry.get(key);
      if (rec) syncRecord(rec);
    }
  } finally {
    txnSnapshot = null;
    syncSuspended = false;
    dirtyKeys.clear();
    pendingDeletes.clear();
  }
}
function storeRegistrySnapshot() {
  return Array.from(registry.values()).map((rec) => ({
    key: rec.key,
    version: rec.version,
    resetOn: rec.resetOn
  }));
}
function __mygo_store_apply(key, entryJSON2) {
  const storeKey = String(key || "");
  if (!storeKey) return;
  let entry = null;
  try {
    entry = typeof entryJSON2 === "string" ? JSON.parse(entryJSON2) : entryJSON2 && typeof entryJSON2 === "object" ? entryJSON2 : null;
  } catch (_) {
    return;
  }
  if (!entry || typeof entry !== "object") return;
  if (entry.deleted === true) {
    const rec2 = registry.get(storeKey);
    if (rec2) resetRecord(rec2);
    return;
  }
  const rec = registry.get(storeKey);
  if (!rec) {
    return;
  }
  const version = Math.max(1, Math.floor(Number(entry.version) || rec.version));
  let next = entry.value;
  if (version !== rec.version) {
    if (typeof rec.migrate === "function") {
      try {
        next = rec.migrate(next, version, rec.version);
      } catch (err) {
        reportDiagnostic(storeKey, "migration failed from v" + version + " to v" + rec.version + ": " + String(err));
        next = rec.initial();
      }
    } else {
      reportDiagnostic(storeKey, "version mismatch stored v" + version + " != v" + rec.version + "; reset to initial");
      next = rec.initial();
    }
  }
  const changed = !Object.is(rec.sig.peek(), next);
  if (changed) {
    rec.sig.set(next);
    notify(rec, next);
  }
  const json = safeJSON({ version: rec.version, value: next });
  if (changed && json !== rec.syncedJSON) {
    syncRecord(rec);
  } else {
    rec.syncedJSON = json;
  }
}
function __mygo_store_reset(key) {
  resetStore(String(key || ""));
}

// packages/core/src/jsx.ts
function host(type, props) {
  return { kind: "host", type, props: props || {} };
}
function jsx(type, props, key) {
  if (type === Fragment) {
    return { kind: "fragment", children: props ? props.children : null, key };
  }
  if (type === Show) {
    const p = props || {};
    return {
      kind: "show",
      when: p.when,
      children: p.children,
      fallback: p.fallback !== void 0 ? p.fallback : p.otherwise,
      key
    };
  }
  if (type === For) {
    const p = props || {};
    let rowKey = p.key;
    if (rowKey === void 0 && key !== void 0) rowKey = key;
    return {
      kind: "for",
      each: p.each,
      key: rowKey,
      render: p.children !== void 0 ? p.children : p.render
    };
  }
  if (type === Dynamic) {
    const p = props || {};
    return {
      kind: "dynamic",
      component: p.component,
      props: p.props !== void 0 ? p.props : p,
      key
    };
  }
  if (type === StoreProvider) {
    return StoreProvider({ ...props || {}, key });
  }
  const ctx = contextForProvider(type);
  if (ctx) {
    const p = props || {};
    return {
      kind: "context",
      context: ctx,
      value: p.value,
      children: p.children,
      key: key !== void 0 ? key : p.key
    };
  }
  if (typeof type === "function") {
    return { kind: "component", component: type, props: props || {}, key };
  }
  if (typeof type === "string") {
    return { kind: "host", type, props: props || {}, key };
  }
  throw new Error("mygo-tsx: invalid JSX element type: " + String(type));
}
var jsxs = jsx;
var jsxDEV = jsx;
function widget(type) {
  const name = String(type);
  return function customWidget(props = {}) {
    return host(name, { ...props });
  };
}

// packages/core/src/components/basic.ts
function Box(props = {}) {
  return host("Box", props);
}
function Column(props = {}) {
  return host("Column", props);
}
function Row(props = {}) {
  return host("Row", props);
}
function TitleBar(props = {}) {
  return host("TitleBar", props);
}
function Grid(props = {}) {
  return host("Grid", { ...props });
}
function Split(props = {}) {
  return host("Split", { ...props });
}
function ButtonBase(props = {}) {
  return host("ButtonBase", { ...props });
}
function Icon(props = {}) {
  return host("Icon", { ...props });
}
function Image(props = {}) {
  return host("Image", { ...props });
}
function Badge(props = {}) {
  const p = { ...props };
  if (p.text === void 0) p.text = toTextProp(p.children);
  delete p.children;
  return host("Badge", p);
}
function Spinner(props = {}) {
  const p = { ...props };
  delete p.children;
  return host("Spinner", p);
}
function Divider(props = {}) {
  return host("Divider", { ...props });
}
function Progress(props = {}) {
  return host("Progress", { ...props });
}
function Text(props = {}) {
  const p = { ...props };
  if (p.text === void 0) p.text = toTextProp(p.children);
  delete p.children;
  return host("Text", p);
}
function Button(props = {}) {
  const p = { ...props };
  if (p.text === void 0) p.text = toTextProp(p.children);
  delete p.children;
  return host("Button", p);
}
function unwrapSignalValue(p) {
  if (p.value && typeof p.value === "object" && typeof p.value.get === "function") {
    const sig = p.value;
    p.value = () => sig.get();
  }
}
function Input(props = {}) {
  const p = { ...props };
  unwrapSignalValue(p);
  delete p.children;
  return host("Input", p);
}
function OneTimeCodeInput(props = {}) {
  const p = { ...props };
  unwrapSignalValue(p);
  delete p.children;
  return host("OneTimeCodeInput", p);
}

// packages/core/src/scroll.ts
function finiteNumber(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function parseOffset(v) {
  if (!v || typeof v !== "object") return null;
  const x = v.x;
  const y = v.y;
  if (!finiteNumber(x) || !finiteNumber(y)) return null;
  return { x, y };
}
function parseSize(v) {
  if (!v || typeof v !== "object") return null;
  const width = v.width;
  const height = v.height;
  if (!finiteNumber(width) || !finiteNumber(height)) return null;
  return { width, height };
}
function parseEdges(v) {
  if (!v || typeof v !== "object") return null;
  const top = v.top === true;
  const bottom = v.bottom === true;
  const left = v.left === true;
  const right = v.right === true;
  const atStart = typeof v.atStart === "boolean" ? v.atStart : !top && !left;
  const atEnd = typeof v.atEnd === "boolean" ? v.atEnd : !bottom && !right;
  return { top, bottom, left, right, atStart, atEnd };
}
function parseBridgeScrollMetrics(raw) {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || v.valid !== true) return null;
    const offset = parseOffset(v.offset);
    const viewport = parseSize(v.viewport);
    const content = parseSize(v.content);
    const edges = parseEdges(v.edges);
    const maxOffset = parseOffset(v.maxOffset) || { x: 0, y: 0 };
    if (!offset || !viewport || !content || !edges) return null;
    return {
      offset,
      maxOffset,
      viewport,
      content,
      edges,
      scrolling: v.scrolling === true
    };
  } catch (_) {
    return null;
  }
}
function sameScrollOffset(a, b) {
  return !!a && !!b && a.x === b.x && a.y === b.y;
}
function sameScrollSize(a, b) {
  return !!a && !!b && a.width === b.width && a.height === b.height;
}
function sameScrollEdges(a, b) {
  return !!a && !!b && a.top === b.top && a.bottom === b.bottom && a.left === b.left && a.right === b.right && a.atStart === b.atStart && a.atEnd === b.atEnd;
}

// packages/core/src/components/scroll.ts
function takeSignal(p, key) {
  const v = p[key];
  delete p[key];
  return isSignalLike(v) ? v : null;
}
function ScrollView(props = {}) {
  const p = { ...props };
  const offsetSig = takeSignal(p, "scrollOffset");
  const viewportSig = takeSignal(p, "viewportSize");
  const contentSig = takeSignal(p, "contentSize");
  const edgesSig = takeSignal(p, "edges");
  if (offsetSig || viewportSig || contentSig || edgesSig) {
    const userHandler = typeof p.onScrollMetrics === "function" ? p.onScrollMetrics : null;
    p.onScrollMetrics = (event) => {
      if (event && typeof event === "object") {
        if (offsetSig && event.offset && !sameScrollOffset(offsetSig.get(), event.offset)) {
          offsetSig.set({ x: event.offset.x, y: event.offset.y });
        }
        if (viewportSig && event.viewport && !sameScrollSize(viewportSig.get(), event.viewport)) {
          viewportSig.set({ width: event.viewport.width, height: event.viewport.height });
        }
        if (contentSig && event.content && !sameScrollSize(contentSig.get(), event.content)) {
          contentSig.set({ width: event.content.width, height: event.content.height });
        }
        if (edgesSig && event.edges && !sameScrollEdges(edgesSig.get(), event.edges)) {
          edgesSig.set({
            top: event.edges.top,
            bottom: event.edges.bottom,
            left: event.edges.left,
            right: event.edges.right,
            atStart: event.edges.atStart,
            atEnd: event.edges.atEnd
          });
        }
      }
      if (userHandler) userHandler(event);
    };
  }
  return host("ScrollView", p);
}

// packages/core/src/components/controls.ts
function Tabs(props = {}) {
  return host("Tabs", { ...props });
}
function TabsBase(props = {}) {
  return host("TabsBase", { ...props });
}
function Sidebar(props = {}) {
  return host("Sidebar", { ...props });
}
function List(props = {}) {
  return host("List", { ...props });
}
function Table(props = {}) {
  return host("Table", { ...props });
}
function Tree(props = {}) {
  return host("Tree", { ...props });
}
function Select(props = {}) {
  return host("Select", { ...props });
}
function ComboboxBase(props = {}) {
  return host("ComboboxBase", { ...props });
}
function Toggle(props = {}) {
  const p = { ...props };
  if (p.checked === void 0 && p.value !== void 0) p.checked = p.value;
  delete p.children;
  return host("Toggle", p);
}
function Checkbox(props = {}) {
  const p = { ...props };
  if (p.checked === void 0 && p.value !== void 0) p.checked = p.value;
  delete p.children;
  return host("Checkbox", p);
}
function Switch(props = {}) {
  const p = { ...props };
  if (p.checked === void 0 && p.value !== void 0) p.checked = p.value;
  delete p.children;
  return host("Switch", p);
}
function CheckboxBase(props = {}) {
  const p = { ...props };
  if (p.checked === void 0 && p.value !== void 0) p.checked = p.value;
  return host("CheckboxBase", p);
}
function SwitchBase(props = {}) {
  const p = { ...props };
  if (p.checked === void 0 && p.value !== void 0) p.checked = p.value;
  return host("SwitchBase", p);
}
function ToggleBase(props = {}) {
  const p = { ...props };
  if (p.checked === void 0 && p.value !== void 0) p.checked = p.value;
  return host("ToggleBase", p);
}
function RadioGroup(props = {}) {
  return host("RadioGroup", { ...props });
}
function RadioBase(props = {}) {
  return host("RadioBase", { ...props });
}
function Slider(props = {}) {
  return host("Slider", { ...props });
}
function RangeSlider(props = {}) {
  return host("RangeSlider", { ...props });
}

// packages/core/src/components/overlays.ts
function PopoverBase(props = {}) {
  return host("PopoverBase", { ...props });
}
function DialogBase(props = {}) {
  return host("DialogBase", { ...props });
}
function Popover(props = {}) {
  return host("Popover", { ...props });
}
function Dialog(props = {}) {
  return host("Dialog", { ...props });
}
function Menu(props = {}) {
  return host("Menu", { ...props });
}
function Toast(props = {}) {
  return host("Toast", { ...props });
}
function Shortcut(props = {}) {
  return host("Shortcut", { ...props });
}

// packages/core/src/components/overlay.ts
function readBool(v) {
  if (typeof v === "function") return Boolean(v());
  if (v && typeof v === "object" && typeof v.get === "function") return Boolean(v.get());
  return Boolean(v);
}
function isDescriptor(v) {
  if (Array.isArray(v)) {
    return v.some((item) => !!item && typeof item === "object" && typeof item.kind === "string");
  }
  return !!v && typeof v === "object" && typeof v.kind === "string";
}
function setUserRef(ref2, value) {
  if (!ref2) return;
  try {
    if (typeof ref2 === "function") {
      ref2(value);
    } else if (typeof ref2 === "object") {
      ref2.current = value;
    }
  } catch (_) {
  }
}
function makeOverlayHandle(node, methods) {
  if (!node) return null;
  return {
    id: node.id,
    focus: (opts) => node.focus(opts),
    setChanged: () => node.setChanged(),
    bounds: () => node.bounds(),
    scrollIntoView: (opts) => node.scrollIntoView(opts),
    open: methods.open,
    close: methods.close,
    toggle: methods.toggle,
    isOpen: methods.isOpen
  };
}
function Overlay(props = {}) {
  const p = props || {};
  const controlled = p.open !== void 0;
  const state = signal(Boolean(p.defaultOpen));
  const current = () => controlled ? readBool(p.open) : state.get();
  const notify2 = (next, source) => {
    if (!controlled) state.set(next);
    const ev = source && typeof source === "object" ? { ...source, type: "change", value: next } : { type: "change", target: 0, value: next };
    if (typeof p.onChange === "function") p.onChange(ev);
    if (typeof p.onOpenChange === "function") p.onOpenChange(next);
  };
  const methods = {
    open: () => notify2(true),
    close: () => notify2(false),
    toggle: () => notify2(!current()),
    isOpen: () => current()
  };
  const rest = { ...p };
  delete rest.trigger;
  delete rest.defaultOpen;
  delete rest.onOpenChange;
  delete rest.ref;
  let trigger = p.trigger;
  if (trigger === void 0 && isDescriptor(p.anchor)) {
    trigger = p.anchor;
    delete rest.anchor;
  }
  rest.open = current;
  rest.onChange = (e) => notify2(Boolean(e && e.value), e);
  if (p.ref !== void 0) {
    let last = null;
    rest.ref = (node) => {
      if (node) {
        last = makeOverlayHandle(node, methods);
        setUserRef(p.ref, last);
      } else {
        if (last) setUserRef(p.ref, null);
        last = null;
      }
    };
  }
  const slotChildren = [];
  if (trigger !== void 0 && trigger !== null) {
    slotChildren.push(host("OverlayTrigger", { children: trigger }));
  }
  if (p.children !== void 0) slotChildren.push(p.children);
  if (slotChildren.length > 0) rest.children = slotChildren;
  else delete rest.children;
  return host("Overlay", rest);
}
function Popup(props = {}) {
  return Overlay(props);
}

// packages/core/src/components/portal.ts
function readBool2(v) {
  if (typeof v === "function") return Boolean(v());
  if (v && typeof v === "object" && typeof v.get === "function") return Boolean(v.get());
  return Boolean(v);
}
function setUserRef2(ref2, value) {
  if (!ref2) return;
  try {
    if (typeof ref2 === "function") ref2(value);
    else if (typeof ref2 === "object") ref2.current = value;
  } catch (_) {
  }
}
function makePortalHandle(node, methods) {
  if (!node) return null;
  return {
    id: node.id,
    focus: (opts) => node.focus(opts),
    setChanged: () => node.setChanged(),
    bounds: () => node.bounds(),
    scrollIntoView: (opts) => node.scrollIntoView(opts),
    scrollTo: (opts) => node.scrollTo(opts),
    scrollBy: (opts) => node.scrollBy(opts),
    getScrollMetrics: () => node.getScrollMetrics(),
    open: methods.open,
    close: methods.close,
    toggle: methods.toggle,
    isOpen: methods.isOpen
  };
}
function Portal(props = {}) {
  const p = props || {};
  const controlled = p.open !== void 0;
  const state = signal(p.defaultOpen === void 0 ? true : Boolean(p.defaultOpen));
  const current = () => controlled ? readBool2(p.open) : state.get();
  const notify2 = (next, source) => {
    if (!controlled) state.set(next);
    const ev = source && typeof source === "object" ? { ...source, type: "change", value: next } : { type: "change", target: 0, value: next };
    if (typeof p.onChange === "function") p.onChange(ev);
    if (typeof p.onOpenChange === "function") p.onOpenChange(next);
  };
  const methods = {
    open: () => notify2(true),
    close: () => notify2(false),
    toggle: () => notify2(!current()),
    isOpen: () => current()
  };
  const rest = { ...p };
  delete rest.defaultOpen;
  delete rest.onOpenChange;
  delete rest.ref;
  rest.open = current;
  rest.onChange = (e) => notify2(Boolean(e && e.value), e);
  if (p.ref !== void 0) {
    let last = null;
    rest.ref = (node) => {
      if (node) {
        last = makePortalHandle(node, methods);
        setUserRef2(p.ref, last);
      } else {
        if (last) setUserRef2(p.ref, null);
        last = null;
      }
    };
  }
  return host("Portal", rest);
}

// packages/core/src/components/presence.ts
function Presence(props = {}) {
  return host("Presence", { ...props || {} });
}

// packages/core/src/theme-context.ts
var ThemeContext = createContext(null);
var scopeParents = /* @__PURE__ */ new WeakMap();
var scopeTokenReaders = /* @__PURE__ */ new WeakMap();
function readReactive(value) {
  if (value === void 0 || value === null) return void 0;
  if (typeof value === "function") return value();
  if (isSignalLike(value)) return value.get();
  if (typeof value === "object" && typeof value.get === "function") return value.get();
  return value;
}
function readMap(value) {
  const resolved = readReactive(value);
  if (!resolved || typeof resolved !== "object" || Array.isArray(resolved)) return void 0;
  return resolved;
}
function resolveTokenValue(value) {
  if (typeof value === "function") return value();
  if (value && typeof value === "object" && typeof value.get === "function" && typeof value.set === "function") {
    return value.get();
  }
  return value;
}
function createTokensProxy(scope) {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return void 0;
        return scope.token(prop);
      },
      has(_target, prop) {
        if (typeof prop !== "string") return false;
        return scope.token(prop) !== void 0;
      },
      ownKeys() {
        const keys = /* @__PURE__ */ new Set();
        const seen = /* @__PURE__ */ new Set();
        for (let cur = scope; cur && !seen.has(cur); cur = scopeParents.get(cur) || null) {
          seen.add(cur);
          const reader = scopeTokenReaders.get(cur);
          const map = reader ? reader() : void 0;
          if (map) for (const key of Object.keys(map)) keys.add(key);
        }
        return Array.from(keys);
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (typeof prop !== "string") return void 0;
        const value = scope.token(prop);
        if (value === void 0) return void 0;
        return { configurable: true, enumerable: true, value, writable: false };
      }
    }
  );
}
function createThemeScope(parent, props) {
  const ownTokens = () => {
    const primary = readMap(props.tokens);
    const extended = readMap(props.extendPalette);
    if (!primary && !extended) return void 0;
    if (!primary) return extended;
    if (!extended) return primary;
    return { ...primary, ...extended };
  };
  const scope = {
    get theme() {
      const mode = readReactive(props.theme);
      if (mode === "light" || mode === "dark") return mode;
      return parent ? parent.theme : "inherit";
    },
    get accent() {
      const value = readReactive(props.accent);
      if (typeof value === "string" && value !== "") return value;
      return parent ? parent.accent : void 0;
    },
    get spacing() {
      const value = readReactive(props.spacing);
      if (typeof value === "number" && Number.isFinite(value)) return value;
      return parent ? parent.spacing : void 0;
    },
    get palette() {
      const own = readMap(props.palette);
      const inherited = parent ? parent.palette : void 0;
      if (!own) return inherited;
      if (!inherited) return own;
      return { ...inherited, ...own };
    },
    tokens: null,
    token(name) {
      const own = ownTokens();
      if (own && Object.prototype.hasOwnProperty.call(own, name)) {
        return resolveTokenValue(own[name]);
      }
      return parent ? parent.token(name) : void 0;
    }
  };
  scopeParents.set(scope, parent);
  scopeTokenReaders.set(scope, ownTokens);
  scope.tokens = createTokensProxy(scope);
  return scope;
}
var defaultScope = createThemeScope(null, {});
function useTheme() {
  return useContext(ThemeContext) || defaultScope;
}
function useTokens() {
  return useTheme().tokens;
}
function useThemeToken(name) {
  return useTheme().token(name);
}

// packages/core/src/components/theme.ts
function ThemeProvider(props = {}) {
  const parent = useContext(ThemeContext);
  const scope = createThemeScope(parent, props);
  const { children, key: _key, ...rest } = props;
  const node = host("ThemeProvider", { ...rest, children });
  return {
    kind: "context",
    context: ThemeContext,
    value: scope,
    children: node,
    key: props.key
  };
}
function ThemeScope(props = {}) {
  return ThemeProvider(props);
}

// packages/core/src/components/graphics.ts
function Svg(props = {}) {
  const p = { ...props };
  if (p.svg === void 0) {
    if (p.content !== void 0) p.svg = p.content;
    else if (p.src !== void 0) p.svg = p.src;
  }
  delete p.content;
  delete p.src;
  delete p.children;
  return host("Svg", p);
}
function Canvas(props = {}) {
  const p = { ...props };
  delete p.children;
  return host("Canvas", p);
}
function ShaderBox(props = {}) {
  const p = { ...props };
  delete p.children;
  return host("ShaderBox", p);
}

// packages/core/src/components/draw.ts
function Draw(props = {}) {
  return host("Draw", { ...props });
}
function DrawOver(props = {}) {
  return host("Draw", { ...props, over: true });
}

// packages/core/src/components/richtext.ts
function readReactive2(value) {
  if (isSignalLike(value)) return value.get();
  if (typeof value === "function") return value();
  return value;
}
function normalizeRichTextRun(run) {
  if (run === null || run === void 0) return { text: "" };
  if (typeof run !== "object") return { text: normalizeText(run) };
  const out = {};
  for (const key of Object.keys(run)) {
    if (key === "onClick" || key === "children" || key === "text" || key === "key") continue;
    const v = run[key];
    if (v === void 0 || typeof v === "function") continue;
    out[key] = v;
  }
  if (run.key !== void 0 && run.key !== null) out.key = run.key;
  out.text = normalizeText(run.text !== void 0 ? run.text : run.children);
  if (typeof run.onClick === "function") out.clickable = true;
  if (typeof run.link === "string" && run.link !== "") {
    out.link = run.link;
    out.clickable = true;
  }
  return out;
}
function normalizeRichTextRuns(value) {
  const arr = readReactive2(value);
  if (!Array.isArray(arr)) return [];
  return arr.map(normalizeRichTextRun);
}
function RichText(props = {}) {
  const p = { ...props };
  delete p.children;
  const getRuns = () => {
    const arr = readReactive2(p.runs);
    return Array.isArray(arr) ? arr : [];
  };
  const onRunClick = (event) => {
    const ev = event && typeof event === "object" ? { ...event } : {};
    const runs = getRuns();
    const idx = typeof ev.index === "number" ? ev.index : -1;
    const run = idx >= 0 && idx < runs.length ? runs[idx] : void 0;
    if (run && typeof run === "object") {
      if (ev.url === void 0 && typeof run.link === "string" && run.link !== "") ev.url = run.link;
      if (ev.text === void 0) ev.text = normalizeText(run.text);
    }
    if (ev.url && typeof p.onLink === "function") p.onLink(ev);
    if (run && typeof run === "object" && typeof run.onClick === "function") run.onClick(ev);
    if (typeof p.onRunClick === "function") p.onRunClick(ev);
  };
  const hostProps = { ...p };
  delete hostProps.onLink;
  delete hostProps.onRunClick;
  hostProps.runs = () => normalizeRichTextRuns(p.runs);
  hostProps.onRunClick = onRunClick;
  return host("RichText", hostProps);
}

// packages/core/src/window.ts
import {
  windowSize as bridgeWindowSize,
  subscribeWindowSize as bridgeSubscribeWindowSize
} from "__mygo_bridge";
var DEFAULT_WINDOW_SIZE = { width: 920, height: 700 };
var windowSizeSignal = null;
function parseHostWindowSize(raw) {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object") return null;
    return {
      width: Number(v.width) || 0,
      height: Number(v.height) || 0,
      ready: Boolean(v.ready)
    };
  } catch (_) {
    return null;
  }
}
function windowSize() {
  if (windowSizeSignal) return windowSizeSignal;
  const sig = new SignalImpl({ ...DEFAULT_WINDOW_SIZE });
  windowSizeSignal = sig;
  try {
    const initial = parseHostWindowSize(bridgeWindowSize());
    if (initial && initial.ready && initial.width > 0 && initial.height > 0) {
      sig.value = { width: initial.width, height: initial.height };
    }
  } catch (err) {
    reportError(err);
  }
  const cbId = registerCallback((payload) => {
    if (!payload || typeof payload !== "object") return;
    const width = Number(payload.width);
    const height = Number(payload.height);
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      sig.set({ width, height });
    }
  });
  try {
    bridgeSubscribeWindowSize(cbId);
  } catch (err) {
    reportError(err);
  }
  return sig;
}

// packages/core/src/frame.ts
import {
  subscribeAfterFrame as bridgeSubscribeAfterFrame,
  unsubscribeAfterFrame as bridgeUnsubscribeAfterFrame
} from "__mygo_bridge";
function afterNextFrame(fn) {
  if (typeof fn !== "function") return () => {
  };
  let active = true;
  let cbId = 0;
  let owner = null;
  let cleanup = null;
  const detachOwner = () => {
    if (owner && cleanup) owner.removeDisposable(cleanup);
    owner = null;
    cleanup = null;
  };
  const cancel = () => {
    if (!active) return;
    active = false;
    detachOwner();
    if (cbId !== 0) {
      unregisterCallback(cbId);
      try {
        bridgeUnsubscribeAfterFrame(cbId);
      } catch (err) {
        reportError(err);
      }
    }
  };
  cbId = registerCallback(() => {
    if (!active) return;
    active = false;
    detachOwner();
    unregisterCallback(cbId);
    try {
      fn();
    } catch (err) {
      reportError(err);
    }
  });
  try {
    bridgeSubscribeAfterFrame(cbId);
  } catch (err) {
    active = false;
    unregisterCallback(cbId);
    reportError(err);
    return () => {
    };
  }
  const current = getCurrentOwner();
  if (current) {
    owner = current;
    cleanup = { dispose: cancel };
    current.addDisposable(cleanup);
  }
  return cancel;
}

// packages/core/src/animated.ts
import {
  createAnimatedNumber as bridgeCreateAnimatedNumber,
  setAnimatedNumberTarget as bridgeSetAnimatedNumberTarget,
  destroyAnimatedNumber as bridgeDestroyAnimatedNumber
} from "__mygo_bridge";
function finiteOrZero(v) {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}
function readTarget(target) {
  if (typeof target === "function") return finiteOrZero(target());
  if (target && typeof target.get === "function") {
    return finiteOrZero(target.get());
  }
  return finiteOrZero(target);
}
function isReactiveTarget(target) {
  return typeof target === "function" || !!target && typeof target.get === "function";
}
function animatedNumber(target, options) {
  if (!isReactiveTarget(target)) {
    return signal(finiteOrZero(target));
  }
  const initial = options && options.initial !== void 0 ? finiteOrZero(options.initial) : readTarget(target);
  const shown = signal(initial);
  let active = true;
  let live = false;
  let lastTarget = initial;
  const cbId = registerCallback((payload) => {
    if (!active || !payload || typeof payload !== "object") return;
    if (typeof payload.value !== "number" || !Number.isFinite(payload.value)) return;
    shown.set(payload.value);
  });
  try {
    bridgeCreateAnimatedNumber(cbId, initial, options && options.animation !== void 0 ? options.animation : null);
    live = true;
  } catch (err) {
    reportError(err);
  }
  effect(() => {
    const next = readTarget(target);
    if (next === lastTarget) return;
    lastTarget = next;
    if (!live || !active) return;
    try {
      bridgeSetAnimatedNumberTarget(cbId, next);
    } catch (err) {
      reportError(err);
    }
  });
  onCleanup(() => {
    if (!active) return;
    active = false;
    if (live) {
      live = false;
      try {
        bridgeDestroyAnimatedNumber(cbId);
      } catch (err) {
        reportError(err);
      }
    }
    unregisterCallback(cbId);
  });
  return shown;
}

// packages/core/src/host.ts
import {
  hostCapabilities as bridgeHostCapabilities,
  hostWindowState as bridgeHostWindowState,
  hostSubscribeWindowState as bridgeHostSubscribeWindowState,
  hostSubscribeFileDrop as bridgeHostSubscribeFileDrop,
  hostUnsubscribeFileDrop as bridgeHostUnsubscribeFileDrop,
  hostClipboardWriteText as bridgeClipboardWriteText,
  hostClipboardReadText as bridgeClipboardReadText,
  hostOpenURL as bridgeOpenURL,
  hostPickFiles as bridgePickFiles,
  hostWindowStateQuery as bridgeHostWindowStateQuery,
  hostSetWindowZoom as bridgeHostSetWindowZoom
} from "__mygo_bridge";
var DEFAULT_PREFERENCES = {
  reduceMotion: false,
  reduceTransparency: false,
  highContrast: false,
  alwaysShowScrollbars: false,
  accent: "",
  textScale: 1,
  pointer: "fine",
  anyPointer: "fine",
  noHover: false,
  noAnyHover: false
};
var DEFAULT_CAPABILITIES = {
  available: false,
  clipboard: false,
  openURL: false,
  pickFiles: false,
  fileDrop: false,
  window: false
};
function finiteNumber2(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
function asPointer(value) {
  return value === "coarse" || value === "none" ? value : "fine";
}
function normalizePreferences(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFERENCES };
  const textScale = finiteNumber2(raw.textScale, 1);
  return {
    reduceMotion: Boolean(raw.reduceMotion),
    reduceTransparency: Boolean(raw.reduceTransparency),
    highContrast: Boolean(raw.highContrast),
    alwaysShowScrollbars: Boolean(raw.alwaysShowScrollbars),
    accent: typeof raw.accent === "string" ? raw.accent : "",
    textScale: textScale > 0 ? textScale : 1,
    pointer: asPointer(raw.pointer),
    anyPointer: asPointer(raw.anyPointer),
    noHover: Boolean(raw.noHover),
    noAnyHover: Boolean(raw.noAnyHover)
  };
}
function samePreferences(a, b) {
  return a.reduceMotion === b.reduceMotion && a.reduceTransparency === b.reduceTransparency && a.highContrast === b.highContrast && a.alwaysShowScrollbars === b.alwaysShowScrollbars && a.accent === b.accent && a.textScale === b.textScale && a.pointer === b.pointer && a.anyPointer === b.anyPointer && a.noHover === b.noHover && a.noAnyHover === b.noAnyHover;
}
function parseJSON(raw) {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}
function parseCapabilities(raw) {
  const v = typeof raw === "string" ? parseJSON(raw) : raw;
  if (!v || typeof v !== "object") return { ...DEFAULT_CAPABILITIES };
  return {
    available: Boolean(v.available),
    clipboard: Boolean(v.clipboard),
    openURL: Boolean(v.openURL),
    pickFiles: Boolean(v.pickFiles),
    fileDrop: Boolean(v.fileDrop),
    window: Boolean(v.window)
  };
}
var windowSignals = null;
function applyWindowState(signals, raw) {
  if (!raw || typeof raw !== "object") return;
  const prefs = normalizePreferences(raw.preferences);
  if (!samePreferences(signals.preferences.peek(), prefs)) signals.preferences.set(prefs);
  signals.active.set(Boolean(raw.active));
  const zoom = finiteNumber2(raw.zoom, 1);
  signals.zoom.set(zoom > 0 ? zoom : 1);
  signals.vibrancy.set(Boolean(raw.vibrancy));
  signals.hidden.set(Boolean(raw.hidden));
}
function ensureWindowSignals() {
  if (windowSignals) return windowSignals;
  const signals = {
    preferences: new SignalImpl({ ...DEFAULT_PREFERENCES }),
    active: new SignalImpl(true),
    zoom: new SignalImpl(1),
    vibrancy: new SignalImpl(false),
    hidden: new SignalImpl(false)
  };
  windowSignals = signals;
  try {
    const initial = parseJSON(bridgeHostWindowState());
    if (initial && initial.ready === true) applyWindowState(signals, initial);
  } catch (err) {
    reportError(err);
  }
  const cbId = registerCallback((payload) => {
    if (!payload || typeof payload !== "object" || payload.ready !== true) return;
    applyWindowState(signals, payload);
  });
  try {
    bridgeHostSubscribeWindowState(cbId);
    const latest = parseJSON(bridgeHostWindowState());
    if (latest && latest.ready === true) applyWindowState(signals, latest);
  } catch (err) {
    reportError(err);
  }
  return signals;
}
function callAsync(fn) {
  try {
    const result = fn();
    if (result && typeof result.then === "function") return result;
    return Promise.resolve(result);
  } catch (err) {
    return Promise.reject(err);
  }
}
function hostCapabilities() {
  try {
    return parseCapabilities(bridgeHostCapabilities());
  } catch (err) {
    reportError(err);
    return { ...DEFAULT_CAPABILITIES };
  }
}
function clipboardWriteText(text) {
  if (typeof text !== "string") {
    return Promise.reject(new Error("host.clipboard.writeText: text must be a string"));
  }
  return callAsync(() => bridgeClipboardWriteText(text)).then(() => void 0);
}
function clipboardReadText() {
  return callAsync(() => bridgeClipboardReadText()).then(
    (text) => typeof text === "string" ? text : String(text ?? "")
  );
}
function openURL(url) {
  if (typeof url !== "string") {
    return Promise.reject(new Error("host.openURL: url must be a string"));
  }
  return callAsync(() => bridgeOpenURL(url)).then(() => void 0);
}
function pickFiles(options) {
  let json = "{}";
  try {
    json = JSON.stringify(options === void 0 || options === null ? {} : options);
  } catch (err) {
    return Promise.reject(err);
  }
  return callAsync(() => bridgePickFiles(json)).then((raw) => {
    const parsed = parseJSON(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("host.pickFiles: host returned an invalid result");
    }
    return parsed.map((p) => String(p));
  });
}
function onFileDrop(callback) {
  if (typeof callback !== "function") return () => {
  };
  if (!hostCapabilities().fileDrop) return () => {
  };
  const cbId = registerCallback((payload) => {
    if (!payload || typeof payload !== "object") return;
    const rawPaths = Array.isArray(payload.paths) ? payload.paths : [];
    const paths = [];
    for (const p of rawPaths) {
      if (typeof p === "string" && p !== "") paths.push(p);
    }
    if (paths.length === 0) return;
    callback({ paths });
  });
  try {
    bridgeHostSubscribeFileDrop(cbId);
  } catch (err) {
    unregisterCallback(cbId);
    reportError(err);
    return () => {
    };
  }
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    unregisterCallback(cbId);
    try {
      bridgeHostUnsubscribeFileDrop(cbId);
    } catch (err) {
      reportError(err);
    }
  };
}
async function queryWindowState() {
  const raw = await callAsync(() => bridgeHostWindowStateQuery());
  const parsed = parseJSON(raw);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("host.window: host returned an invalid state");
  }
  return parsed;
}
function windowPreferences() {
  return ensureWindowSignals().preferences;
}
function windowActive() {
  return ensureWindowSignals().active;
}
function windowZoom() {
  return ensureWindowSignals().zoom;
}
function windowVibrancy() {
  return ensureWindowSignals().vibrancy;
}
function windowHidden() {
  return ensureWindowSignals().hidden;
}
function getWindowPreferences() {
  return queryWindowState().then((state) => {
    const signals = ensureWindowSignals();
    if (state.ready === true) applyWindowState(signals, state);
    return normalizePreferences(state.preferences);
  });
}
function windowIsActive() {
  return queryWindowState().then((state) => {
    const signals = ensureWindowSignals();
    if (state.ready === true) applyWindowState(signals, state);
    return Boolean(state.active);
  });
}
function getWindowZoom() {
  return queryWindowState().then((state) => {
    const signals = ensureWindowSignals();
    if (state.ready === true) applyWindowState(signals, state);
    const zoom = finiteNumber2(state.zoom, 1);
    return zoom > 0 ? zoom : 1;
  });
}
function setWindowZoom(zoom) {
  if (typeof zoom !== "number" || !Number.isFinite(zoom) || zoom <= 0) {
    return Promise.reject(new Error("host.window.setZoom: zoom must be a finite positive number"));
  }
  return callAsync(() => bridgeHostSetWindowZoom(zoom)).then((value) => {
    const next = finiteNumber2(value, zoom);
    const resolved = next > 0 ? next : 1;
    ensureWindowSignals().zoom.set(resolved);
    return resolved;
  });
}
var host2 = {
  capabilities: hostCapabilities,
  clipboard: {
    writeText: clipboardWriteText,
    readText: clipboardReadText
  },
  openURL,
  pickFiles,
  onFileDrop,
  window: {
    preferences: windowPreferences,
    active: windowActive,
    zoom: windowZoom,
    vibrancy: windowVibrancy,
    hidden: windowHidden,
    getPreferences: getWindowPreferences,
    isActive: windowIsActive,
    getZoom: getWindowZoom,
    setZoom: setWindowZoom
  }
};

// packages/core/src/ref.ts
import {
  focusNode as bridgeFocusNode,
  setChangedNode as bridgeSetChangedNode,
  setActiveDescendantNode as bridgeSetActiveDescendantNode,
  nodeBounds as bridgeNodeBounds,
  scrollIntoView as bridgeScrollIntoView,
  scrollTo as bridgeScrollTo,
  scrollBy as bridgeScrollBy,
  scrollMetrics as bridgeScrollMetrics,
  inputSelection as bridgeInputSelection,
  inputSetSelection as bridgeInputSetSelection,
  inputSelectAll as bridgeInputSelectAll,
  inputReplaceText as bridgeInputReplaceText,
  inputInsertText as bridgeInputInsertText
} from "__mygo_bridge";
function parseBridgeSelection(raw) {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || v.valid !== true) return null;
    const start = Number(v.start);
    const end = Number(v.end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    return { start, end };
  } catch (_) {
    return null;
  }
}
function selectionOffset(v, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}
function parseBridgeBounds(raw) {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || !v.valid) return null;
    const x = Number(v.x);
    const y = Number(v.y);
    const width = Number(v.width);
    const height = Number(v.height);
    if (![x, y, width, height].every(Number.isFinite)) return null;
    return { x, y, width, height };
  } catch (_) {
    return null;
  }
}
function createRef() {
  return { current: null };
}
function ref() {
  return { current: null };
}
function nodeReferenceID(value) {
  if (value === null || value === void 0) return 0;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.floor(value);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const id = nodeReferenceID(item);
      if (id !== 0) return id;
    }
    return 0;
  }
  if (typeof value === "object") {
    if ("current" in value) return nodeReferenceID(value.current);
    if ("id" in value) return nodeReferenceID(value.id);
  }
  return 0;
}
var NodeHandleImpl = class {
  id;
  constructor(id) {
    this.id = id;
  }
  focus(options) {
    try {
      bridgeFocusNode(this.id, options);
    } catch (err) {
      reportError(err);
    }
  }
  setChanged() {
    try {
      bridgeSetChangedNode(this.id);
    } catch (err) {
      reportError(err);
    }
  }
  setActiveDescendant(target) {
    try {
      bridgeSetActiveDescendantNode(this.id, nodeReferenceID(target));
    } catch (err) {
      reportError(err);
    }
  }
  bounds() {
    try {
      return parseBridgeBounds(bridgeNodeBounds(this.id));
    } catch (err) {
      reportError(err);
      return null;
    }
  }
  scrollIntoView(options) {
    try {
      bridgeScrollIntoView(this.id, options);
    } catch (err) {
      reportError(err);
    }
  }
  scrollTo(options) {
    try {
      bridgeScrollTo(this.id, options || {});
    } catch (err) {
      reportError(err);
    }
  }
  scrollBy(options) {
    try {
      bridgeScrollBy(this.id, options || {});
    } catch (err) {
      reportError(err);
    }
  }
  getScrollMetrics() {
    try {
      return parseBridgeScrollMetrics(bridgeScrollMetrics(this.id));
    } catch (err) {
      reportError(err);
      return null;
    }
  }
  /**
   * Last-frame rune selection of an Input/TextArea (start === end is the
   * caret), or null before the first measured frame. The first call marks the
   * input for measurement on the next frame.
   */
  getSelection() {
    try {
      return parseBridgeSelection(bridgeInputSelection(this.id));
    } catch (err) {
      reportError(err);
      return null;
    }
  }
  /** Select runes [start, end) (omitted end = caret at start); clamped natively. */
  setSelection(start, end) {
    try {
      const s = selectionOffset(start, 0);
      const e = end === void 0 ? s : selectionOffset(end, s);
      bridgeInputSetSelection(this.id, s, e);
    } catch (err) {
      reportError(err);
    }
  }
  /** Put the caret at rune index (collapsed selection). */
  setCaret(index) {
    this.setSelection(index, index);
  }
  /** Select the entire input text with the caret at its end. */
  selectAll() {
    try {
      bridgeInputSelectAll(this.id);
    } catch (err) {
      reportError(err);
    }
  }
  /** Replace runes [start, end) with text as one native undoable edit. */
  replaceText(start, end, text) {
    try {
      const s = selectionOffset(start, 0);
      const e = selectionOffset(end, s);
      bridgeInputReplaceText(this.id, s, e, String(text ?? ""));
    } catch (err) {
      reportError(err);
    }
  }
  /** Replace the current selection (or insert at the caret) with text. */
  insertText(text) {
    try {
      bridgeInputInsertText(this.id, String(text ?? ""));
    } catch (err) {
      reportError(err);
    }
  }
};
function __mygo_node_handle(id) {
  return new NodeHandleImpl(id);
}

// packages/core/src/measure.ts
import { measureText as bridgeMeasureText } from "__mygo_bridge";

// packages/core/src/style.ts
var styleCache = /* @__PURE__ */ new Map();
var nextStyleId = 1;
function stableStringify(v) {
  if (v === null || typeof v !== "object") {
    if (typeof v === "number" && !isFinite(v)) return "null";
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) {
    return "[" + v.map((x) => stableStringify(x)).join(",") + "]";
  }
  const keys = Object.keys(v).filter((k) => v[k] !== void 0).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(v[k])).join(",") + "}";
}
function hasStyleFieldGetters(spec) {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) return false;
  for (const k of Object.keys(spec)) {
    if (typeof spec[k] === "function") return true;
  }
  return false;
}
function resolveStyleSpec(spec) {
  if (!hasStyleFieldGetters(spec)) return spec;
  const out = {};
  for (const k of Object.keys(spec)) {
    const raw = spec[k];
    if (typeof raw === "function") {
      let v;
      try {
        v = raw();
      } catch (err) {
        reportError(err);
        continue;
      }
      if (v !== void 0) out[k] = v;
    } else if (raw !== void 0) {
      out[k] = raw;
    }
  }
  return out;
}
function internStyle(spec) {
  if (!spec || typeof spec !== "object") return 0;
  const key = stableStringify(spec);
  const existing = styleCache.get(key);
  if (existing !== void 0) return existing;
  const id = nextStyleId++;
  styleCache.set(key, id);
  queueOp({ op: "registerStyles", styles: { [String(id)]: spec } });
  return id;
}
function mergeAnimStyle(sp, animSpec) {
  if (animSpec === null) return sp;
  if (sp && typeof sp === "object" && !Array.isArray(sp)) {
    return { ...sp, ...animSpec };
  }
  return { ...animSpec };
}
function resolveStyleGetter(getter, animSpec) {
  return mergeAnimStyle(resolveStyleSpec(getter()), animSpec);
}
function captureStyle(getter, animSpec) {
  return withCapture(() => resolveStyleGetter(getter, animSpec));
}

// packages/core/src/measure.ts
function emptyMetrics() {
  return { width: 0, height: 0, lineCount: 0, truncated: false, lines: [] };
}
function normalizeMetrics(raw) {
  if (!raw || typeof raw !== "object") return emptyMetrics();
  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const lines = Array.isArray(raw.lines) ? raw.lines.map((line) => ({
    x: num(line?.x),
    y: num(line?.y),
    width: num(line?.width),
    height: num(line?.height),
    baseline: num(line?.baseline),
    ascent: num(line?.ascent),
    descent: num(line?.descent),
    start: num(line?.start),
    end: num(line?.end)
  })) : [];
  return {
    width: num(raw.width),
    height: num(raw.height),
    lineCount: Math.max(0, Math.floor(num(raw.lineCount))),
    truncated: raw.truncated === true,
    lines
  };
}
function cloneMetrics(m) {
  return { ...m, lines: m.lines.map((l) => ({ ...l })) };
}
var cache = /* @__PURE__ */ new Map();
var CACHE_LIMIT = 256;
function resolveMeasureStyle(style) {
  if (style === void 0 || style === null) return {};
  let s = style;
  if (isSignalLike(s)) s = s.get();
  else if (typeof s === "function") s = s();
  if (s && typeof s === "object" && !Array.isArray(s)) s = resolveStyleSpec(s);
  return s ?? {};
}
function measureText(text, options = {}) {
  const str = text === void 0 || text === null ? "" : String(text);
  let maxWidth = Number(options?.maxWidth);
  if (!Number.isFinite(maxWidth) || maxWidth < 0) maxWidth = 0;
  const spec = resolveMeasureStyle(options?.style);
  let styleJSON = "{}";
  try {
    styleJSON = JSON.stringify(spec) || "{}";
  } catch (_) {
    styleJSON = "{}";
  }
  const key = maxWidth + "|" + styleJSON + "|" + str;
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return cloneMetrics(cached);
  }
  let metrics = emptyMetrics();
  try {
    const raw = bridgeMeasureText(str, styleJSON, maxWidth);
    if (typeof raw === "string" && raw !== "") {
      metrics = normalizeMetrics(JSON.parse(raw));
    }
  } catch (err) {
    reportError(err);
    return emptyMetrics();
  }
  cache.set(key, metrics);
  if (cache.size > CACHE_LIMIT) {
    const first = cache.keys().next();
    if (!first.done) cache.delete(first.value);
  }
  return cloneMetrics(metrics);
}

// packages/core/src/virtual.ts
function finiteNonNegative(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}
function clampNumber(v, lo, hi) {
  if (!Number.isFinite(v)) return lo;
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}
function buildVirtualOffsets(count, size = 32) {
  const n = Math.max(0, Math.floor(finiteNonNegative(count)));
  const fn = typeof size === "function" ? size : () => size;
  const offsets = new Array(n + 1);
  offsets[0] = 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const h = finiteNonNegative(fn(i), 1) || 1;
    total += h;
    offsets[i + 1] = total;
  }
  return { count: n, offsets, total };
}
function resolveOffsets(options) {
  if (options.offsets && options.offsets.length >= 1) {
    const n = Math.max(0, Math.min(Math.floor(finiteNonNegative(options.count, options.offsets.length - 1)), options.offsets.length - 1));
    const offsets = new Array(n + 1);
    offsets[0] = 0;
    for (let i = 1; i <= n; i++) {
      offsets[i] = Math.max(offsets[i - 1], finiteNonNegative(options.offsets[i]));
    }
    return { count: n, offsets, total: offsets[n] };
  }
  return buildVirtualOffsets(options.count, options.itemSize === void 0 ? 32 : options.itemSize);
}
function virtualRange(options) {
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
      maxOffset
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
    maxOffset
  };
}
function virtualGridRange(options) {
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
      maxOffset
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
    maxOffset
  };
}
function virtualScrollToIndex(index, options) {
  const lay = resolveOffsets(options);
  if (lay.count === 0) return 0;
  const i = clampNumber(Math.floor(finiteNonNegative(index)), 0, lay.count - 1);
  const start = lay.offsets[i];
  const end = lay.offsets[i + 1];
  const viewport = Math.max(0, finiteNonNegative(options.viewport));
  const maxOffset = Math.max(0, lay.total - viewport);
  const current = clampNumber(Number(options.currentOffset) || 0, 0, maxOffset);
  const align = options.align || "start";
  let target;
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

// packages/core/src/gesture.ts
function projectVelocity(value, velocity) {
  const v = Number.isFinite(value) ? value : 0;
  const vel = Number.isFinite(velocity) ? velocity : 0;
  const rate = 0.998;
  return v + vel / 1e3 * rate / (1 - rate);
}
function rubberBand(value, lo, hi, dimension) {
  const v = Number.isFinite(value) ? value : lo;
  const a = Number.isFinite(lo) ? lo : 0;
  const b = Number.isFinite(hi) ? Math.max(a, hi) : a;
  const dim = Number.isFinite(dimension) ? dimension : 0;
  const band = (over) => {
    if (dim <= 0) return 0;
    const c = 0.55;
    return (1 - 1 / (over * c / dim + 1)) * dim;
  };
  if (v < a) return a - band(a - v);
  if (v > b) return b + band(v - b);
  return v;
}
function nearestPoint(target, points) {
  if (!points || points.length === 0) return null;
  let best = null;
  let far = Infinity;
  for (const p of points) {
    const dx = p.x - target.x;
    const dy = p.y - target.y;
    const d = dx * dx + dy * dy;
    if (d < far) {
      far = d;
      best = p;
    }
  }
  return best;
}

// packages/core/src/devstate.ts
var devStateProvider = null;
var pendingDevState = void 0;
var hasPendingDevState = false;
function defineDevState(provider) {
  if (!provider) {
    devStateProvider = null;
    hasPendingDevState = false;
    pendingDevState = void 0;
    return;
  }
  devStateProvider = provider;
  if (hasPendingDevState) {
    const state = pendingDevState;
    hasPendingDevState = false;
    pendingDevState = void 0;
    if (typeof provider.restore === "function") {
      try {
        provider.restore(state);
      } catch (err) {
        reportError(err);
      }
    }
  }
}
function __mygo_export_dev_state() {
  const provider = devStateProvider;
  if (!provider || typeof provider.snapshot !== "function") return void 0;
  return provider.snapshot();
}
function __mygo_restore_dev_state(state) {
  if (state === void 0) return;
  const provider = devStateProvider;
  if (provider) {
    if (typeof provider.restore === "function") {
      try {
        provider.restore(state);
      } catch (err) {
        reportError(err);
      }
    }
    return;
  }
  pendingDevState = state;
  hasPendingDevState = true;
}

// packages/core/src/hmr/state.ts
var activeContext = null;
var cells = /* @__PURE__ */ new Map();
function setHmrStateContext(ctx) {
  const prev = activeContext;
  activeContext = ctx;
  return prev;
}
function __mygo_hmr_state(siteId, init) {
  const ctx = activeContext;
  if (!ctx) return init();
  if (ctx.onAccess) ctx.onAccess();
  const key = ctx.moduleId + "#" + String(siteId);
  const prev = cells.get(key);
  if (prev && prev.initHash === ctx.initHash && prev.depsSig === ctx.depsSig) {
    return prev.value;
  }
  const value = init();
  cells.set(key, { value, initHash: ctx.initHash, depsSig: ctx.depsSig });
  return value;
}
function snapshotHmrStateCells() {
  return new Map(cells);
}
function restoreHmrStateCells(snap) {
  cells.clear();
  for (const [key, cell] of snap) cells.set(key, cell);
}
function deleteHmrModuleStateCells(moduleId) {
  const prefix = moduleId + "#";
  for (const key of Array.from(cells.keys())) {
    if (key.indexOf(prefix) === 0) cells.delete(key);
  }
}
function pruneHmrModuleStateCells(moduleId, initHash, depsSig) {
  const prefix = moduleId + "#";
  for (const [key, cell] of Array.from(cells.entries())) {
    if (key.indexOf(prefix) !== 0) continue;
    if (cell.initHash !== initHash || cell.depsSig !== depsSig) {
      cells.delete(key);
    }
  }
}
function hmrStateCellCount() {
  return cells.size;
}

// packages/core/src/style-sites.ts
import { hmrValidateStyle } from "__mygo_bridge";
function isStyleSiteToken(value) {
  return !!value && typeof value === "object" && value.__mygoStyleSite === true && typeof value.site === "string";
}
function __mygo_hmr_style(site) {
  if (typeof site !== "string" || site === "") return null;
  return { __mygoStyleSite: true, site };
}
var siteSpecs = /* @__PURE__ */ new Map();
var siteBindings = /* @__PURE__ */ new Map();
function getHmrStyleSiteSpec(site) {
  return siteSpecs.get(site);
}
function validateHmrStyleSpec(spec) {
  hmrValidateStyle(JSON.stringify(spec === void 0 ? null : spec));
}
function bindHmrStyleSite(site, binding) {
  let set = siteBindings.get(site);
  if (!set) {
    set = /* @__PURE__ */ new Set();
    siteBindings.set(site, set);
  }
  set.add(binding);
  return () => {
    binding.active = false;
    const current = siteBindings.get(site);
    if (!current) return;
    current.delete(binding);
    if (current.size === 0) siteBindings.delete(site);
  };
}
function applyHmrStyleSites(defs) {
  const applied = [];
  if (!defs || typeof defs !== "object") return applied;
  for (const site of Object.keys(defs)) {
    const raw = defs[site];
    let spec = raw;
    if (raw && typeof raw === "object" && !Array.isArray(raw) && Object.prototype.hasOwnProperty.call(raw, "spec")) {
      spec = raw.spec;
    }
    siteSpecs.set(site, spec);
    applied.push(site);
    const set = siteBindings.get(site);
    if (!set) continue;
    for (const binding of Array.from(set)) {
      if (!binding.active) continue;
      try {
        binding.update();
      } catch (err) {
        reportError(err);
      }
    }
  }
  return applied;
}
function hmrStyleSiteStats() {
  const sites = {};
  for (const [site, spec] of siteSpecs) {
    sites[site] = {
      boundNodes: siteBindings.get(site)?.size || 0,
      hasSpec: spec !== void 0 && spec !== null
    };
  }
  return sites;
}

// packages/core/src/host/entries.ts
var CONTROLLED_KEYS = /* @__PURE__ */ new Set(["value", "checked", "selected", "index", "open", "size"]);
var HostNode = class extends Owner {
  id;
  type;
  entries = null;
  synced = null;
  mirror = null;
  mirrorShared = false;
  // Highest native user-edit revision received in a change event payload.
  lastNativeSeq = 0;
  // Temporary reference to the queued create op so mount can append the
  // "children" dynamic marker once child descriptors are mounted.
  createOp = null;
  dynamicChildren = false;
  // Identity metadata used by HMR tree reconciliation.
  entryKind = "host";
  key = void 0;
  // Dynamic prop markers actually sent in the create op, and whether
  // "children" was included in the dynamic marker list.
  dynamicKeys = [];
  hasDynamicChildren = false;
  // Prop keys written by the current bindings (for reset on removal).
  boundKeys = [];
  // Stable per-event callback bindings reused across host prop rebinding so
  // callback IDs/handle counts do not grow on HMR rerenders.
  eventBindings = null;
  // Attached imperative ref (object or callback) and its detach cleanup.
  refValue = null;
  refCleanup = null;
  nodeHandle = null;
  constructor(type, initialProps, createText, dynamic, parentOwner) {
    super(parentOwner || rootOwner);
    this.type = type;
    if (dynamic !== void 0 && dynamic.length > 0) {
      this.mirror = initialProps;
      this.mirrorShared = true;
    }
    const op = createText ? opCreateText(String(initialProps.text ?? ""), dynamic) : opCreateNode(type, initialProps, dynamic);
    this.id = op.id;
    this.createOp = op;
  }
  sealCreate() {
    const op = this.createOp;
    if (op && this.dynamicChildren) {
      if (op.dynamic) {
        if (!op.dynamic.includes("children")) op.dynamic.push("children");
      } else {
        op.dynamic = ["children"];
      }
    }
    if (op && Array.isArray(op.dynamic)) {
      this.dynamicKeys = op.dynamic.filter((k) => k !== "children");
      this.hasDynamicChildren = op.dynamic.includes("children");
    }
    this.createOp = null;
    this.dynamicChildren = false;
  }
  collectNodes(out) {
    if (this.disposed) return;
    out.push(this.id);
  }
  // Attach an imperative ref object ({ current }) or callback ref. The same
  // ref instance is left untouched on reuse; a changed ref detaches the old
  // one before attaching the new one.
  setRef(next) {
    if (this.disposed) return;
    next = next === void 0 ? null : next;
    if (next === this.refValue) return;
    this.clearRef();
    this.refValue = next;
    if (!next) return;
    const handle = this.nodeHandle || (this.nodeHandle = __mygo_node_handle(this.id));
    try {
      if (typeof next === "function") {
        next(handle);
      } else if (typeof next === "object") {
        next.current = handle;
      }
    } catch (err) {
      reportError(err);
    }
    const ref2 = next;
    this.refCleanup = () => {
      if (this.refValue !== ref2) return;
      this.refValue = null;
      try {
        if (typeof ref2 === "function") {
          ref2(null);
        } else if (typeof ref2 === "object") {
          if (ref2.current === handle) ref2.current = null;
        }
      } catch (err) {
        reportError(err);
      }
    };
  }
  clearRef() {
    const cleanup = this.refCleanup;
    this.refCleanup = null;
    if (cleanup) cleanup();
  }
  dispose() {
    if (this.disposed) return;
    this.clearRef();
    const entries = this.entries;
    this.entries = null;
    this.synced = null;
    if (entries) {
      for (const entry of entries) entry.disposeTree();
    }
    if (this.eventBindings !== null) {
      for (const key of Object.keys(this.eventBindings)) {
        const b = this.eventBindings[key];
        if (b && typeof b.cbId === "number") unregisterCallback(b.cbId);
      }
      this.eventBindings = null;
    }
    super.dispose();
  }
  disposeTree() {
    this.dispose();
  }
  // Tear down prop/style/event bindings while keeping the node identity and
  // child entries alive (used before rebinding a reused host node).
  disposeBindings() {
    this.disposeCleanups();
  }
  updateMirror(key, value) {
    let mirror = this.mirror;
    if (mirror === null) {
      mirror = {};
      this.mirror = mirror;
      this.mirrorShared = false;
    } else if (this.mirrorShared) {
      mirror = { ...mirror };
      this.mirror = mirror;
      this.mirrorShared = false;
    }
    mirror[key] = value;
  }
  setProp(key, value, force = false, rev = 0) {
    if (this.disposed) return;
    if (!force && this.mirror !== null && Object.prototype.hasOwnProperty.call(this.mirror, key) && Object.is(this.mirror[key], value)) {
      return;
    }
    this.updateMirror(key, value);
    opSetProp(this.id, key, value, rev > 0 ? rev : void 0);
  }
  syncChildren() {
    if (this.disposed) return;
    const desired = [];
    if (this.entries) {
      for (const entry of this.entries) {
        entry.collectNodes(desired);
      }
    }
    const unique = [];
    for (const id of desired) {
      if (!unique.includes(id)) {
        unique.push(id);
      }
    }
    syncNodeChildren(this.id, this.synced || [], unique);
    this.synced = unique;
  }
};
function syncNodeChildren(parentID, prev, desired) {
  const current = prev.slice();
  for (const id of prev) {
    if (desired.indexOf(id) < 0) {
      opRemoveChild(parentID, id);
      const idx = current.indexOf(id);
      if (idx >= 0) current.splice(idx, 1);
    }
  }
  for (let i = 0; i < desired.length; i++) {
    const target = desired[i];
    const idx = current.indexOf(target);
    if (idx === i) continue;
    if (idx >= 0) {
      const anchor = i < current.length ? current[i] : 0;
      opInsertChild(parentID, target, anchor || void 0);
      current.splice(idx, 1);
      current.splice(i, 0, target);
    } else {
      const anchor = i < current.length ? current[i] : 0;
      opInsertChild(parentID, target, anchor || void 0);
      current.splice(i, 0, target);
    }
  }
  for (const id of current) {
    if (desired.indexOf(id) < 0) {
      opRemoveChild(parentID, id);
    }
  }
}
var CompositeEntry = class extends Owner {
  parentHost;
  children = [];
  entryKind = "fragment";
  key = void 0;
  // Plain component identity (for reconciliation under HMR trees).
  componentFn = null;
  componentProps = null;
  renderOwner = null;
  constructor(parentOwner, parentHost) {
    super(parentOwner);
    this.parentHost = parentHost;
  }
  collectNodes(out) {
    if (this.disposed) return;
    for (const entry of this.children) {
      entry.collectNodes(out);
    }
  }
  disposeTree() {
    if (this.disposed) return;
    const children = this.children;
    this.children = [];
    for (const entry of children) entry.disposeTree();
    this.dispose();
  }
};
var ShowEntry = class extends Owner {
  parentHost;
  branch = [];
  entryKind = "show";
  key = void 0;
  when = void 0;
  childrenDesc = void 0;
  fallbackDesc = void 0;
  providerScope = null;
  effect = null;
  lastOn = false;
  hasBranch = false;
  reconcileCapable = false;
  constructor(parentOwner, parentHost) {
    super(parentOwner);
    this.parentHost = parentHost;
  }
  collectNodes(out) {
    if (this.disposed) return;
    for (const entry of this.branch) entry.collectNodes(out);
  }
  disposeTree() {
    if (this.disposed) return;
    const branch = this.branch;
    this.branch = [];
    for (const entry of branch) entry.disposeTree();
    this.dispose();
  }
};
var ForEntry = class extends Owner {
  parentHost;
  rows = [];
  entryKind = "for";
  key = void 0;
  each = void 0;
  keyFn = void 0;
  render = void 0;
  providerScope = null;
  effect = null;
  reconcileCapable = false;
  constructor(parentOwner, parentHost) {
    super(parentOwner);
    this.parentHost = parentHost;
  }
  collectNodes(out) {
    if (this.disposed) return;
    for (const row of this.rows) {
      for (const entry of row.entries) entry.collectNodes(out);
    }
  }
  disposeTree() {
    if (this.disposed) return;
    const rows = this.rows;
    this.rows = [];
    for (const row of rows) {
      for (const entry of row.entries) entry.disposeTree();
      if (row.renderOwner && row.renderOwner !== row.owner) row.renderOwner.dispose();
      row.owner.dispose();
    }
    this.dispose();
  }
};
var ProviderEntry = class extends CompositeEntry {
  stores = null;
  scope = null;
  constructor(parentOwner, parentHost) {
    super(parentOwner, parentHost);
    this.entryKind = "provider";
  }
};
var ContextEntry = class extends CompositeEntry {
  context = null;
  value = void 0;
  valueDesc = void 0;
  childrenDesc = void 0;
  hasMounted = false;
  reconcileCapable = false;
  effect = null;
  constructor(parentOwner, parentHost) {
    super(parentOwner, parentHost);
    this.entryKind = "context";
  }
};

// packages/core/src/host/props.ts
var ANIM_PROP_KEYS = ["enter", "exit", "animate", "matchId", "keyframes", "colorEffect"];
var EMPTY_CONTROLLED = [];
function prepareHostProps(props) {
  const initial = {};
  let dynamicProps = null;
  let deferredProps = null;
  let events = null;
  let dynamicStyle = null;
  let dynamicAnim = null;
  let styleDeps = void 0;
  let styleSite = null;
  let styleSiteAnim = null;
  let animSpec = null;
  for (const k of ANIM_PROP_KEYS) {
    if (props[k] !== void 0) {
      if (animSpec === null) animSpec = {};
      animSpec[k] = props[k];
    }
  }
  const hasAnim = animSpec !== null;
  let sawStyle = false;
  for (const key in props) {
    if (!Object.prototype.hasOwnProperty.call(props, key)) continue;
    if (key === "children") continue;
    if (key === "ref") continue;
    if (key === "enter" || key === "exit" || key === "animate" || key === "matchId" || key === "keyframes" || key === "colorEffect") continue;
    let val = props[key];
    if (key !== "style" && val && typeof val === "object" && typeof val.get === "function" && typeof val.set === "function") {
      const sig = val;
      val = () => sig.get();
    }
    if (key === "style") {
      sawStyle = true;
      if (isStyleSiteToken(val)) {
        const site = val.site;
        const id = internStyle(mergeAnimStyle(getHmrStyleSiteSpec(site), animSpec));
        initial.style = id;
        styleSite = site;
        styleSiteAnim = animSpec;
        continue;
      }
      const styleSignal = isSignalLike(val);
      if (styleSignal || typeof val === "function" || hasStyleFieldGetters(val)) {
        let getter;
        if (styleSignal) {
          const sig = val;
          getter = () => sig.get();
        } else if (typeof val === "function") {
          getter = val;
        } else {
          getter = () => val;
        }
        const anim = animSpec;
        let id = 0;
        try {
          const captured = captureStyle(getter, anim);
          id = internStyle(captured.value);
          if (captured.deps) {
            dynamicStyle = getter;
            styleDeps = captured.deps;
          }
        } catch (err) {
          reportError(err);
          dynamicStyle = getter;
          styleDeps = void 0;
        }
        initial.style = id;
        dynamicAnim = anim;
      } else if (val && typeof val === "object") {
        const id = internStyle(mergeAnimStyle(val, animSpec));
        if (id) initial.style = id;
      } else if (hasAnim) {
        const id = internStyle(mergeAnimStyle(void 0, animSpec));
        if (id) initial.style = id;
      }
      continue;
    }
    if (/^on[A-Z]/.test(key) && typeof val === "function") {
      if (events === null) events = [];
      events.push([key.slice(2).toLowerCase(), val]);
      continue;
    }
    if (key === "text" && typeof val === "function") {
      const getter = val;
      let sv = "";
      let deps = void 0;
      let tracked = false;
      try {
        const captured = captureText(getter);
        sv = captured.value;
        if (captured.deps) {
          deps = captured.deps;
          tracked = true;
        }
      } catch (err) {
        reportError(err);
        tracked = true;
      }
      initial.text = sv;
      if (tracked) {
        if (dynamicProps === null) dynamicProps = [];
        dynamicProps.push(["text", getter, deps]);
      }
      continue;
    }
    if (key === "activeDescendant" && typeof val === "function") {
      if (deferredProps === null) deferredProps = [];
      deferredProps.push([key, val]);
      continue;
    }
    if (typeof val === "function") {
      let v;
      let deps = void 0;
      let tracked = false;
      try {
        const captured = captureValue(val);
        v = captured.value;
        if (captured.deps) {
          deps = captured.deps;
          tracked = true;
        }
      } catch (err) {
        reportError(err);
        tracked = true;
      }
      if (v !== void 0) initial[key] = v;
      if (tracked) {
        if (dynamicProps === null) dynamicProps = [];
        dynamicProps.push([key, val, deps]);
      }
      continue;
    }
    if (val === void 0) continue;
    initial[key] = val;
  }
  if (!sawStyle && hasAnim) {
    const id = internStyle(animSpec);
    if (id) initial.style = id;
  }
  let dynamicNames = null;
  if (dynamicProps !== null) {
    dynamicNames = [];
    for (const [key] of dynamicProps) dynamicNames.push(key);
  }
  if (dynamicStyle) {
    if (dynamicNames === null) dynamicNames = [];
    dynamicNames.push("style");
  }
  if (deferredProps !== null) {
    if (dynamicNames === null) dynamicNames = [];
    for (const [key] of deferredProps) dynamicNames.push(key);
  }
  let controlledGetters = EMPTY_CONTROLLED;
  if (dynamicProps !== null) {
    for (const [k, getter] of dynamicProps) {
      if (CONTROLLED_KEYS.has(k)) {
        if (controlledGetters === EMPTY_CONTROLLED) controlledGetters = [];
        controlledGetters.push([k, getter]);
      }
    }
  }
  const boundSet = /* @__PURE__ */ new Set();
  for (const k of Object.keys(initial)) boundSet.add(k);
  if (dynamicProps !== null) {
    for (const [k] of dynamicProps) boundSet.add(k);
  }
  if (dynamicStyle) boundSet.add("style");
  if (deferredProps !== null) {
    for (const [key] of deferredProps) boundSet.add(key);
  }
  return {
    initial,
    dynamicProps,
    dynamicNames,
    deferredProps,
    events,
    dynamicStyle,
    dynamicAnim,
    styleDeps,
    styleSite,
    styleSiteAnim,
    controlledGetters,
    boundKeys: Array.from(boundSet)
  };
}
var postMountQueue = null;
function schedulePostMount(fn) {
  if (postMountQueue === null) postMountQueue = [];
  postMountQueue.push(fn);
}
function flushPostMount() {
  const queue = postMountQueue;
  postMountQueue = null;
  if (queue === null) return;
  for (const fn of queue) {
    try {
      fn();
    } catch (err) {
      reportError(err);
    }
  }
}
function bindDeferredHostProps(node, deferred) {
  if (deferred === null || deferred.length === 0) return;
  const prevOwner = getCurrentOwner();
  setCurrentOwner(node);
  try {
    for (const [key, getter] of deferred) {
      const runProp = () => {
        let v = getter();
        if (v === void 0) v = null;
        if (v === null && (!node.mirror || !Object.prototype.hasOwnProperty.call(node.mirror, key))) {
          return;
        }
        node.setProp(key, v);
      };
      createOwnedEffect(node, runProp, true);
    }
  } finally {
    setCurrentOwner(prevOwner);
  }
}
function resyncControlledProps(node, controlledGetters, payload) {
  if (controlledGetters.length === 0) return;
  const hasValue = !!payload && typeof payload === "object" && Object.prototype.hasOwnProperty.call(payload, "value");
  const eventValue = hasValue ? payload.value : void 0;
  for (const [key, getter] of controlledGetters) {
    let v;
    try {
      v = getter();
    } catch (err) {
      reportError(err);
      continue;
    }
    if (v === void 0) v = null;
    const sameInterval = node.type === "RangeSlider" && key === "value" && Array.isArray(v) && Array.isArray(eventValue) && v.length === 2 && eventValue.length === 2 && v[0] === eventValue[0] && v[1] === eventValue[1];
    if (hasValue && (Object.is(v, eventValue) || sameInterval)) {
      node.updateMirror(key, v);
      continue;
    }
    node.setProp(key, v, true, node.lastNativeSeq);
  }
}
function bindHostProps(node, prep) {
  const controlledGetters = prep.controlledGetters;
  const prevOwner = getCurrentOwner();
  setCurrentOwner(node);
  try {
    const desiredEvents = {};
    if (prep.events !== null) {
      for (const [event, fn] of prep.events) {
        desiredEvents[event] = true;
        if (node.eventBindings === null) node.eventBindings = /* @__PURE__ */ Object.create(null);
        const existing = node.eventBindings[event];
        if (existing) {
          existing.handler = fn;
          existing.controlledGetters = controlledGetters;
          continue;
        }
        const binding = {
          cbId: 0,
          handler: fn,
          controlledGetters,
          event
        };
        binding.cbId = registerCallback((payload) => {
          if (!hasCallback(binding.cbId)) return void 0;
          const ev = payload && typeof payload === "object" ? payload : {};
          const seq = Number(ev.nativeSeq) || 0;
          if (Number.isFinite(seq) && seq > node.lastNativeSeq) node.lastNativeSeq = seq;
          if (event === "keydown") {
            let consumed = false;
            const prevent = () => {
              consumed = true;
              ev.defaultPrevented = true;
            };
            ev.preventDefault = prevent;
            ev.consume = prevent;
            let result;
            try {
              result = binding.handler(ev);
            } catch (err) {
              reportError(err);
              return false;
            }
            return result === true || consumed || ev.defaultPrevented === true;
          }
          try {
            binding.handler(ev);
          } catch (err) {
            reportError(err);
          }
          if (event === "change") resyncControlledProps(node, binding.controlledGetters, ev);
          return void 0;
        });
        node.eventBindings[event] = binding;
        opAddEvent(node.id, event, binding.cbId);
      }
    }
    if (node.eventBindings !== null) {
      for (const event of Object.keys(node.eventBindings)) {
        if (desiredEvents[event]) continue;
        const b = node.eventBindings[event];
        if (b && typeof b.cbId === "number") {
          opRemoveEvent(node.id, event, b.cbId);
          unregisterCallback(b.cbId);
        }
        delete node.eventBindings[event];
      }
    }
    if (prep.styleSite) {
      const site = prep.styleSite;
      const anim = prep.styleSiteAnim;
      const binding = {
        active: true,
        update: () => {
          const id = internStyle(mergeAnimStyle(getHmrStyleSiteSpec(site), anim));
          node.setProp("style", id);
        }
      };
      const unbind = bindHmrStyleSite(site, binding);
      node.addCleanup(() => {
        binding.active = false;
        unbind();
      });
    }
    if (prep.dynamicStyle) {
      const styleGetter = prep.dynamicStyle;
      const anim = prep.dynamicAnim;
      const runStyle = () => {
        let spec;
        try {
          spec = resolveStyleGetter(styleGetter, anim);
        } catch (err) {
          reportError(err);
          return;
        }
        const id = internStyle(spec);
        node.setProp("style", id);
      };
      if (prep.styleDeps) {
        createSeededEffect(node, runStyle, prep.styleDeps);
      } else {
        createOwnedEffect(node, runStyle, true);
      }
    }
    if (prep.dynamicProps !== null) {
      for (const [key, getter, deps] of prep.dynamicProps) {
        const runProp = () => {
          let v = key === "text" ? normalizeText(getter()) : getter();
          if (v === void 0) {
            if (key === "text") {
              v = "";
            } else {
              if (!node.mirror || !Object.prototype.hasOwnProperty.call(node.mirror, key)) return;
              v = null;
            }
          }
          if (key === "text") v = v === null ? "" : String(v);
          const rev = CONTROLLED_KEYS.has(key) ? node.lastNativeSeq : 0;
          node.setProp(key, v, false, rev);
        };
        if (deps) {
          createSeededEffect(node, runProp, deps);
        } else {
          createOwnedEffect(node, runProp, true);
        }
      }
    }
  } finally {
    setCurrentOwner(prevOwner);
  }
}
function prepareTextValue(rawValue) {
  let value = rawValue;
  if (isSignalLike(value)) {
    const sig = value;
    value = () => sig.get();
  }
  const isGetter = typeof value === "function";
  let initial = "";
  let deps = null;
  let failed = false;
  if (isGetter) {
    try {
      const captured = captureText(value);
      initial = captured.value;
      deps = captured.deps;
    } catch (err) {
      reportError(err);
      failed = true;
    }
  } else {
    initial = value === void 0 || value === null ? "" : String(value);
  }
  const tracked = failed || deps !== null;
  return { initial, getter: isGetter ? value : null, deps, tracked, failed };
}
function bindTextNode(node, prep) {
  if (!prep.tracked || !prep.getter) return;
  const runText = () => {
    const v = prep.getter();
    node.setProp("text", normalizeText(v));
  };
  if (prep.failed) {
    createOwnedEffect(node, runText, true);
  } else {
    createSeededEffect(node, runText, prep.deps);
  }
}

// packages/core/src/hmr/registry.ts
function isHmrProxy(value) {
  return typeof value === "function" && value.__mygoHmrProxy === true;
}
function createHmrProxy(id, owner) {
  const proxy = function(...args) {
    proxy.__mygoHmrRenders = (proxy.__mygoHmrRenders || 0) + 1;
    return proxy.__mygoHmrTarget.apply(this, args);
  };
  proxy.__mygoHmrProxy = true;
  proxy.__mygoHmrId = id;
  proxy.__mygoHmrTarget = null;
  proxy.__mygoHmrSignature = "";
  proxy.__mygoHmrRenders = 0;
  proxy.__mygoHmrOwner = owner;
  return proxy;
}
function functionText(target) {
  try {
    return Function.prototype.toString.call(target);
  } catch (_) {
    return String(target);
  }
}
var instances = /* @__PURE__ */ new Set();
function registerHmrInstance(inst) {
  instances.add(inst);
}
function unregisterHmrInstance(inst) {
  instances.delete(inst);
}
function hasHmrInstance(inst) {
  return instances.has(inst);
}
function hmrInstanceSnapshot() {
  return Array.from(instances);
}
function hmrInstanceCount() {
  return instances.size;
}
function hmrFailedInstanceCount(owner) {
  let count = 0;
  for (const inst of instances) {
    if (owner !== void 0 && inst.proxy.__mygoHmrOwner !== owner) continue;
    if (inst.failed) count++;
  }
  return count;
}

// packages/core/src/host/reconcile.ts
var updatePassActive = false;
var updateRerenderCount = 0;
var lastRenderFailureCount = 0;
function beginUpdatePass() {
  updatePassActive = true;
  updateRerenderCount = 0;
  resetRenderFailures();
}
function endUpdatePass() {
  const count = updateRerenderCount;
  updatePassActive = false;
  updateRerenderCount = 0;
  lastRenderFailureCount = renderFailureTotal();
  return count;
}
function shallowEqualProps(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  if (ak.length !== bk.length) return false;
  for (const k of ak) {
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!Object.is(a[k], b[k])) return false;
  }
  return true;
}
function expandDescriptors(value, out) {
  if (value === null || value === void 0 || typeof value === "boolean") return;
  if (Array.isArray(value)) {
    for (const item of value) expandDescriptors(item, out);
    return;
  }
  const norm = normalizeDescriptor(value);
  if (!norm) return;
  if (norm.kind === "fragment" && Array.isArray(norm.children)) {
  }
  out.push(norm);
}
function isProviderMapEqual(oldScope, norm) {
  const map = /* @__PURE__ */ new Map();
  if (norm.store && typeof norm.store === "object" && typeof norm.store.key === "string") {
    map.set(norm.store.key, norm.store);
  }
  if (norm.stores && typeof norm.stores === "object") {
    for (const k of Object.keys(norm.stores)) {
      const s = norm.stores[k];
      if (s && typeof s === "object" && typeof s.get === "function") map.set(k, s);
    }
  }
  if (oldScope.stores.size !== map.size) return false;
  for (const [k, v] of map) {
    if (!oldScope.stores.has(k) || oldScope.stores.get(k) !== v) return false;
  }
  return true;
}
function mountHmrComponentEntry(norm, parentHost, parentOwner) {
  parentHost.dynamicChildren = true;
  const entry = new CompositeEntry(parentOwner, parentHost);
  entry.entryKind = "component";
  entry.key = getDescriptorKey(norm);
  const proxy = norm.component;
  const props = norm.props || {};
  entry.componentFn = proxy;
  entry.componentProps = props;
  const inst = {
    entry,
    proxy,
    props,
    signature: "",
    renderOwner: null,
    renders: 0,
    failed: false,
    scope: getCurrentProviderScope()
  };
  entry.__mygoHmrInst = inst;
  registerHmrInstance(inst);
  const originalDisposeTree = entry.disposeTree.bind(entry);
  entry.disposeTree = function() {
    unregisterHmrInstance(inst);
    originalDisposeTree();
  };
  renderHmrInstance(inst);
  return entry;
}
function renderHmrInstance(inst) {
  const entry = inst.entry;
  const prevOwner = getCurrentOwner();
  const prevScope = getCurrentProviderScope();
  const nextOwner = new Owner(entry);
  let rendered = null;
  let failed = false;
  const wasRendered = inst.renders > 0;
  setCurrentOwner(nextOwner);
  setCurrentProviderScope(inst.scope);
  try {
    rendered = inst.proxy(inst.props);
  } catch (err) {
    failed = true;
    inst.failed = true;
    reportRenderError(err);
  } finally {
    setCurrentProviderScope(prevScope);
    setCurrentOwner(prevOwner);
  }
  if (failed) {
    nextOwner.dispose();
    inst.signature = inst.proxy.__mygoHmrSignature;
    if (wasRendered && updatePassActive) updateRerenderCount++;
    return false;
  }
  const checkpoint = checkpointOps();
  const created = [];
  let nextChildren = [];
  let mountFailed = false;
  setCurrentOwner(entry);
  try {
    nextChildren = reconcileChildrenInto(
      rendered,
      entry.children,
      entry.parentHost,
      entry,
      { hmrTree: true, providerScope: inst.scope, created }
    );
    entry.parentHost.syncChildren();
  } catch (err) {
    mountFailed = true;
    inst.failed = true;
    reportRenderError(err);
    for (const child of created) {
      try {
        if (!child.disposed) child.disposeTree();
      } catch (_) {
      }
    }
    dropOpsSince(checkpoint);
  } finally {
    setCurrentOwner(prevOwner);
  }
  if (mountFailed) {
    nextOwner.dispose();
    inst.signature = inst.proxy.__mygoHmrSignature;
    if (wasRendered && updatePassActive) updateRerenderCount++;
    return false;
  }
  if (inst.renderOwner) {
    inst.renderOwner.dispose();
    inst.renderOwner = null;
  }
  inst.renderOwner = nextOwner;
  entry.children = nextChildren;
  inst.renders++;
  inst.signature = inst.proxy.__mygoHmrSignature;
  inst.failed = false;
  if (wasRendered && updatePassActive) updateRerenderCount++;
  return true;
}
function entryMatches(entry, norm) {
  if (!entry || entry.disposed) return false;
  const key = getDescriptorKey(norm);
  switch (norm.kind) {
    case "host":
      return entry instanceof HostNode && entry.entryKind === "host" && entry.type === norm.type && entry.key === key;
    case "text":
      return entry instanceof HostNode && entry.entryKind === "text" && entry.key === key;
    case "component": {
      if (isHmrProxy(norm.component)) {
        const inst = entry.__mygoHmrInst;
        return entry instanceof CompositeEntry && !!inst && inst.proxy === norm.component && entry.key === key;
      }
      return entry instanceof CompositeEntry && entry.entryKind === "component" && entry.componentFn === norm.component && entry.key === key;
    }
    case "fragment":
      return entry instanceof CompositeEntry && entry.entryKind === "fragment" && entry.key === key;
    case "show":
      return entry instanceof ShowEntry && entry.key === key;
    case "for":
      return entry instanceof ForEntry;
    case "dynamic":
      return entry instanceof CompositeEntry && entry.entryKind === "dynamic" && entry.componentFn === norm.component && entry.key === key;
    case "provider":
      return entry instanceof ProviderEntry && entry.key === key;
    case "context":
      return entry instanceof ContextEntry && entry.context === norm.context && entry.key === key;
    default:
      return false;
  }
}
function findMatch(norm, oldEntries, used) {
  for (let i = 0; i < oldEntries.length; i++) {
    if (used[i]) continue;
    if (entryMatches(oldEntries[i], norm)) return i;
  }
  return -1;
}
function reconcileChildrenInto(value, oldEntries, parentHost, parentOwner, options) {
  const checkpoint = checkpointOps();
  const norms = [];
  const old = (oldEntries || []).filter((e) => e && !e.disposed);
  const used = new Array(old.length).fill(false);
  const next = [];
  const mounted = [];
  const replaced = [];
  const prevOwner = getCurrentOwner();
  const prevScope = getCurrentProviderScope();
  let succeeded = false;
  try {
    expandDescriptors(value, norms);
    if (options && Object.prototype.hasOwnProperty.call(options, "providerScope")) {
      setCurrentProviderScope(options.providerScope === void 0 ? prevScope : options.providerScope);
    }
    for (const norm of norms) {
      const idx = findMatch(norm, old, used);
      let entry = null;
      if (idx >= 0) {
        used[idx] = true;
        entry = tryReuseEntry(old[idx], norm, parentHost);
        if (entry === null) replaced.push(old[idx]);
      }
      if (!entry) {
        const mountPrevOwner = getCurrentOwner();
        setCurrentOwner(parentOwner);
        if (options && options.hmrTree) enterHmrMount();
        try {
          entry = mountDescriptor(norm, parentHost);
        } finally {
          if (options && options.hmrTree) leaveHmrMount();
          setCurrentOwner(mountPrevOwner);
        }
        if (entry) mounted.push(entry);
      }
      if (entry) next.push(entry);
    }
    succeeded = true;
  } catch (err) {
    for (const entry of mounted) {
      try {
        if (!entry.disposed) entry.disposeTree();
      } catch (_) {
      }
    }
    dropOpsSince(checkpoint);
    throw err;
  } finally {
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  if (succeeded) {
    if (options && options.created) {
      for (const entry of mounted) options.created.push(entry);
    }
    for (const entry of replaced) {
      if (!entry.disposed) entry.disposeTree();
    }
    for (let i = 0; i < old.length; i++) {
      if (!used[i] && !old[i].disposed) old[i].disposeTree();
    }
  }
  return next;
}
function tryReuseEntry(old, norm, parentHost) {
  switch (norm.kind) {
    case "host":
      return tryReuseHost(old, norm);
    case "text":
      return tryReuseText(old, norm);
    case "component": {
      if (isHmrProxy(norm.component)) return tryReuseHmrProxy(old, norm);
      return tryReusePlainComponent(old, norm, parentHost);
    }
    case "fragment": {
      const entry = old;
      const prevOwner = getCurrentOwner();
      setCurrentOwner(entry);
      try {
        entry.children = reconcileChildrenInto(
          norm.children,
          entry.children,
          parentHost,
          entry,
          { hmrTree: true }
        );
      } finally {
        setCurrentOwner(prevOwner);
      }
      parentHost.syncChildren();
      return entry;
    }
    case "show":
      return updateShowEntry(old, norm, parentHost);
    case "for":
      return updateForEntry(old, norm, parentHost);
    case "dynamic":
      return updateDynamicEntry(old, norm, parentHost);
    case "provider":
      return updateProviderEntry(old, norm, parentHost);
    case "context":
      return updateContextEntry(old, norm, parentHost);
    default:
      return null;
  }
}
function tryReuseHost(old, norm) {
  if (old.type !== norm.type) return null;
  const props = norm.props || {};
  const prep = prepareHostProps(props);
  for (const key of prep.boundKeys) {
    if (old.dynamicKeys.indexOf(key) < 0) return null;
  }
  const hasNewChildren = norm.type !== "Text" && norm.type !== "Button" && props.children !== void 0;
  if (hasNewChildren && !old.hasDynamicChildren) return null;
  old.setRef(props.ref !== void 0 ? props.ref : null);
  old.disposeBindings();
  const nextBound = new Set(prep.boundKeys);
  for (const oldKey of old.boundKeys) {
    if (!nextBound.has(oldKey)) {
      old.setProp(oldKey, oldKey === "style" ? 0 : null);
    }
  }
  for (const key of Object.keys(prep.initial)) {
    old.setProp(key, prep.initial[key]);
  }
  if (prep.dynamicProps !== null) {
    for (const [key] of prep.dynamicProps) {
      if (!Object.prototype.hasOwnProperty.call(prep.initial, key)) {
        old.setProp(key, key === "style" ? 0 : null);
      }
    }
  }
  if (prep.dynamicStyle && !Object.prototype.hasOwnProperty.call(prep.initial, "style")) {
    old.setProp("style", 0);
  }
  old.boundKeys = prep.boundKeys;
  bindHostProps(old, prep);
  if (norm.type !== "Text" && norm.type !== "Button") {
    const prevOwner = getCurrentOwner();
    setCurrentOwner(old);
    try {
      if (props.children !== void 0) {
        old.entries = reconcileChildrenInto(
          props.children,
          old.entries || [],
          old,
          old,
          { hmrTree: true }
        );
        old.syncChildren();
      } else if (old.entries && old.entries.length > 0) {
        old.entries = reconcileChildrenInto(void 0, old.entries, old, old, { hmrTree: true });
        old.entries = null;
        old.syncChildren();
      }
    } finally {
      setCurrentOwner(prevOwner);
    }
  }
  if (prep.deferredProps !== null) {
    bindDeferredHostProps(old, prep.deferredProps);
  }
  return old;
}
function tryReuseText(old, norm) {
  if (old.entryKind !== "text") return null;
  const prep = prepareTextValue(norm.value);
  if (prep.tracked && old.dynamicKeys.indexOf("text") < 0) return null;
  old.disposeBindings();
  old.setProp("text", prep.initial);
  old.boundKeys = ["text"];
  bindTextNode(old, prep);
  return old;
}
function tryReuseHmrProxy(old, norm) {
  const inst = old.__mygoHmrInst;
  if (!inst) return null;
  const newProps = norm.props || {};
  const sameProps = shallowEqualProps(inst.props, newProps);
  if (sameProps && inst.signature === inst.proxy.__mygoHmrSignature) {
    return old;
  }
  inst.props = newProps;
  inst.entry.componentProps = newProps;
  renderHmrInstance(inst);
  return old;
}
function tryReusePlainComponent(old, norm, parentHost) {
  const newProps = norm.props || {};
  if (shallowEqualProps(old.componentProps, newProps)) {
    return old;
  }
  if (!old.renderOwner) return null;
  const prevOwner = getCurrentOwner();
  const nextOwner = new Owner(old);
  let rendered = null;
  let failed = false;
  setCurrentOwner(nextOwner);
  try {
    rendered = old.componentFn(newProps);
  } catch (err) {
    failed = true;
    reportRenderError(err);
  } finally {
    setCurrentOwner(prevOwner);
  }
  if (failed) {
    nextOwner.dispose();
    old.componentProps = newProps;
    return old;
  }
  const checkpoint = checkpointOps();
  let nextChildren = [];
  const created = [];
  setCurrentOwner(old);
  try {
    nextChildren = reconcileChildrenInto(rendered, old.children, parentHost, old, {
      hmrTree: true,
      created
    });
    parentHost.syncChildren();
  } catch (err) {
    for (const child of created) {
      try {
        if (!child.disposed) child.disposeTree();
      } catch (_) {
      }
    }
    nextOwner.dispose();
    dropOpsSince(checkpoint);
    throw err;
  } finally {
    setCurrentOwner(prevOwner);
  }
  old.renderOwner.dispose();
  old.renderOwner = nextOwner;
  old.componentProps = newProps;
  old.key = getDescriptorKey(norm);
  old.children = nextChildren;
  return old;
}
function resolveShowOn(when) {
  if (typeof when === "function") return Boolean(when());
  if (when && typeof when === "object" && typeof when.get === "function") {
    return Boolean(when.get());
  }
  return Boolean(when);
}
function updateShowEntry(entry, norm, parentHost) {
  const nextWhen = norm.when;
  const nextChildrenDesc = norm.children;
  const nextFallbackDesc = norm.fallback;
  const nextKey = getDescriptorKey(norm);
  const nextScope = getCurrentProviderScope();
  const on = resolveShowOn(nextWhen);
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(nextScope);
  setCurrentOwner(entry);
  try {
    if (entry.hasBranch && on === entry.lastOn) {
      const nextBranch2 = reconcileChildrenInto(
        on ? nextChildrenDesc : nextFallbackDesc,
        entry.branch,
        parentHost,
        entry,
        { hmrTree: true, providerScope: nextScope }
      );
      if (entry.effect) {
        entry.effect.dispose();
        entry.effect = null;
      }
      entry.when = nextWhen;
      entry.childrenDesc = nextChildrenDesc;
      entry.fallbackDesc = nextFallbackDesc;
      entry.key = nextKey;
      entry.providerScope = nextScope;
      entry.branch = nextBranch2;
      parentHost.syncChildren();
      installShowEffect(entry, parentHost);
      return entry;
    }
    const oldBranch = entry.branch;
    const nextBranch = [];
    const checkpoint = checkpointOps();
    if (entry.reconcileCapable) enterHmrMount();
    try {
      mountChildrenInto(on ? nextChildrenDesc : nextFallbackDesc, nextBranch, parentHost);
    } catch (err) {
      for (const item of nextBranch) {
        try {
          if (!item.disposed) item.disposeTree();
        } catch (_) {
        }
      }
      dropOpsSince(checkpoint);
      throw err;
    } finally {
      if (entry.reconcileCapable) leaveHmrMount();
    }
    if (entry.effect) {
      entry.effect.dispose();
      entry.effect = null;
    }
    entry.when = nextWhen;
    entry.childrenDesc = nextChildrenDesc;
    entry.fallbackDesc = nextFallbackDesc;
    entry.key = nextKey;
    entry.providerScope = nextScope;
    entry.branch = nextBranch;
    entry.lastOn = on;
    entry.hasBranch = true;
    parentHost.syncChildren();
    installShowEffect(entry, parentHost);
    for (const item of oldBranch) {
      if (!item.disposed) item.disposeTree();
    }
  } finally {
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  return entry;
}
function resolveForItems(each) {
  let items;
  if (typeof each === "function") items = each();
  else if (each && typeof each === "object" && typeof each.get === "function") {
    items = each.get();
  } else items = each;
  if (!Array.isArray(items)) {
    items = items === null || items === void 0 ? [] : Array.from(items);
  }
  return items;
}
function updateForEntry(entry, norm, parentHost) {
  const nextEach = norm.each;
  const nextKeyFn = norm.key;
  const nextRender = norm.render;
  const nextScope = getCurrentProviderScope();
  const items = resolveForItems(nextEach);
  const keys = [];
  const seenKeys = /* @__PURE__ */ new Set();
  for (let i = 0; i < items.length; i++) {
    let key = nextKeyFn ? nextKeyFn(items[i], i) : i;
    if (seenKeys.has(key)) {
      reportError(new Error("For: duplicate key " + String(key)));
      key = /* @__PURE__ */ Symbol("duplicate-key");
    }
    seenKeys.add(key);
    keys.push(key);
  }
  const oldMap = /* @__PURE__ */ new Map();
  for (const row of entry.rows) oldMap.set(row.key, row);
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(nextScope);
  if (entry.reconcileCapable) enterHmrMount();
  const checkpoint = checkpointOps();
  const ordered = [];
  const stagedExisting = [];
  const createdRows = [];
  try {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const key = keys[i];
      const existing = oldMap.get(key);
      if (existing) oldMap.delete(key);
      const rowOwner = existing ? existing.owner : new Owner(entry);
      const renderOwner = new Owner(rowOwner);
      const oldRenderOwner = existing ? existing.renderOwner || null : null;
      let rendered = null;
      const prevRowOwner = getCurrentOwner();
      try {
        setCurrentOwner(renderOwner);
        rendered = typeof nextRender === "function" ? nextRender(item, i) : null;
      } catch (err) {
        reportRenderError(err);
      } finally {
        setCurrentOwner(prevRowOwner);
      }
      try {
        const entries = reconcileChildrenInto(
          rendered,
          existing ? existing.entries : [],
          parentHost,
          rowOwner,
          { hmrTree: true, providerScope: nextScope }
        );
        if (existing) {
          const stage = {
            row: existing,
            item,
            entries,
            renderOwner,
            oldRenderOwner
          };
          stagedExisting.push(stage);
          ordered.push({ kind: "existing", stage });
        } else {
          const row = {
            key,
            item,
            owner: rowOwner,
            entries,
            renderOwner
          };
          createdRows.push(row);
          ordered.push({ kind: "new", row });
        }
      } catch (err) {
        renderOwner.dispose();
        if (!existing) rowOwner.dispose();
        throw err;
      }
    }
  } catch (err) {
    for (const stage of stagedExisting) {
      try {
        stage.renderOwner.dispose();
      } catch (_) {
      }
    }
    for (const row of createdRows) {
      try {
        disposeForRow(row);
      } catch (_) {
      }
    }
    dropOpsSince(checkpoint);
    if (entry.reconcileCapable) leaveHmrMount();
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
    throw err;
  }
  if (entry.reconcileCapable) leaveHmrMount();
  setCurrentOwner(prevOwner);
  setCurrentProviderScope(prevScope);
  for (const stage of stagedExisting) {
    stage.row.item = stage.item;
    stage.row.entries = stage.entries;
    stage.row.renderOwner = stage.renderOwner;
  }
  for (const stage of stagedExisting) {
    if (stage.oldRenderOwner && stage.oldRenderOwner !== stage.renderOwner) {
      stage.oldRenderOwner.dispose();
    }
  }
  const nextRows = ordered.map(
    (item) => item.kind === "existing" ? item.stage.row : item.row
  );
  const oldRowsToDispose = Array.from(oldMap.values());
  if (entry.effect) {
    entry.effect.dispose();
    entry.effect = null;
  }
  entry.each = nextEach;
  entry.keyFn = nextKeyFn;
  entry.render = nextRender;
  entry.providerScope = nextScope;
  entry.rows = nextRows;
  parentHost.syncChildren();
  for (const row of oldRowsToDispose) disposeForRow(row);
  installForEffect(entry, parentHost);
  return entry;
}
function updateDynamicEntry(entry, norm, parentHost) {
  const prevOwner = getCurrentOwner();
  setCurrentOwner(entry);
  try {
    let nextDesc;
    if (typeof norm.component === "function") {
      nextDesc = [
        {
          kind: "component",
          component: norm.component,
          props: norm.props !== void 0 ? norm.props : {},
          key: norm.key
        }
      ];
    } else {
      nextDesc = norm.component;
    }
    entry.children = reconcileChildrenInto(nextDesc, entry.children, parentHost, entry, { hmrTree: true });
  } finally {
    setCurrentOwner(prevOwner);
  }
  entry.componentProps = norm.props;
  parentHost.syncChildren();
  return entry;
}
function updateProviderEntry(entry, norm, parentHost) {
  if (!isProviderMapEqual(entry.scope, norm)) return null;
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(entry.scope);
  setCurrentOwner(entry);
  try {
    entry.children = reconcileChildrenInto(norm.children, entry.children, parentHost, entry, {
      hmrTree: true,
      providerScope: entry.scope
    });
  } finally {
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  parentHost.syncChildren();
  return entry;
}
function updateContextEntry(entry, norm, parentHost) {
  const prevOwner = getCurrentOwner();
  entry.key = getDescriptorKey(norm);
  entry.childrenDesc = norm.children;
  entry.valueDesc = norm.value;
  if (isReactiveContextValue(entry.valueDesc)) {
    installContextEffect(entry, parentHost);
    return entry;
  }
  if (entry.effect) {
    entry.effect.dispose();
    entry.effect = null;
  }
  const next = entry.valueDesc;
  if (!entry.hasMounted || !Object.is(next, entry.value)) {
    setOwnerContext(entry, entry.context, next);
    entry.value = next;
    try {
      renderContextChildren(entry, parentHost);
    } catch (err) {
      reportRenderError(err);
    }
    return entry;
  }
  setCurrentOwner(entry);
  try {
    entry.children = reconcileChildrenInto(norm.children, entry.children, parentHost, entry, {
      hmrTree: true
    });
  } finally {
    setCurrentOwner(prevOwner);
  }
  parentHost.syncChildren();
  return entry;
}
function rerenderHmrChangedInstances() {
  beginUpdatePass();
  let changed = 0;
  try {
    const list = hmrInstanceSnapshot();
    for (const inst of list) {
      if (!hasHmrInstance(inst)) continue;
      if (inst.signature !== inst.proxy.__mygoHmrSignature) {
        renderHmrInstance(inst);
      }
    }
    changed = updateRerenderCount;
  } finally {
    endUpdatePass();
  }
  if (changed > 0) flushOps();
  return changed;
}
function disposeHmrModuleComponents(moduleId) {
  const prefix = moduleId + "#";
  const list = hmrInstanceSnapshot();
  let disposed = 0;
  const hosts = [];
  for (const inst of list) {
    if (!hasHmrInstance(inst)) continue;
    if (String(inst.proxy.__mygoHmrId).indexOf(prefix) !== 0) continue;
    const host3 = inst.entry.parentHost;
    inst.entry.disposeTree();
    if (host3 && hosts.indexOf(host3) < 0) hosts.push(host3);
    disposed++;
  }
  for (const host3 of hosts) host3.syncChildren();
  if (disposed > 0) flushOps();
  return disposed;
}
function hmrFailedInstances(owner) {
  return Math.max(lastRenderFailureCount, hmrFailedInstanceCount(owner));
}

// packages/core/src/host/mount.ts
function normalizeDescriptor(desc) {
  if (desc === null || desc === void 0 || typeof desc === "boolean") return null;
  if (typeof desc === "string" || typeof desc === "number") return { kind: "text", value: desc };
  if (typeof desc === "function") return { kind: "text", value: desc };
  if (isSignalLike(desc)) {
    const sig = desc;
    return { kind: "text", value: () => sig.get() };
  }
  if (Array.isArray(desc)) return { kind: "fragment", children: desc };
  if (typeof desc === "object") {
    if (desc.kind) return desc;
    return { kind: "text", value: String(desc) };
  }
  return null;
}
function getDescriptorKey(norm) {
  if (!norm) return void 0;
  if (norm.key !== void 0) {
    if (norm.kind === "for") return void 0;
    return norm.key;
  }
  if (norm.kind === "host" || norm.kind === "fragment") {
    return norm.props && norm.props.key !== void 0 ? norm.props.key : void 0;
  }
  if (norm.kind === "component" && norm.props && norm.props.key !== void 0) {
    return norm.props.key;
  }
  return void 0;
}
var hmrMountDepth = 0;
function enterHmrMount() {
  hmrMountDepth++;
}
function leaveHmrMount() {
  hmrMountDepth--;
}
function isHmrMountActive() {
  return hmrMountDepth > 0;
}
function mountChildrenInto(value, out, parentHost) {
  if (value === null || value === void 0 || typeof value === "boolean") return;
  if (Array.isArray(value)) {
    for (const item of value) mountChildrenInto(item, out, parentHost);
    return;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "function" || isSignalLike(value)) {
    out.push(mountTextValue(value, parentHost, getCurrentOwner() || rootOwner));
    return;
  }
  const norm = normalizeDescriptor(value);
  if (!norm) return;
  const entry = mountDescriptor(norm, parentHost);
  if (entry) out.push(entry);
}
function mountDescriptor(desc, parentHost) {
  const norm = normalizeDescriptor(desc);
  if (!norm) return null;
  const parentOwner = getCurrentOwner() || rootOwner;
  switch (norm.kind) {
    case "host":
      return mountHostEntry(norm, parentHost, parentOwner);
    case "text":
      return mountTextEntry(norm, parentHost, parentOwner);
    case "fragment": {
      const entry = new CompositeEntry(parentOwner, parentHost);
      entry.entryKind = "fragment";
      entry.key = getDescriptorKey(norm);
      const prevOwner = getCurrentOwner();
      setCurrentOwner(entry);
      try {
        mountChildrenInto(norm.children, entry.children, parentHost);
      } finally {
        setCurrentOwner(prevOwner);
      }
      return entry;
    }
    case "component": {
      if (isHmrProxy(norm.component)) {
        return mountHmrComponentEntry(norm, parentHost, parentOwner);
      }
      const entry = new CompositeEntry(parentOwner, parentHost);
      entry.entryKind = "component";
      entry.key = getDescriptorKey(norm);
      entry.componentFn = norm.component;
      entry.componentProps = norm.props || {};
      const prevOwner = getCurrentOwner();
      const hmr = isHmrMountActive();
      const fnOwner = hmr ? new Owner(entry) : entry;
      if (hmr) entry.renderOwner = fnOwner;
      let rendered = null;
      setCurrentOwner(fnOwner);
      try {
        try {
          rendered = norm.component(norm.props || {});
        } catch (err) {
          reportRenderError(err);
        }
      } finally {
        setCurrentOwner(prevOwner);
      }
      setCurrentOwner(entry);
      try {
        mountChildrenInto(rendered, entry.children, parentHost);
      } finally {
        setCurrentOwner(prevOwner);
      }
      return entry;
    }
    case "show":
      return mountShowEntry(norm, parentHost, parentOwner);
    case "for":
      return mountForEntry(norm, parentHost, parentOwner);
    case "dynamic":
      return mountDynamicEntry(norm, parentHost, parentOwner);
    case "provider":
      return mountProviderEntry(norm, parentHost, parentOwner);
    case "context":
      return mountContextEntry(norm, parentHost, parentOwner);
    default:
      return null;
  }
}
function mountHostEntry(desc, _parentHost, parentOwner) {
  const type = desc.type;
  const props = desc.props || {};
  const prep = prepareHostProps(props);
  let createDynamic = prep.dynamicNames;
  if (isHmrMountActive()) {
    const set = new Set(createDynamic || []);
    for (const key of Object.keys(prep.initial)) set.add(key);
    createDynamic = Array.from(set);
  }
  const node = new HostNode(
    type,
    prep.initial,
    false,
    createDynamic !== null && createDynamic.length > 0 ? createDynamic : void 0,
    parentOwner
  );
  node.entryKind = "host";
  node.key = getDescriptorKey(desc);
  node.boundKeys = prep.boundKeys;
  bindHostProps(node, prep);
  node.setRef(props.ref !== void 0 ? props.ref : null);
  const childrenValue = props.children;
  if (type !== "Text" && type !== "Button" && childrenValue !== void 0) {
    const prevOwner = getCurrentOwner();
    setCurrentOwner(node);
    try {
      if (isHmrMountActive()) node.dynamicChildren = true;
      const entries = [];
      node.entries = entries;
      mountChildrenInto(childrenValue, entries, node);
      node.syncChildren();
    } finally {
      setCurrentOwner(prevOwner);
    }
  }
  if (prep.deferredProps !== null) {
    const deferred = prep.deferredProps;
    schedulePostMount(() => bindDeferredHostProps(node, deferred));
  }
  node.sealCreate();
  return node;
}
function mountTextEntry(desc, _parentHost, parentOwner) {
  return mountTextValue(desc.value, _parentHost, parentOwner, getDescriptorKey(desc));
}
function mountTextValue(rawValue, _parentHost, parentOwner, key) {
  const prep = prepareTextValue(rawValue);
  const dynamic = prep.tracked || isHmrMountActive() ? ["text"] : void 0;
  const node = new HostNode("Text", { text: prep.initial }, true, dynamic, parentOwner);
  node.entryKind = "text";
  node.key = key;
  node.boundKeys = ["text"];
  bindTextNode(node, prep);
  node.sealCreate();
  return node;
}
function installShowEffect(entry, parentHost) {
  if (entry.effect) {
    entry.effect.dispose();
    entry.effect = null;
  }
  entry.effect = createOwnedEffect(
    entry,
    () => {
      try {
        let on = false;
        if (typeof entry.when === "function") {
          on = Boolean(entry.when());
        } else if (entry.when && typeof entry.when === "object" && typeof entry.when.get === "function") {
          on = Boolean(entry.when.get());
        } else {
          on = Boolean(entry.when);
        }
        if (entry.hasBranch && on === entry.lastOn) return;
        entry.lastOn = on;
        entry.hasBranch = true;
        const old = entry.branch;
        entry.branch = [];
        const prevOwner = getCurrentOwner();
        const prevScope = setCurrentProviderScope(entry.providerScope);
        setCurrentOwner(entry);
        if (entry.reconcileCapable) enterHmrMount();
        try {
          mountChildrenInto(on ? entry.childrenDesc : entry.fallbackDesc, entry.branch, parentHost);
        } finally {
          if (entry.reconcileCapable) leaveHmrMount();
          setCurrentOwner(prevOwner);
          setCurrentProviderScope(prevScope);
        }
        parentHost.syncChildren();
        for (const item of old) item.disposeTree();
      } catch (err) {
        reportRenderError(err);
      }
    },
    true
  );
}
function mountShowEntry(desc, parentHost, parentOwner) {
  parentHost.dynamicChildren = true;
  const entry = new ShowEntry(parentOwner, parentHost);
  entry.entryKind = "show";
  entry.key = getDescriptorKey(desc);
  entry.when = desc.when;
  entry.childrenDesc = desc.children;
  entry.fallbackDesc = desc.fallback;
  entry.providerScope = getCurrentProviderScope();
  entry.reconcileCapable = isHmrMountActive();
  installShowEffect(entry, parentHost);
  return entry;
}
function createForRow(entry, parentHost, item, index, key) {
  const rowOwner = new Owner(entry);
  const row = { key, item, owner: rowOwner, entries: [], renderOwner: null };
  const reconcile = entry.reconcileCapable || isHmrMountActive();
  const renderOwner = reconcile ? new Owner(rowOwner) : null;
  row.renderOwner = renderOwner;
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(entry.providerScope);
  if (reconcile) enterHmrMount();
  let rendered = null;
  try {
    setCurrentOwner(renderOwner || rowOwner);
    rendered = typeof entry.render === "function" ? entry.render(item, index) : null;
  } catch (err) {
    reportRenderError(err);
  }
  try {
    setCurrentOwner(rowOwner);
    mountChildrenInto(rendered, row.entries, parentHost);
  } catch (err) {
    reportRenderError(err);
  } finally {
    if (reconcile) leaveHmrMount();
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  return row;
}
function disposeForRow(row) {
  for (const e of row.entries) e.disposeTree();
  if (row.renderOwner && row.renderOwner !== row.owner) row.renderOwner.dispose();
  row.owner.dispose();
}
function installForEffect(entry, parentHost) {
  if (entry.effect) {
    entry.effect.dispose();
    entry.effect = null;
  }
  entry.effect = createOwnedEffect(
    entry,
    () => {
      try {
        let items;
        if (typeof entry.each === "function") {
          items = entry.each();
        } else if (entry.each && typeof entry.each === "object" && typeof entry.each.get === "function") {
          items = entry.each.get();
        } else {
          items = entry.each;
        }
        if (!Array.isArray(items)) {
          items = items === null || items === void 0 ? [] : Array.from(items);
        }
        const oldMap = /* @__PURE__ */ new Map();
        for (const row of entry.rows) oldMap.set(row.key, row);
        const nextRows = [];
        const toDispose = [];
        const seenKeys = /* @__PURE__ */ new Set();
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          let key = entry.keyFn ? entry.keyFn(item, i) : i;
          if (seenKeys.has(key)) {
            reportError(new Error("For: duplicate key " + String(key)));
            key = /* @__PURE__ */ Symbol("duplicate-key");
          }
          seenKeys.add(key);
          const existing = oldMap.get(key);
          if (existing && Object.is(existing.item, item)) {
            oldMap.delete(key);
            nextRows.push(existing);
            continue;
          }
          if (existing) {
            oldMap.delete(key);
            toDispose.push(existing);
          }
          nextRows.push(createForRow(entry, parentHost, item, i, key));
        }
        for (const row of Array.from(oldMap.values())) toDispose.push(row);
        entry.rows = nextRows;
        parentHost.syncChildren();
        for (const row of toDispose) disposeForRow(row);
      } catch (err) {
        reportRenderError(err);
      }
    },
    true
  );
}
function mountForEntry(desc, parentHost, parentOwner) {
  parentHost.dynamicChildren = true;
  const entry = new ForEntry(parentOwner, parentHost);
  entry.entryKind = "for";
  entry.each = desc.each;
  entry.keyFn = desc.key;
  entry.render = desc.render;
  entry.providerScope = getCurrentProviderScope();
  entry.reconcileCapable = isHmrMountActive();
  installForEffect(entry, parentHost);
  return entry;
}
function mountDynamicEntry(desc, parentHost, parentOwner) {
  const entry = new CompositeEntry(parentOwner, parentHost);
  entry.entryKind = "dynamic";
  entry.key = getDescriptorKey(desc);
  entry.componentFn = desc.component;
  entry.componentProps = desc.props;
  const prevOwner = getCurrentOwner();
  setCurrentOwner(entry);
  try {
    if (typeof desc.component === "function") {
      try {
        const child = mountDescriptor(
          { kind: "component", component: desc.component, props: desc.props || {}, key: desc.key },
          parentHost
        );
        if (child) entry.children.push(child);
      } catch (err) {
        reportRenderError(err);
      }
    } else {
      try {
        mountChildrenInto(desc.component, entry.children, parentHost);
      } catch (err) {
        reportRenderError(err);
      }
    }
  } finally {
    setCurrentOwner(prevOwner);
  }
  return entry;
}
function mountProviderEntry(desc, parentHost, parentOwner) {
  const entry = new ProviderEntry(parentOwner, parentHost);
  entry.key = getDescriptorKey(desc);
  const map = /* @__PURE__ */ new Map();
  if (desc.store && typeof desc.store === "object" && typeof desc.store.key === "string") {
    map.set(desc.store.key, desc.store);
  }
  if (desc.stores && typeof desc.stores === "object") {
    for (const k of Object.keys(desc.stores)) {
      const s = desc.stores[k];
      if (s && typeof s === "object" && typeof s.get === "function") map.set(k, s);
    }
  }
  entry.stores = { store: desc.store, stores: desc.stores };
  const scope = createProviderScope(getCurrentProviderScope(), map);
  entry.scope = scope;
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(scope);
  setCurrentOwner(entry);
  try {
    mountChildrenInto(desc.children, entry.children, parentHost);
  } finally {
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  return entry;
}
function renderContextChildren(entry, parentHost) {
  const prevOwner = getCurrentOwner();
  const old = entry.children;
  const next = [];
  const hmr = entry.reconcileCapable;
  setCurrentOwner(entry);
  if (hmr) enterHmrMount();
  try {
    mountChildrenInto(entry.childrenDesc, next, parentHost);
  } catch (err) {
    for (const child of next) {
      try {
        child.disposeTree();
      } catch (_) {
      }
    }
    throw err;
  } finally {
    if (hmr) leaveHmrMount();
    setCurrentOwner(prevOwner);
  }
  entry.children = next;
  entry.hasMounted = true;
  parentHost.syncChildren();
  disposeContextEntries(old);
}
function disposeContextEntries(entries) {
  for (const child of entries) {
    if (child.disposed) continue;
    try {
      child.disposeTree();
    } catch (err) {
      reportError(err);
    }
  }
}
function installContextEffect(entry, parentHost) {
  if (entry.effect) {
    entry.effect.dispose();
    entry.effect = null;
  }
  if (!isReactiveContextValue(entry.valueDesc)) {
    const next = entry.valueDesc;
    setOwnerContext(entry, entry.context, next);
    entry.value = next;
    if (!entry.hasMounted) {
      renderContextChildren(entry, parentHost);
    }
    return;
  }
  entry.effect = createOwnedEffect(
    entry,
    () => {
      let next;
      try {
        next = resolveContextValue(entry.valueDesc);
      } catch (err) {
        reportRenderError(err);
        return;
      }
      if (entry.hasMounted && Object.is(next, entry.value)) return;
      setOwnerContext(entry, entry.context, next);
      entry.value = next;
      try {
        renderContextChildren(entry, parentHost);
      } catch (err) {
        reportRenderError(err);
      }
    },
    true
  );
}
function mountContextEntry(desc, parentHost, parentOwner) {
  parentHost.dynamicChildren = true;
  const entry = new ContextEntry(parentOwner, parentHost);
  entry.key = getDescriptorKey(desc);
  entry.context = desc.context;
  entry.valueDesc = desc.value;
  entry.childrenDesc = desc.children;
  entry.reconcileCapable = isHmrMountActive();
  installContextEffect(entry, parentHost);
  return entry;
}

// packages/core/src/entry.ts
function __mountComponent(app, props) {
  let host3 = null;
  const mountProps = props && typeof props === "object" ? props : {};
  const topOwner = new Owner(rootOwner);
  const prevOwner = getCurrentOwner();
  setCurrentOwner(topOwner);
  try {
    host3 = new HostNode("Box", {}, false, void 0, topOwner);
    const desc = { kind: "component", component: app, props: mountProps };
    const entries = [];
    host3.entries = entries;
    setCurrentOwner(host3);
    const child = mountDescriptor(desc, host3);
    if (child) entries.push(child);
    host3.syncChildren();
    host3.sealCreate();
    return host3.id;
  } catch (err) {
    reportError(err);
    if (host3) return host3.id;
    return 0;
  } finally {
    setCurrentOwner(prevOwner);
    flushPostMount();
    flushOps();
  }
}
function __dispatchEvent(cbId, payloadJson) {
  let result;
  try {
    const fn = getCallback(Number(cbId));
    if (!fn) return void 0;
    let payload = null;
    try {
      payload = JSON.parse(String(payloadJson));
    } catch (_) {
      payload = {};
    }
    result = fn(payload);
  } catch (err) {
    reportError(err);
    return void 0;
  } finally {
    flushOps();
  }
  return result;
}
function __flushForTests() {
  flushDirtyEffectsForTests();
  flushOps();
}

// packages/core/src/hmr/sourcemap.ts
import { hmrRegisterSourceMap } from "__mygo_bridge";
function reportHmrSourceMap(moduleId, sourceName, lineOffset, sourceMap) {
  if (!sourceMap) return;
  try {
    hmrRegisterSourceMap(
      String(moduleId),
      String(sourceName || moduleId),
      Number(lineOffset) || 0,
      String(sourceMap)
    );
  } catch (_) {
  }
}

// packages/core/src/hmr/kernel.ts
function createHMRKernel(core) {
  const kernelToken = {};
  const modules = /* @__PURE__ */ new Map();
  const externals = /* @__PURE__ */ Object.create(null);
  let txn = null;
  const stats = {
    generation: 0,
    updates: 0,
    rollbacks: 0,
    disposeErrors: 0,
    acceptErrors: 0,
    lastChangedInstances: 0,
    lastReevaluated: 0,
    lastAccepted: 0,
    lastAppliedStyles: 0
  };
  let lastResult = null;
  const history = [];
  const historyLimit = 50;
  const recordHistory = (entry) => {
    history.push(entry);
    while (history.length > historyLimit) history.shift();
  };
  function summarizePropValue(v) {
    if (v === null) return "null";
    if (v === void 0) return "undefined";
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
  function summarizeProps(props) {
    const out = { keys: [], types: {} };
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
    Fragment: core.Fragment
  };
  function normalizeRelative(fromId, spec) {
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
  function resolveModuleId(base) {
    const candidates = [
      base,
      base + ".tsx",
      base + ".ts",
      base + ".js",
      base + ".jsx",
      base + "/index.tsx",
      base + "/index.ts",
      base + "/index.js"
    ];
    for (const candidate of candidates) {
      if (modules.has(candidate)) return candidate;
    }
    return null;
  }
  function resolveHotSpec(fromId, spec) {
    if (!spec) return null;
    if (spec.charAt(0) === ".") {
      const base = normalizeRelative(fromId, spec);
      return resolveModuleId(base) || base;
    }
    return spec;
  }
  function depSignature(rec, seen) {
    const deps = rec.meta && Array.isArray(rec.meta.deps) ? rec.meta.deps : [];
    if (deps.length === 0) return "";
    const visited = seen || /* @__PURE__ */ new Set();
    visited.add(rec.id);
    const parts = [];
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
  function stateSignature(rec, seen) {
    const visited = seen || /* @__PURE__ */ new Set();
    if (visited.has(rec.id)) return "";
    visited.add(rec.id);
    const parts = [];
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
  function componentSignature(rec, key, target) {
    const components = rec.meta && rec.meta.components && typeof rec.meta.components === "object" ? rec.meta.components : {};
    const componentHash = components[key] || functionText(target);
    const stateTag = stateSignature(rec);
    return rec.initHash + "|" + componentHash + (stateTag ? "|" + stateTag : "");
  }
  function refreshRecordSignatures(rec) {
    for (const [key, proxy] of rec.proxies.entries()) {
      proxy.__mygoHmrSignature = componentSignature(rec, key, proxy.__mygoHmrTarget);
    }
  }
  function evaluateRecord(rec) {
    if (rec.evaluated) return;
    if (rec.evaluating) {
      throw new Error("HMR: circular module dependency involving '" + rec.id + "'");
    }
    rec.evaluating = true;
    rec.evalCount = (rec.evalCount || 0) + 1;
    const moduleObj = { exports: {} };
    const depsSig = depSignature(rec);
    let usedCells = false;
    const prevCtx = setHmrStateContext({
      moduleId: rec.id,
      initHash: rec.initHash,
      depsSig,
      onAccess: () => {
        usedCells = true;
      }
    });
    try {
      rec.factory.call(void 0, moduleObj, moduleObj.exports, makeRequire(rec.id));
    } finally {
      setHmrStateContext(prevCtx);
      rec.evaluating = false;
    }
    const snap = txn && txn.snapshots.has(rec.id) ? txn.snapshots.get(rec.id) : null;
    if (snap) {
      const stateInvalidated = snap.initHash !== rec.initHash || snap.depsSigAtEval !== depsSig;
      if (stateInvalidated && (usedCells || snap.usesCells)) {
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
  function makeRequire(fromId) {
    return function requireModule(spec) {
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
        const rec = modules.get(id);
        if (!rec.evaluated) evaluateRecord(rec);
        return rec.facade;
      }
      throw new Error("HMR: unknown external module '" + spec + "' imported from '" + fromId + "'");
    };
  }
  function getHotApi(rec) {
    if (rec.hotApi) return rec.hotApi;
    const api = {
      accept: function(depsOrCb, cb) {
        let deps = [];
        let callback = null;
        if (typeof depsOrCb === "function") {
          callback = depsOrCb;
        } else {
          if (typeof depsOrCb === "string") deps = [depsOrCb];
          else if (Array.isArray(depsOrCb)) deps = depsOrCb.map((d) => String(d));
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
      dispose: function(fn) {
        if (typeof fn === "function") rec.disposeCbs.push(fn);
        return api;
      },
      decline: function() {
        rec.selfAccept = false;
        rec.selfAcceptCb = null;
        rec.acceptSpecs = [];
        rec.acceptCb = null;
        return api;
      }
    };
    Object.defineProperty(api, "data", {
      enumerable: true,
      configurable: true,
      get: function() {
        return rec.data;
      },
      set: function(value) {
        rec.data = value;
      }
    });
    rec.hotApi = api;
    return api;
  }
  function ensureFacade(rec) {
    if (Object.prototype.hasOwnProperty.call(rec.facade, "__esModule")) return;
    Object.defineProperty(rec.facade, "__esModule", {
      enumerable: false,
      configurable: false,
      get: function() {
        return true;
      }
    });
  }
  function defineFacadeGetter(rec, key) {
    if (Object.prototype.hasOwnProperty.call(rec.facade, key)) return;
    Object.defineProperty(rec.facade, key, {
      enumerable: true,
      configurable: true,
      get: function() {
        return rec.values[key];
      }
    });
  }
  function installExports(rec, rawExports) {
    ensureFacade(rec);
    const components = rec.meta && rec.meta.components && typeof rec.meta.components === "object" ? rec.meta.components : {};
    const values = /* @__PURE__ */ Object.create(null);
    const names = rawExports && (typeof rawExports === "object" || typeof rawExports === "function") ? Object.getOwnPropertyNames(rawExports) : [];
    const present = /* @__PURE__ */ new Set();
    for (const key of names) {
      if (key === "__esModule" || key === "__mygoHmrFacade") continue;
      let value;
      try {
        value = rawExports[key];
      } catch (_) {
        value = void 0;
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
  function snapshotRecord(rec) {
    if (!txn || txn.snapshots.has(rec.id)) return;
    const proxySnap = /* @__PURE__ */ new Map();
    for (const [key, proxy] of rec.proxies) {
      proxySnap.set(key, {
        target: proxy.__mygoHmrTarget,
        signature: proxy.__mygoHmrSignature,
        renders: proxy.__mygoHmrRenders
      });
    }
    const snap = {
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
      stateEpoch: rec.stateEpoch
    };
    txn.snapshots.set(rec.id, snap);
  }
  function verifyUpdateBaseline(generation, info) {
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
        "HMR: baseline generation mismatch: update expects base " + base + " but kernel is at generation " + stats.generation
      );
    }
    if (generation !== base + 1) {
      throw new Error(
        "HMR: generation jump/skip: update generation " + generation + " must be " + (base + 1) + " after base generation " + base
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
        "HMR: prevHashes baseline mismatch: update expects " + prevKeys.length + " modules but kernel has " + currentKeys.length
      );
    }
    for (const id of currentKeys) {
      if (!Object.prototype.hasOwnProperty.call(prev, id)) {
        throw new Error("HMR: prevHashes baseline mismatch: missing module '" + id + "'");
      }
      const rec = modules.get(id);
      const expected = String(prev[id]);
      if (expected !== rec.hash) {
        throw new Error(
          "HMR: prevHashes baseline mismatch for module '" + id + "': update expects hash " + expected + " but kernel has " + rec.hash
        );
      }
    }
  }
  function begin(generation, info) {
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
      allIds: new Set(active || []),
      snapshots: /* @__PURE__ */ new Map(),
      added: [],
      stateCellsSnapshot: snapshotHmrStateCells(),
      styleDefs: /* @__PURE__ */ new Map()
    };
  }
  function styles(defs) {
    if (!txn) throw new Error("HMR: styles() called outside an update transaction");
    if (!defs || typeof defs !== "object" || Array.isArray(defs)) {
      throw new Error("HMR: styles() expects a map of style sites");
    }
    for (const site of Object.keys(defs)) {
      const raw = defs[site];
      let spec = raw;
      if (raw && typeof raw === "object" && !Array.isArray(raw) && Object.prototype.hasOwnProperty.call(raw, "spec")) {
        spec = raw.spec;
      }
      if (spec !== null && spec !== void 0) {
        if (typeof spec !== "object" || Array.isArray(spec)) {
          throw new Error("HMR: style site '" + site + "' expects an object or null spec");
        }
        if (txn.generation > 0) validateHmrStyleSpec(spec);
      }
      txn.styleDefs.set(site, spec);
    }
  }
  function module(id, hash, initHash, meta, factory, sourceInfo) {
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
    let rec;
    if (existing) {
      snapshotRecord(existing);
      existing.hash = hash;
      existing.initHash = initHash;
      existing.meta = meta || {};
      existing.factory = factory;
      existing.evaluated = false;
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
        rawExports: void 0,
        values: /* @__PURE__ */ Object.create(null),
        proxies: /* @__PURE__ */ new Map(),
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
        stateEpoch: 0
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
  function abort() {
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
        renderFailures: 0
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
  function moduleAcceptsDep(rec, depId) {
    for (const spec of rec.acceptSpecs) {
      if (resolveHotSpec(rec.id, spec) === depId) return true;
    }
    return false;
  }
  function buildImporters() {
    const importers = /* @__PURE__ */ new Map();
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
  function topoSort(ids) {
    const order = [];
    const state = /* @__PURE__ */ new Map();
    const visit = (id) => {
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
  function callDisposeFor(oldRawExports, disposeCbs, data) {
    for (const fn of disposeCbs) {
      try {
        fn(data);
      } catch (err) {
        stats.disposeErrors++;
        reportError(err);
      }
    }
    if (!oldRawExports) return;
    let dispose;
    try {
      dispose = oldRawExports.__hmr_dispose;
    } catch (_) {
      dispose = void 0;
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
  function invokeAccept(rec, note, ctx) {
    const cb = note.self ? rec.selfAcceptCb : rec.acceptCb;
    if (typeof cb !== "function") return;
    try {
      cb(ctx);
    } catch (err) {
      stats.acceptErrors++;
      reportError(err);
    }
  }
  function end() {
    if (!txn) throw new Error("HMR: end() called without an update transaction");
    const current = txn;
    const commitGeneration = current.generation > 0;
    const removed = [];
    const changedIDs = [];
    for (const [id, rec] of modules.entries()) {
      if (!current.allIds.has(id)) {
        removed.push(rec);
      } else if (current.snapshots.has(id)) {
        changedIDs.push(id);
      }
    }
    const addedIDs = current.added.map((rec) => rec.id).filter((id) => current.allIds.has(id) && modules.has(id));
    const removedIDs = removed.map((rec) => rec.id);
    const directChanged = /* @__PURE__ */ new Set();
    for (const id of changedIDs) directChanged.add(id);
    for (const id of addedIDs) directChanged.add(id);
    for (const id of removedIDs) directChanged.add(id);
    const reevalIDs = /* @__PURE__ */ new Set();
    const accepted = [];
    const acceptSeen = /* @__PURE__ */ new Set();
    if (commitGeneration) {
      const importers = buildImporters();
      const reevaluated = /* @__PURE__ */ new Map();
      const propagateQueue = [];
      const queued = /* @__PURE__ */ new Set();
      const pushQueue = (id) => {
        if (queued.has(id)) return;
        queued.add(id);
        propagateQueue.push(id);
      };
      for (const id of directChanged) pushQueue(id);
      while (propagateQueue.length > 0) {
        const sourceId = propagateQueue.shift();
        const sourceRec = modules.get(sourceId);
        if (sourceRec && sourceRec.selfAccept) {
          if (changedIDs.indexOf(sourceId) >= 0 || reevaluated.has(sourceId)) {
            const key = "self:" + sourceId;
            if (!acceptSeen.has(key)) {
              acceptSeen.add(key);
              accepted.push({ moduleId: sourceId, depId: null, self: true });
            }
          }
          continue;
        }
        if (sourceId === current.entry && !sourceRec) continue;
        const list = importers.get(sourceId) || [];
        for (const importerId of list) {
          if (!current.allIds.has(importerId)) continue;
          const importer = modules.get(importerId);
          if (!importer) continue;
          if (directChanged.has(importerId)) {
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
      const order = topoSort(reevalIDs);
      for (const id of order) {
        const rec = modules.get(id);
        if (!rec) continue;
        evaluateRecord(rec);
      }
      for (const rec of modules.values()) {
        refreshRecordSignatures(rec);
      }
    }
    txn = null;
    const postCommitValue = (_label, fallback, fn) => {
      try {
        return fn();
      } catch (err) {
        reportError(err);
        return fallback;
      }
    };
    const postCommit = (_label, fn) => {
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
    const disposedIDs = [];
    const disposedSeen = /* @__PURE__ */ new Set();
    const pushDisposed = (id) => {
      if (disposedSeen.has(id)) return;
      disposedSeen.add(id);
      disposedIDs.push(id);
    };
    postCommit("dispose-old", () => {
      for (const id of changedIDs) {
        const snap = current.snapshots.get(id);
        const rec = modules.get(id);
        if (snap && rec) {
          callDisposeFor(snap.rawExports, snap.disposeCbs || [], rec.data);
          pushDisposed(id);
        }
      }
      for (const id of Array.from(reevalIDs)) {
        const snap = current.snapshots.get(id);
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
          data: rec.data
        };
        invokeAccept(rec, note, ctx);
      }
    });
    if (commitGeneration) {
      stats.generation = current.generation;
      stats.updates++;
    }
    postCommit("stores", () => commitStoreTransaction(commitGeneration));
    let appliedStyleSites = [];
    postCommit("styles", () => {
      if (current.styleDefs.size > 0) {
        const defs = /* @__PURE__ */ Object.create(null);
        for (const [site, spec] of current.styleDefs) defs[site] = spec;
        appliedStyleSites = applyHmrStyleSites(defs);
      }
    });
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
      const acceptedNames = accepted.map(
        (n) => n.self ? n.moduleId : n.moduleId + "<-" + n.depId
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
        renderFailures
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
        renderFailures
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
        accepted: accepted.map((n) => n.self ? n.moduleId : n.moduleId + "<-" + n.depId),
        styles: appliedStyleSites,
        rerendered,
        preserved,
        renderFailures
      };
    }
    return lastResult;
  }
  function mount(entryId, props) {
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
  function statsJson() {
    const moduleStats = {};
    const renders = {};
    for (const [id, rec] of modules.entries()) {
      moduleStats[id] = {
        hash: rec.hash,
        initHash: rec.initHash,
        evals: rec.evalCount || 0,
        deps: rec.meta && Array.isArray(rec.meta.deps) ? rec.meta.deps : [],
        components: rec.meta && rec.meta.components ? rec.meta.components : {},
        exports: Object.keys(rec.values).sort(),
        selfAccept: !!rec.selfAccept,
        acceptSpecs: rec.acceptSpecs.slice()
      };
      for (const [key, proxy] of rec.proxies.entries()) {
        renders[id + "#" + key] = proxy.__mygoHmrRenders || 0;
      }
    }
    const instances2 = hmrInstanceSnapshot().map((inst) => ({
      id: inst.proxy.__mygoHmrId,
      proxyId: inst.proxy.__mygoHmrId,
      signature: inst.signature || "",
      renders: inst.renders,
      failed: inst.failed,
      hostId: inst.entry && inst.entry.parentHost ? inst.entry.parentHost.id : 0,
      props: summarizeProps(inst.props)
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
      instances: instances2,
      history,
      lastResult
    });
  }
  function probe(name) {
    return globalThis[String(name)];
  }
  function external(spec, ns) {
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
    probe
  };
}
export {
  Badge,
  Box,
  Button,
  ButtonBase,
  Canvas,
  Checkbox,
  CheckboxBase,
  Column,
  ComboboxBase,
  Dialog,
  DialogBase,
  Divider,
  Draw,
  DrawOver,
  Dynamic,
  For,
  Fragment,
  FragmentComponent,
  Grid,
  Icon,
  Image,
  Input,
  List,
  Menu,
  OneTimeCodeInput,
  Overlay,
  Popover,
  PopoverBase,
  Popup,
  Portal,
  Presence,
  Progress,
  RadioBase,
  RadioGroup,
  RangeSlider,
  RichText,
  Row,
  ScrollView,
  Select,
  ShaderBox,
  Shortcut,
  Show,
  Sidebar,
  Slider,
  Spinner,
  Split,
  StoreProvider,
  Svg,
  Switch,
  SwitchBase,
  Table,
  Tabs,
  TabsBase,
  Text,
  ThemeProvider,
  ThemeScope,
  TitleBar,
  Toast,
  Toggle,
  ToggleBase,
  Tree,
  createHMRKernel as __createHMRKernel,
  __dispatchEvent,
  __flushForTests,
  __mountComponent,
  __mygo_core_metrics,
  __mygo_devtools_set_enabled,
  __mygo_export_dev_state,
  __mygo_hmr_state,
  __mygo_hmr_style,
  __mygo_restore_dev_state,
  __mygo_store_apply,
  __mygo_store_reset,
  __mygo_tsx_meta__,
  afterNextFrame,
  animatedNumber,
  batch,
  buildVirtualOffsets,
  createContext,
  createRef,
  createStore,
  defineDevState,
  effect,
  host2 as host,
  jsx,
  jsxDEV,
  jsxs,
  listStores,
  measureText,
  memo,
  nearestPoint,
  onCleanup,
  projectVelocity,
  ref,
  resetAllStores,
  resetStore,
  rubberBand,
  signal,
  useContext,
  useStore,
  useTheme,
  useThemeToken,
  useTokens,
  virtualGridRange,
  virtualRange,
  virtualScrollToIndex,
  widget,
  windowSize
};
