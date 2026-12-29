// Instance-level explicit stores and Provider scopes (Phase 5 M2).
//
// createStore(key, initial, opts) registers a keyed reactive store in the
// Session-wide store registry. Stores survive same-Session HMR (the registry
// object is not recreated by module re-evaluation) and cross-Reload via the
// Go InstanceStore bridge (values are JSON-shaped and synced on every write).
// Version mismatches reset or migrate explicitly; resetOn controls whether a
// store resets on HMR, Reload, or never (default). Provider scopes let a
// subtree supply named stores to descendants through useStore().
import * as bridge from "__mygo_bridge";
import { reportError } from "./errors";
import { signal, type Signal } from "./reactive";

export type StoreResetOn = "hmr" | "reload" | "never";

export interface StoreOptions<T> {
  /** Schema version of the stored value (default 1). */
  version?: number;
  /**
   * Migrate a value persisted with an older version. Called when the stored
   * version differs from options.version. If omitted (or if it throws), the
   * store resets to initial() and reports a diagnostic.
   */
  migrate?: (value: any, fromVersion: number, toVersion: number) => T;
  /** When to reset to initial(): "hmr", "reload", or "never" (default). */
  resetOn?: StoreResetOn;
}

export interface Store<T> {
  readonly key: string;
  readonly version: number;
  get(): T;
  peek(): T;
  set(value: T | ((prev: T) => T)): void;
  update(fn: (prev: T) => T): void;
  reset(): void;
  subscribe(fn: (value: T) => void): () => void;
}

interface StoreRecord<T = any> {
  key: string;
  version: number;
  resetOn: StoreResetOn;
  initial: () => T;
  migrate: ((value: any, fromVersion: number, toVersion: number) => T) | undefined;
  sig: Signal<T>;
  listeners: Set<(value: T) => void>;
  syncedJSON: string;
  /** Cached public handle so createStore(key) returns one stable object. */
  handle: Store<T> | null;
}

const registry = new Map<string, StoreRecord>();
let syncSuspended = false;
let dirtyKeys = new Set<string>();
let pendingDeletes = new Set<string>();
let txnSnapshot: Map<string, any> | null = null;

interface StoreBridgeContext {
  mode: string;
  generation: number;
}

function safeJSON(value: any): string {
  try {
    return JSON.stringify(value);
  } catch (_) {
    return "";
  }
}

function bridgeSnapshot(): Record<string, any> {
  try {
    const raw = typeof (bridge as any).storeSnapshot === "function" ? (bridge as any).storeSnapshot() : "";
    if (!raw || typeof raw !== "string") return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_) {
    return {};
  }
}

function bridgeContext(): StoreBridgeContext {
  try {
    const raw = typeof (bridge as any).storeContext === "function" ? (bridge as any).storeContext() : "";
    if (raw && typeof raw === "string") {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return { mode: String(parsed.mode || "load"), generation: Number(parsed.generation) || 1 };
      }
    }
  } catch (_) {
    // ignore malformed context
  }
  return { mode: "load", generation: 1 };
}

function reportDiagnostic(key: string, reason: string): void {
  try {
    if (typeof (bridge as any).storeDiagnostic === "function") {
      (bridge as any).storeDiagnostic(key, reason);
    }
  } catch (_) {
    // diagnostics are best effort
  }
}

function entryJSON(rec: StoreRecord): string {
  return safeJSON({ version: rec.version, value: rec.sig.peek() });
}

function syncRecord(rec: StoreRecord): void {
  if (syncSuspended) {
    pendingDeletes.delete(rec.key);
    dirtyKeys.add(rec.key);
    return;
  }
  const json = entryJSON(rec);
  if (json === "" || json === rec.syncedJSON) return;
  rec.syncedJSON = json;
  try {
    if (typeof (bridge as any).storeSet === "function") {
      (bridge as any).storeSet(rec.key, { version: rec.version, value: rec.sig.peek() });
    }
  } catch (_) {
    // host sync is best effort in unit tests without a Go store host
  }
}

function deletePersistedRecord(rec: StoreRecord): void {
  if (syncSuspended) {
    pendingDeletes.add(rec.key);
    dirtyKeys.delete(rec.key);
    return;
  }
  rec.syncedJSON = "";
  // A delete must win over any queued sync from the same transaction (for
  // example a resetOn:"hmr" store written during re-evaluation) so the initial
  // value is not written back to the host as a resurrection.
  dirtyKeys.delete(rec.key);
  pendingDeletes.delete(rec.key);
  try {
    if (typeof (bridge as any).storeDelete === "function") {
      (bridge as any).storeDelete(rec.key);
    }
  } catch (_) {
    // host sync is best effort in unit tests without a Go store host
  }
}

function resetRecord(rec: StoreRecord): void {
  const next = initialValue(rec, rec.key);
  if (!Object.is(rec.sig.peek(), next)) {
    rec.sig.set(next);
    notify(rec, next);
  }
  deletePersistedRecord(rec);
}

function notify(rec: StoreRecord, value: any): void {
  if (rec.listeners.size === 0) return;
  for (const fn of Array.from(rec.listeners)) {
    try {
      fn(value);
    } catch (_) {
      // listener errors are isolated from store writes
    }
  }
}

function initialValue(rec: { initial: () => any }, key: string): any {
  try {
    return rec.initial();
  } catch (err) {
    reportDiagnostic(key, "initializer threw: " + String(err));
    throw err;
  }
}

function resolveStoredValue(
  key: string,
  initial: () => any,
  version: number,
  migrate: StoreOptions<any>["migrate"],
  stored: any,
  resetByReload: boolean
): { value: any; storedJSON: string } {
  if (stored === undefined || stored === null || typeof stored !== "object") {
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

function makeHandle<T>(rec: StoreRecord<T>): Store<T> {
  return {
    get key() {
      return rec.key;
    },
    get version() {
      return rec.version;
    },
    get: () => rec.sig.get(),
    peek: () => rec.sig.peek(),
    set: (value: T | ((prev: T) => T)) => {
      const next =
        typeof value === "function"
          ? (value as (prev: T) => T)(rec.sig.peek())
          : value;
      if (Object.is(rec.sig.peek(), next)) return;
      rec.sig.set(next);
      notify(rec, next);
      syncRecord(rec);
    },
    update: (fn: (prev: T) => T) => {
      const next = fn(rec.sig.peek());
      if (Object.is(rec.sig.peek(), next)) return;
      rec.sig.set(next);
      notify(rec, next);
      syncRecord(rec);
    },
    reset: () => {
      resetRecord(rec);
    },
    subscribe: (fn: (value: T) => void) => {
      if (typeof fn !== "function") return () => {};
      rec.listeners.add(fn);
      return () => rec.listeners.delete(fn);
    },
  };
}

function getOrCreateHandle<T>(rec: StoreRecord<T>): Store<T> {
  if (rec.handle === null) {
    rec.handle = makeHandle(rec);
  }
  return rec.handle;
}

function normalizeOptions<T>(options: StoreOptions<T> | undefined, version?: number): {
  version: number;
  migrate: StoreOptions<T>["migrate"];
  resetOn: StoreResetOn;
} {
  const v = version !== undefined ? version : options && options.version !== undefined ? options.version : 1;
  const resetOn = options && options.resetOn ? options.resetOn : "never";
  if (resetOn !== "hmr" && resetOn !== "reload" && resetOn !== "never") {
    throw new Error("createStore: invalid resetOn " + String(resetOn));
  }
  return {
    version: Math.max(1, Math.floor(Number(v) || 1)),
    migrate: options ? options.migrate : undefined,
    resetOn,
  };
}

/**
 * Create or reuse an instance-level reactive store keyed by a stable string.
 * The initial function is only called when there is no compatible persisted
 * value. Values must be JSON-shaped to survive Reload and host reads.
 */
export function createStore<T>(
  key: string,
  initial: T | (() => T),
  options?: StoreOptions<T>
): Store<T> {
  const storeKey = String(key || "");
  if (!storeKey) throw new Error("createStore: key must be a non-empty string");
  const opts = normalizeOptions(options);
  const initialFn = (typeof initial === "function" ? initial : () => initial) as () => T;
  let rec = registry.get(storeKey);
  if (rec) {
    if (rec.version !== opts.version || rec.resetOn !== opts.resetOn) {
      // Module re-evaluation changed store options in the same Session: treat
      // it like a persisted entry with a schema change and reset/migrate.
      const stored = { version: rec.version, value: rec.sig.peek() };
      const resolved = resolveStoredValue(
        storeKey,
        initialFn,
        opts.version,
        opts.migrate,
        stored,
        false
      );
      rec.version = opts.version;
      rec.resetOn = opts.resetOn;
      rec.initial = initialFn as any;
      rec.migrate = opts.migrate as any;
      if (!Object.is(rec.sig.peek(), resolved.value)) {
        rec.sig.set(resolved.value);
        notify(rec, resolved.value);
      }
      rec.syncedJSON = resolved.storedJSON;
      syncRecord(rec);
    }
    return getOrCreateHandle(rec as StoreRecord<T>) as Store<T>;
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
    initial: initialFn as any,
    migrate: opts.migrate as any,
    sig: signal(resolved.value),
    listeners: new Set(),
    syncedJSON: resolved.storedJSON,
    handle: null,
  };
  registry.set(storeKey, rec);
  syncRecord(rec);
  return getOrCreateHandle(rec as StoreRecord<T>) as Store<T>;
}

/** Reset one registered store to its initial value; returns false if unknown. */
export function resetStore(key: string): boolean {
  const rec = registry.get(String(key));
  if (!rec) return false;
  resetRecord(rec);
  return true;
}

/** Reset every registered store to its initial value. */
export function resetAllStores(): void {
  for (const rec of registry.values()) {
    resetRecord(rec);
  }
}

/** List registered store keys in this Session. */
export function listStores(): string[] {
  return Array.from(registry.keys()).sort();
}

/** @internal Look up a registered store handle by key. */
export function getRegisteredStore<T = any>(key: string): Store<T> | undefined {
  const rec = registry.get(String(key));
  return rec ? getOrCreateHandle(rec as StoreRecord<T>) : undefined;
}

// ---------------------------------------------------------------------------
// Provider scope

export interface ProviderScope {
  parent: ProviderScope | null;
  stores: Map<string, Store<any>>;
}

let currentScope: ProviderScope | null = null;

export function getCurrentProviderScope(): ProviderScope | null {
  return currentScope;
}

export function setCurrentProviderScope(scope: ProviderScope | null): ProviderScope | null {
  const prev = currentScope;
  currentScope = scope;
  return prev;
}

export function createProviderScope(
  parent: ProviderScope | null,
  stores: Map<string, Store<any>>
): ProviderScope {
  return { parent, stores };
}

export function withProviderScope<T>(scope: ProviderScope | null, fn: () => T): T {
  const prev = currentScope;
  currentScope = scope;
  try {
    return fn();
  } finally {
    currentScope = prev;
  }
}

export function lookupStoreInScope(key: string): Store<any> | undefined {
  for (let scope = currentScope; scope; scope = scope.parent) {
    const hit = scope.stores.get(key);
    if (hit) return hit;
  }
  return getRegisteredStore(key);
}

/** Provider descriptor: supplies stores to descendant components by key. */
export function StoreProvider(props: any = {}): any {
  return {
    kind: "provider",
    store: props.store,
    stores: props.stores,
    children: props.children,
    key: props.key,
  };
}

/**
 * Resolve a store from the current Provider scope (falling back to the
 * Session store registry) or return the passed store handle unchanged.
 * Call during component setup/render only.
 */
export function useStore<T>(store: Store<T>): Store<T>;
export function useStore<T = any>(key: string): Store<T> | undefined;
export function useStore<T = any>(arg: Store<T> | string): Store<T> | undefined {
  if (arg && typeof arg === "object" && typeof (arg as any).get === "function") {
    return arg as Store<T>;
  }
  if (typeof arg === "string") {
    return lookupStoreInScope(arg) as Store<T> | undefined;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// HMR transaction integration (used by hmr/kernel.ts; not public API)

export function beginStoreTransaction(): void {
  txnSnapshot = new Map();
  for (const [key, rec] of registry) {
    txnSnapshot.set(key, {
      rec,
      value: rec.sig.peek(),
      version: rec.version,
      resetOn: rec.resetOn,
      initial: rec.initial,
      migrate: rec.migrate,
      syncedJSON: rec.syncedJSON,
    });
  }
  syncSuspended = true;
  dirtyKeys.clear();
  pendingDeletes.clear();
}

export function abortStoreTransaction(): void {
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

export function commitStoreTransaction(resetOnHMR: boolean): void {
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

/** @internal HMR diagnostic snapshot of registered stores (no raw values). */
export function storeRegistrySnapshot(): Array<{ key: string; version: number; resetOn: StoreResetOn }> {
  return Array.from(registry.values()).map((rec) => ({
    key: rec.key,
    version: rec.version,
    resetOn: rec.resetOn,
  }));
}

/**
 * @internal Host store injection hook: apply a JSON {version, value} entry to
 * a registered store (or leave it pending for future createStore via the Go
 * snapshot). Called through module export __mygo_store_apply.
 */
export function __mygo_store_apply(key: string, entryJSON: any): void {
  const storeKey = String(key || "");
  if (!storeKey) return;
  let entry: any = null;
  try {
    entry =
      typeof entryJSON === "string"
        ? JSON.parse(entryJSON)
        : entryJSON && typeof entryJSON === "object"
          ? entryJSON
          : null;
  } catch (_) {
    return;
  }
  if (!entry || typeof entry !== "object") return;
  if (entry.deleted === true) {
    const rec = registry.get(storeKey);
    if (rec) resetRecord(rec);
    return;
  }
  const rec = registry.get(storeKey);
  if (!rec) {
    // Not created in this Session yet: future createStore reads the Go
    // InstanceStore snapshot through the bridge. Nothing else to do.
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

/** @internal Host store reset hook: reset a registered store to initial. */
export function __mygo_store_reset(key: string): void {
  resetStore(String(key || ""));
}
