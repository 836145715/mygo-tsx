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
import { reportError, reportRenderError, resetRenderFailures, renderFailureTotal } from "../errors";
import {
  Owner,
  getCurrentOwner,
  setCurrentOwner,
} from "../reactive";
import { checkpointOps, dropOpsSince, flushOps } from "../bridge-ops";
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
  ContextEntry,
  type Entry,
  type ForRow,
} from "./entries";
import {
  prepareHostProps,
  bindHostProps,
  bindDeferredHostProps,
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
  installContextEffect,
  renderContextChildren,
  disposeForRow,
} from "./mount";
import { isReactiveContextValue, setOwnerContext } from "../context";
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
  /** Optional collector for entries newly mounted during a successful call. */
  created?: Entry[];
}

let updatePassActive = false;
let updateRerenderCount = 0;
let lastRenderFailureCount = 0;

function beginUpdatePass(): void {
  updatePassActive = true;
  updateRerenderCount = 0;
  resetRenderFailures();
}

function endUpdatePass(): number {
  const count = updateRerenderCount;
  updatePassActive = false;
  updateRerenderCount = 0;
  lastRenderFailureCount = renderFailureTotal();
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
    reportRenderError(err);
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
  const checkpoint = checkpointOps();
  const created: Entry[] = [];
  let nextChildren: Entry[] = [];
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
        // best-effort cleanup of partially mounted entries
      }
    }
    dropOpsSince(checkpoint);
  } finally {
    setCurrentOwner(prevOwner);
  }
  if (mountFailed) {
    // Evaluate/reconcile before replacing: keep the old render owner/children
    // and cleanup registrations when the new branch failed to mount.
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
    case "context":
      return entry instanceof ContextEntry && entry.context === norm.context && entry.key === key;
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
  const checkpoint = checkpointOps();
  const norms: any[] = [];
  const old = (oldEntries || []).filter((e) => e && !e.disposed);
  const used = new Array<boolean>(old.length).fill(false);
  const next: Entry[] = [];
  const mounted: Entry[] = [];
  const replaced: Entry[] = [];
  const prevOwner = getCurrentOwner();
  const prevScope = getCurrentProviderScope();
  let succeeded = false;
  try {
    expandDescriptors(value, norms);
    if (options && Object.prototype.hasOwnProperty.call(options, "providerScope")) {
      setCurrentProviderScope(options.providerScope === undefined ? prevScope : options.providerScope);
    }
    for (const norm of norms) {
      const idx = findMatch(norm, old, used);
      let entry: Entry | null = null;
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
        // best-effort cleanup of partially mounted entries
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
    case "context":
      return updateContextEntry(old as ContextEntry, norm, parentHost);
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
  old.setRef(props.ref !== undefined ? props.ref : null);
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
  if (prep.deferredProps !== null) {
    bindDeferredHostProps(old, prep.deferredProps);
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
  let nextChildren: Entry[] = [];
  const created: Entry[] = [];
  setCurrentOwner(old);
  try {
    nextChildren = reconcileChildrenInto(rendered, old.children, parentHost, old, {
      hmrTree: true,
      created,
    });
    parentHost.syncChildren();
  } catch (err) {
    for (const child of created) {
      try {
        if (!child.disposed) child.disposeTree();
      } catch (_) {
        // best-effort cleanup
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

function resolveShowOn(when: any): boolean {
  if (typeof when === "function") return Boolean(when());
  if (when && typeof when === "object" && typeof when.get === "function") {
    return Boolean(when.get());
  }
  return Boolean(when);
}

function updateShowEntry(entry: ShowEntry, norm: any, parentHost: HostNode): Entry {
  // Evaluate the new condition before replacing entry fields or disposing the
  // old effect; a throwing callback leaves the old Show intact and functional.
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
      const nextBranch = reconcileChildrenInto(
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
      entry.branch = nextBranch;
      parentHost.syncChildren();
      installShowEffect(entry, parentHost);
      return entry;
    }
    // New branch: mount it before touching the old branch/effect so a mount
    // failure keeps the previous branch live.
    const oldBranch = entry.branch;
    const nextBranch: Entry[] = [];
    const checkpoint = checkpointOps();
    if (entry.reconcileCapable) enterHmrMount();
    try {
      mountChildrenInto(on ? nextChildrenDesc : nextFallbackDesc, nextBranch, parentHost);
    } catch (err) {
      for (const item of nextBranch) {
        try {
          if (!item.disposed) item.disposeTree();
        } catch (_) {
          // best-effort cleanup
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

function resolveForItems(each: any): any[] {
  let items: any[];
  if (typeof each === "function") items = each();
  else if (each && typeof each === "object" && typeof each.get === "function") {
    items = each.get();
  } else items = each;
  if (!Array.isArray(items)) {
    items = items === null || items === undefined ? [] : Array.from(items as any);
  }
  return items;
}

function updateForEntry(entry: ForEntry, norm: any, parentHost: HostNode): Entry {
  // Evaluate each/keys before replacing fields or disposing the old effect.
  const nextEach = norm.each;
  const nextKeyFn = norm.key;
  const nextRender = norm.render;
  const nextScope = getCurrentProviderScope();
  const items = resolveForItems(nextEach);
  const keys: any[] = [];
  const seenKeys = new Set<any>();
  for (let i = 0; i < items.length; i++) {
    let key: any = nextKeyFn ? nextKeyFn(items[i], i) : i;
    if (seenKeys.has(key)) {
      reportError(new Error("For: duplicate key " + String(key)));
      key = Symbol("duplicate-key");
    }
    seenKeys.add(key);
    keys.push(key);
  }

  const oldMap = new Map<any, ForRow>();
  for (const row of entry.rows) oldMap.set(row.key, row);
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(nextScope);
  if (entry.reconcileCapable) enterHmrMount();

  interface StagedExisting {
    row: ForRow;
    item: any;
    entries: Entry[];
    renderOwner: Owner;
    oldRenderOwner: Owner | null;
  }
  const checkpoint = checkpointOps();
  const ordered: Array<{ kind: "existing"; stage: StagedExisting } | { kind: "new"; row: ForRow }> = [];
  const stagedExisting: StagedExisting[] = [];
  const createdRows: ForRow[] = [];
  try {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const key = keys[i];
      const existing = oldMap.get(key);
      if (existing) oldMap.delete(key);
      const rowOwner = existing ? existing.owner : new Owner(entry);
      const renderOwner = new Owner(rowOwner);
      const oldRenderOwner = existing ? existing.renderOwner || null : null;
      let rendered: any = null;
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
          const stage: StagedExisting = {
            row: existing,
            item,
            entries,
            renderOwner,
            oldRenderOwner,
          };
          stagedExisting.push(stage);
          ordered.push({ kind: "existing", stage });
        } else {
          const row: ForRow = {
            key,
            item,
            owner: rowOwner,
            entries,
            renderOwner,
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
        // best-effort cleanup
      }
    }
    for (const row of createdRows) {
      try {
        disposeForRow(row);
      } catch (_) {
        // best-effort cleanup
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

  // Commit staged rows only after every row rendered/reconciled successfully.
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
  const nextRows: ForRow[] = ordered.map((item) =>
    item.kind === "existing" ? item.stage.row : item.row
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

function updateContextEntry(entry: ContextEntry, norm: any, parentHost: HostNode): Entry {
  const prevOwner = getCurrentOwner();
  entry.key = getDescriptorKey(norm);
  entry.childrenDesc = norm.children;
  entry.valueDesc = norm.value;
  if (isReactiveContextValue(entry.valueDesc)) {
    // Recreate the value watcher (disposes the old effect first); the effect
    // re-renders only when the resolved value actually changes.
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
      hmrTree: true,
    });
  } finally {
    setCurrentOwner(prevOwner);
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

export function hmrFailedInstances(owner?: any): number {
  // Include render errors from Show/For branches and plain function components
  // captured during the update pass, not only failed HMR proxy instances.
  return Math.max(lastRenderFailureCount, hmrFailedInstanceCount(owner));
}

export { withProviderScope };
