// HMR component instance management and descriptor-tree reconciliation
// (Phase 5 M2).
//
// When an HMR proxy instance rerenders (signature or props changed), its
// previous child entry list is reconciled against the new rendered descriptors:
// host/text nodes of the same kind/key are reused in place (node IDs preserved
// and prop bindings rebuilt), unchanged child component proxies (same proxy +
// key + shallow-equal props + unchanged signature) are left completely
// untouched, changed props rerender in place, and keyed/unkeyed moves are
// matched without remounting. Show/For/Provider entries reconcile their
// branches/rows scopes. Removed entries are disposed after the new list is
// assembled.
import { reportError } from "../errors";
import {
  Owner,
  getCurrentOwner,
  setCurrentOwner,
} from "../reactive";
import { flushOps } from "../bridge-ops";
import {
  isHmrProxy,
  registerHmrInstance,
  unregisterHmrInstance,
  hasHmrInstance,
  hmrInstanceSnapshot,
  hmrFailedInstanceCount,
  type HmrInstance,
  type HmrProxy,
} from "../hmr/registry";
import {
  HostNode,
  CompositeEntry,
  ShowEntry,
  ForEntry,
  ProviderEntry,
  type Entry,
  type ForRow,
} from "./entries";
import {
  prepareHostProps,
  bindHostProps,
  prepareTextValue,
  bindTextNode,
} from "./props";
import {
  normalizeDescriptor,
  getDescriptorKey,
  mountDescriptor,
  mountChildrenInto,
  enterHmrMount,
  leaveHmrMount,
  installShowEffect,
  installForEffect,
  disposeForRow,
} from "./mount";
import {
  getCurrentProviderScope,
  setCurrentProviderScope,
  withProviderScope,
  type ProviderScope,
  type Store,
} from "../store";

interface ReconcileOptions {
  hmrTree: boolean;
  /** When set (including null), reconcile runs under this provider scope. */
  providerScope?: ProviderScope | null;
}

let updatePassActive = false;
let updateRerenderCount = 0;

function beginUpdatePass(): void {
  updatePassActive = true;
  updateRerenderCount = 0;
}

function endUpdatePass(): number {
  const count = updateRerenderCount;
  updatePassActive = false;
  updateRerenderCount = 0;
  return count;
}

function shallowEqualProps(a: any, b: any): boolean {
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

function expandDescriptors(value: any, out: any[]): void {
  if (value === null || value === undefined || typeof value === "boolean") return;
  if (Array.isArray(value)) {
    for (const item of value) expandDescriptors(item, out);
    return;
  }
  const norm = normalizeDescriptor(value);
  if (!norm) return;
  if (norm.kind === "fragment" && Array.isArray(norm.children)) {
    // Keep fragment descriptors so old fragment entries match/reconcile;
    // normalizeDescriptor only wraps arrays when passed directly.
  }
  out.push(norm);
}

function isProviderMapEqual(oldScope: ProviderScope, norm: any): boolean {
  const map = new Map<string, Store<any>>();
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

export function mountHmrComponentEntry(norm: any, parentHost: HostNode, parentOwner: Owner): Entry {
  // A hot rerender may replace this host's direct children, so the parent host
  // must carry the "children" dynamic marker in its create op before sealing.
  parentHost.dynamicChildren = true;
  const entry = new CompositeEntry(parentOwner, parentHost);
  entry.entryKind = "component";
  entry.key = getDescriptorKey(norm);
  const proxy = norm.component as HmrProxy;
  const props = norm.props || {};
  entry.componentFn = proxy;
  entry.componentProps = props;
  const inst: HmrInstance = {
    entry,
    proxy,
    props,
    signature: "",
    renderOwner: null,
    renders: 0,
    failed: false,
    scope: getCurrentProviderScope(),
  };
  (entry as any).__mygoHmrInst = inst;
  registerHmrInstance(inst);
  const originalDisposeTree = entry.disposeTree.bind(entry);
  entry.disposeTree = function () {
    unregisterHmrInstance(inst);
    originalDisposeTree();
  };
  renderHmrInstance(inst);
  return entry;
}

export function renderHmrInstance(inst: HmrInstance): boolean {
  const entry = inst.entry;
  const prevOwner = getCurrentOwner();
  const prevScope = getCurrentProviderScope();
  const nextOwner = new Owner(entry);
  let rendered: any = null;
  let failed = false;
  const wasRendered = inst.renders > 0;
  setCurrentOwner(nextOwner);
  setCurrentProviderScope(inst.scope);
  try {
    rendered = inst.proxy(inst.props);
  } catch (err) {
    failed = true;
    inst.failed = true;
    reportError(err);
  } finally {
    setCurrentProviderScope(prevScope);
    setCurrentOwner(prevOwner);
  }
  if (failed) {
    // Keep the previous branch/UI intact when the component function throws;
    // record the attempted signature so unrelated updates do not retry it and
    // a later signature-changing update can recover.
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
  let mountFailed = false;
  setCurrentOwner(entry);
  try {
    entry.children = reconcileChildrenInto(
      rendered,
      entry.children,
      entry.parentHost,
      entry,
      { hmrTree: true, providerScope: inst.scope }
    );
    entry.parentHost.syncChildren();
  } catch (err) {
    mountFailed = true;
    inst.failed = true;
    reportError(err);
  } finally {
    setCurrentOwner(prevOwner);
  }
  inst.renders++;
  inst.signature = inst.proxy.__mygoHmrSignature;
  if (!mountFailed) inst.failed = false;
  if (wasRendered && updatePassActive) updateRerenderCount++;
  return !inst.failed;
}

function entryMatches(entry: Entry, norm: any): boolean {
  if (!entry || entry.disposed) return false;
  const key = getDescriptorKey(norm);
  switch (norm.kind) {
    case "host":
      return entry instanceof HostNode && entry.entryKind === "host" && entry.type === norm.type && entry.key === key;
    case "text":
      return entry instanceof HostNode && entry.entryKind === "text" && entry.key === key;
    case "component": {
      if (isHmrProxy(norm.component)) {
        const inst = (entry as any).__mygoHmrInst as HmrInstance | undefined;
        return entry instanceof CompositeEntry && !!inst && inst.proxy === norm.component && entry.key === key;
      }
      return (
        entry instanceof CompositeEntry &&
        entry.entryKind === "component" &&
        entry.componentFn === norm.component &&
        entry.key === key
      );
    }
    case "fragment":
      return entry instanceof CompositeEntry && entry.entryKind === "fragment" && entry.key === key;
    case "show":
      return entry instanceof ShowEntry && entry.key === key;
    case "for":
      return entry instanceof ForEntry;
    case "dynamic":
      return (
        entry instanceof CompositeEntry &&
        entry.entryKind === "dynamic" &&
        entry.componentFn === norm.component &&
        entry.key === key
      );
    case "provider":
      return entry instanceof ProviderEntry && entry.key === key;
    default:
      return false;
  }
}

function findMatch(norm: any, oldEntries: Entry[], used: boolean[]): number {
  for (let i = 0; i < oldEntries.length; i++) {
    if (used[i]) continue;
    if (entryMatches(oldEntries[i], norm)) return i;
  }
  return -1;
}

/**
 * Reconcile old child entries against a new rendered descriptor value.
 * Mutates/reuses matched entries in place, mounts new entries as needed, and
 * disposes unmatched old entries after assembling the new list.
 */
export function reconcileChildrenInto(
  value: any,
  oldEntries: Entry[],
  parentHost: HostNode,
  parentOwner: Owner,
  options: ReconcileOptions
): Entry[] {
  const norms: any[] = [];
  expandDescriptors(value, norms);
  const old = (oldEntries || []).filter((e) => e && !e.disposed);
  const used = new Array<boolean>(old.length).fill(false);
  const next: Entry[] = [];
  const prevOwner = getCurrentOwner();
  const prevScope = getCurrentProviderScope();
  if (options && Object.prototype.hasOwnProperty.call(options, "providerScope")) {
    setCurrentProviderScope(options.providerScope === undefined ? prevScope : options.providerScope);
  }
  try {
    for (const norm of norms) {
      const idx = findMatch(norm, old, used);
      let entry: Entry | null = null;
      if (idx >= 0) {
        used[idx] = true;
        entry = tryReuseEntry(old[idx], norm, parentHost);
        if (entry === null) old[idx].disposeTree();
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
      }
      if (entry) next.push(entry);
    }
  } finally {
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  for (let i = 0; i < old.length; i++) {
    if (!used[i]) old[i].disposeTree();
  }
  return next;
}

function tryReuseEntry(old: Entry, norm: any, parentHost: HostNode): Entry | null {
  switch (norm.kind) {
    case "host":
      return tryReuseHost(old as HostNode, norm);
    case "text":
      return tryReuseText(old as HostNode, norm);
    case "component": {
      if (isHmrProxy(norm.component)) return tryReuseHmrProxy(old, norm);
      return tryReusePlainComponent(old as CompositeEntry, norm, parentHost);
    }
    case "fragment": {
      const entry = old as CompositeEntry;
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
      return updateShowEntry(old as ShowEntry, norm, parentHost);
    case "for":
      return updateForEntry(old as ForEntry, norm, parentHost);
    case "dynamic":
      return updateDynamicEntry(old as CompositeEntry, norm, parentHost);
    case "provider":
      return updateProviderEntry(old as ProviderEntry, norm, parentHost);
    default:
      return null;
  }
}

function tryReuseHost(old: HostNode, norm: any): Entry | null {
  if (old.type !== norm.type) return null;
  const props: Record<string, any> = norm.props || {};
  const prep = prepareHostProps(props);
  for (const key of prep.boundKeys) {
    if (old.dynamicKeys.indexOf(key) < 0) return null;
  }
  const hasNewChildren =
    norm.type !== "Text" && norm.type !== "Button" && props.children !== undefined;
  if (hasNewChildren && !old.hasDynamicChildren) return null;
  old.disposeBindings();
  const nextBound = new Set<string>(prep.boundKeys);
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
      if (props.children !== undefined) {
        old.entries = reconcileChildrenInto(
          props.children,
          old.entries || [],
          old,
          old,
          { hmrTree: true }
        );
        old.syncChildren();
      } else if (old.entries && old.entries.length > 0) {
        old.entries = reconcileChildrenInto(undefined, old.entries, old, old, { hmrTree: true });
        old.entries = null;
        old.syncChildren();
      }
    } finally {
      setCurrentOwner(prevOwner);
    }
  }
  return old;
}

function tryReuseText(old: HostNode, norm: any): Entry | null {
  if (old.entryKind !== "text") return null;
  const prep = prepareTextValue(norm.value);
  if (prep.tracked && old.dynamicKeys.indexOf("text") < 0) return null;
  old.disposeBindings();
  old.setProp("text", prep.initial);
  old.boundKeys = ["text"];
  bindTextNode(old, prep);
  return old;
}

function tryReuseHmrProxy(old: Entry, norm: any): Entry | null {
  const inst = (old as any).__mygoHmrInst as HmrInstance | undefined;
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

function tryReusePlainComponent(
  old: CompositeEntry,
  norm: any,
  parentHost: HostNode
): Entry | null {
  const newProps = norm.props || {};
  if (shallowEqualProps(old.componentProps, newProps)) {
    return old;
  }
  if (!old.renderOwner) return null;
  const prevOwner = getCurrentOwner();
  const nextOwner = new Owner(old);
  let rendered: any = null;
  let failed = false;
  setCurrentOwner(nextOwner);
  try {
    rendered = old.componentFn(newProps);
  } catch (err) {
    failed = true;
    reportError(err);
  } finally {
    setCurrentOwner(prevOwner);
  }
  if (failed) {
    nextOwner.dispose();
    old.componentProps = newProps;
    return old;
  }
  old.renderOwner.dispose();
  old.renderOwner = nextOwner;
  old.componentProps = newProps;
  old.key = getDescriptorKey(norm);
  setCurrentOwner(old);
  try {
    old.children = reconcileChildrenInto(rendered, old.children, parentHost, old, { hmrTree: true });
  } finally {
    setCurrentOwner(prevOwner);
  }
  parentHost.syncChildren();
  return old;
}

function updateShowEntry(entry: ShowEntry, norm: any, parentHost: HostNode): Entry {
  if (entry.effect) {
    entry.effect.dispose();
    entry.effect = null;
  }
  entry.when = norm.when;
  entry.childrenDesc = norm.children;
  entry.fallbackDesc = norm.fallback;
  entry.key = getDescriptorKey(norm);
  entry.providerScope = getCurrentProviderScope();
  let on = false;
  if (typeof entry.when === "function") on = Boolean(entry.when());
  else if (entry.when && typeof entry.when === "object" && typeof entry.when.get === "function") {
    on = Boolean(entry.when.get());
  } else on = Boolean(entry.when);

  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(entry.providerScope);
  setCurrentOwner(entry);
  try {
    if (entry.hasBranch && on === entry.lastOn) {
      entry.branch = reconcileChildrenInto(
        on ? entry.childrenDesc : entry.fallbackDesc,
        entry.branch,
        parentHost,
        entry,
        { hmrTree: true, providerScope: entry.providerScope }
      );
      parentHost.syncChildren();
    } else {
      const old = entry.branch;
      const mounted: Entry[] = [];
      if (entry.reconcileCapable) enterHmrMount();
      try {
        mountChildrenInto(on ? entry.childrenDesc : entry.fallbackDesc, mounted, parentHost);
      } finally {
        if (entry.reconcileCapable) leaveHmrMount();
      }
      entry.branch = mounted;
      entry.lastOn = on;
      entry.hasBranch = true;
      parentHost.syncChildren();
      for (const item of old) item.disposeTree();
    }
  } finally {
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  installShowEffect(entry, parentHost);
  return entry;
}

function updateForEntry(entry: ForEntry, norm: any, parentHost: HostNode): Entry {
  if (entry.effect) {
    entry.effect.dispose();
    entry.effect = null;
  }
  entry.each = norm.each;
  entry.keyFn = norm.key;
  entry.render = norm.render;
  entry.providerScope = getCurrentProviderScope();
  let items: any[];
  if (typeof entry.each === "function") items = entry.each();
  else if (entry.each && typeof entry.each === "object" && typeof entry.each.get === "function") {
    items = entry.each.get();
  } else items = entry.each;
  if (!Array.isArray(items)) items = items === null || items === undefined ? [] : Array.from(items as any);

  const oldMap = new Map<any, ForRow>();
  for (const row of entry.rows) oldMap.set(row.key, row);
  const nextRows: ForRow[] = [];
  const toDispose: ForRow[] = [];
  const seenKeys = new Set<any>();
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(entry.providerScope);
  if (entry.reconcileCapable) enterHmrMount();
  try {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      let key: any = entry.keyFn ? entry.keyFn(item, i) : i;
      if (seenKeys.has(key)) {
        reportError(new Error("For: duplicate key " + String(key)));
        key = Symbol("duplicate-key");
      }
      seenKeys.add(key);
      const existing = oldMap.get(key);
      if (existing) oldMap.delete(key);
      let rendered: any = null;
      const rowOwner = existing ? existing.owner : new Owner(entry);
      const prevRowOwner = getCurrentOwner();
      let renderOwner: Owner | null = existing ? existing.renderOwner || null : null;
      if (existing && renderOwner) {
        renderOwner.dispose();
      }
      if (existing ? !!existing.renderOwner : entry.reconcileCapable || true) {
        // Rows in reconciled For entries always keep a per-render owner so a
        // future update can refresh row output without disposing child entries.
        renderOwner = new Owner(rowOwner);
      }
      try {
        setCurrentOwner(renderOwner || rowOwner);
        rendered = typeof entry.render === "function" ? entry.render(item, i) : null;
      } catch (err) {
        reportError(err);
      } finally {
        setCurrentOwner(prevRowOwner);
      }
      let entries: Entry[] = existing ? existing.entries : [];
      if (!existing) {
        entries = reconcileChildrenInto(rendered, [], parentHost, rowOwner, {
          hmrTree: true,
          providerScope: entry.providerScope,
        });
        nextRows.push({ key, item, owner: rowOwner, entries, renderOwner });
      } else {
        entries = reconcileChildrenInto(rendered, entries, parentHost, rowOwner, {
          hmrTree: true,
          providerScope: entry.providerScope,
        });
        existing.item = item;
        existing.entries = entries;
        existing.renderOwner = renderOwner;
        nextRows.push(existing);
      }
    }
  } finally {
    if (entry.reconcileCapable) leaveHmrMount();
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  for (const row of Array.from(oldMap.values())) toDispose.push(row);
  entry.rows = nextRows;
  parentHost.syncChildren();
  for (const row of toDispose) disposeForRow(row);
  installForEffect(entry, parentHost);
  return entry;
}

function updateDynamicEntry(entry: CompositeEntry, norm: any, parentHost: HostNode): Entry {
  const prevOwner = getCurrentOwner();
  setCurrentOwner(entry);
  try {
    let nextDesc: any;
    if (typeof norm.component === "function") {
      nextDesc = [
        {
          kind: "component",
          component: norm.component,
          props: norm.props !== undefined ? norm.props : {},
          key: norm.key,
        },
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

function updateProviderEntry(entry: ProviderEntry, norm: any, parentHost: HostNode): Entry | null {
  if (!isProviderMapEqual(entry.scope, norm)) return null;
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(entry.scope);
  setCurrentOwner(entry);
  try {
    entry.children = reconcileChildrenInto(norm.children, entry.children, parentHost, entry, {
      hmrTree: true,
      providerScope: entry.scope,
    });
  } finally {
    setCurrentOwner(prevOwner);
    setCurrentProviderScope(prevScope);
  }
  parentHost.syncChildren();
  return entry;
}

// rerenderHmrChangedInstances rerenders only mounted HMR proxy instances whose
// kernel signature changed. Returns how many instances rerendered during this
// pass (existing instances only; first mounts of new children do not count).
export function rerenderHmrChangedInstances(): number {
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

// disposeHmrModuleComponents disposes any still-mounted component instances
// whose stable proxy belongs to a removed module. Usually an importer rerender
// already disposes them; this catches orphaned instances safely.
export function disposeHmrModuleComponents(moduleId: string): number {
  const prefix = moduleId + "#";
  const list = hmrInstanceSnapshot();
  let disposed = 0;
  const hosts: HostNode[] = [];
  for (const inst of list) {
    if (!hasHmrInstance(inst)) continue;
    if (String(inst.proxy.__mygoHmrId).indexOf(prefix) !== 0) continue;
    const host = inst.entry.parentHost;
    inst.entry.disposeTree();
    if (host && hosts.indexOf(host) < 0) hosts.push(host);
    disposed++;
  }
  for (const host of hosts) host.syncChildren();
  if (disposed > 0) flushOps();
  return disposed;
}

export function hmrFailedInstances(): number {
  return hmrFailedInstanceCount();
}

export { withProviderScope };
