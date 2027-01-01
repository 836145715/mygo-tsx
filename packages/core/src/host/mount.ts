// Descriptor mounting: normalize JSX/component descriptors, mount host/text
// entries, reactive props/styles/events and Show/For/Dynamic/Provider control
// flow. Under HMR trees (isHmrMountActive) host children are created with the
// dynamic "children" marker and plain components get a separate render owner
// so host/reconcile.ts can reuse entries without remounting them.
import { reportError, reportRenderError } from "../errors";
import { isSignalLike } from "../text";
import {
  Owner,
  rootOwner,
  getCurrentOwner,
  setCurrentOwner,
  createOwnedEffect,
} from "../reactive";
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
  isReactiveContextValue,
  resolveContextValue,
  setOwnerContext,
} from "../context";
import {
  prepareHostProps,
  bindHostProps,
  bindDeferredHostProps,
  schedulePostMount,
  prepareTextValue,
  bindTextNode,
} from "./props";
import {
  getCurrentProviderScope,
  setCurrentProviderScope,
  createProviderScope,
  withProviderScope,
  type ProviderScope,
  type Store,
} from "../store";
import { isHmrProxy } from "../hmr/registry";
import { mountHmrComponentEntry } from "./reconcile";

export function normalizeDescriptor(desc: any): any {
  if (desc === null || desc === undefined || typeof desc === "boolean") return null;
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

// Descriptor identity key used by HMR tree reconciliation. JSX passes key as
// the third jsx() argument; manual descriptors may carry props.key.
export function getDescriptorKey(norm: any): any {
  if (!norm) return undefined;
  if (norm.key !== undefined) {
    if (norm.kind === "for") return undefined; // For.key is the row key function
    return norm.key;
  }
  if (norm.kind === "host" || norm.kind === "fragment") {
    return norm.props && norm.props.key !== undefined ? norm.props.key : undefined;
  }
  if (norm.kind === "component" && norm.props && norm.props.key !== undefined) {
    return norm.props.key;
  }
  return undefined;
}

// Global depth counter: >0 while mounting under an HMR component render so
// host nodes can be reconciled/reused in-place on later updates.
let hmrMountDepth = 0;

export function enterHmrMount(): void {
  hmrMountDepth++;
}

export function leaveHmrMount(): void {
  hmrMountDepth--;
}

export function isHmrMountActive(): boolean {
  return hmrMountDepth > 0;
}

export function mountChildrenInto(value: any, out: Entry[], parentHost: HostNode): void {
  if (value === null || value === undefined || typeof value === "boolean") return;
  if (Array.isArray(value)) {
    for (const item of value) mountChildrenInto(item, out, parentHost);
    return;
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "function" ||
    isSignalLike(value)
  ) {
    out.push(mountTextValue(value, parentHost, getCurrentOwner() || rootOwner));
    return;
  }
  const norm = normalizeDescriptor(value);
  if (!norm) return;
  const entry = mountDescriptor(norm, parentHost);
  if (entry) out.push(entry);
}

export function mountDescriptor(desc: any, parentHost: HostNode): Entry | null {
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
      const fnOwner: Owner = hmr ? new Owner(entry) : entry;
      if (hmr) entry.renderOwner = fnOwner;
      let rendered: any = null;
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
      // Child entries are owned by the stable component entry (not the
      // per-render effects owner), so a later reconcile can preserve them.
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

export function mountHostEntry(desc: any, _parentHost: HostNode, parentOwner: Owner): Entry {
  const type: string = desc.type;
  const props: Record<string, any> = desc.props || {};
  const prep = prepareHostProps(props);
  let createDynamic = prep.dynamicNames;
  if (isHmrMountActive()) {
    // HMR-tree host nodes may be reused with changed static props; mark all
    // initial prop keys dynamic so adapter builders bind reactive signals and
    // later setProp updates take effect without rebuilding the node.
    const set = new Set<string>(createDynamic || []);
    for (const key of Object.keys(prep.initial)) set.add(key);
    createDynamic = Array.from(set);
  }
  const node = new HostNode(
    type,
    prep.initial,
    false,
    createDynamic !== null && createDynamic.length > 0 ? createDynamic : undefined,
    parentOwner
  );
  node.entryKind = "host";
  node.key = getDescriptorKey(desc);
  node.boundKeys = prep.boundKeys;
  bindHostProps(node, prep);
  node.setRef(props.ref !== undefined ? props.ref : null);

  // Container children
  const childrenValue = props.children;
  if (type !== "Text" && type !== "Button" && childrenValue !== undefined) {
    const prevOwner = getCurrentOwner();
    setCurrentOwner(node);
    try {
      if (isHmrMountActive()) node.dynamicChildren = true;
      const entries: Entry[] = [];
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

export function mountTextEntry(desc: any, _parentHost: HostNode, parentOwner: Owner): Entry {
  return mountTextValue(desc.value, _parentHost, parentOwner, getDescriptorKey(desc));
}

export function mountTextValue(
  rawValue: any,
  _parentHost: HostNode,
  parentOwner: Owner,
  key?: any
): Entry {
  const prep = prepareTextValue(rawValue);
  const dynamic = prep.tracked || isHmrMountActive() ? ["text"] : undefined;
  const node = new HostNode("Text", { text: prep.initial }, true, dynamic, parentOwner);
  node.entryKind = "text";
  node.key = key;
  node.boundKeys = ["text"];
  bindTextNode(node, prep);
  node.sealCreate();
  return node;
}

export function installShowEffect(entry: ShowEntry, parentHost: HostNode): void {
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

export function mountShowEntry(desc: any, parentHost: HostNode, parentOwner: Owner): Entry {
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

export function createForRow(
  entry: ForEntry,
  parentHost: HostNode,
  item: any,
  index: number,
  key: any
): ForRow {
  const rowOwner = new Owner(entry);
  const row: ForRow = { key, item, owner: rowOwner, entries: [], renderOwner: null };
  const reconcile = entry.reconcileCapable || isHmrMountActive();
  const renderOwner: Owner | null = reconcile ? new Owner(rowOwner) : null;
  row.renderOwner = renderOwner;
  const prevOwner = getCurrentOwner();
  const prevScope = setCurrentProviderScope(entry.providerScope);
  if (reconcile) enterHmrMount();
  let rendered: any = null;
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

export function disposeForRow(row: ForRow): void {
  for (const e of row.entries) e.disposeTree();
  if (row.renderOwner && row.renderOwner !== row.owner) row.renderOwner.dispose();
  row.owner.dispose();
}

export function installForEffect(entry: ForEntry, parentHost: HostNode): void {
  if (entry.effect) {
    entry.effect.dispose();
    entry.effect = null;
  }
  entry.effect = createOwnedEffect(
    entry,
    () => {
      try {
        let items: any[];
        if (typeof entry.each === "function") {
          items = entry.each();
        } else if (entry.each && typeof entry.each === "object" && typeof entry.each.get === "function") {
          items = entry.each.get();
        } else {
          items = entry.each;
        }
        if (!Array.isArray(items)) {
          items = items === null || items === undefined ? [] : Array.from(items as any);
        }
        const oldMap = new Map<any, ForRow>();
        for (const row of entry.rows) oldMap.set(row.key, row);
        const nextRows: ForRow[] = [];
        const toDispose: ForRow[] = [];
        const seenKeys = new Set<any>();
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          let key: any = entry.keyFn ? entry.keyFn(item, i) : i;
          if (seenKeys.has(key)) {
            reportError(new Error("For: duplicate key " + String(key)));
            key = Symbol("duplicate-key");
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

export function mountForEntry(desc: any, parentHost: HostNode, parentOwner: Owner): Entry {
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

export function mountDynamicEntry(desc: any, parentHost: HostNode, parentOwner: Owner): Entry {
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

export function mountProviderEntry(desc: any, parentHost: HostNode, parentOwner: Owner): Entry {
  const entry = new ProviderEntry(parentOwner, parentHost);
  entry.key = getDescriptorKey(desc);
  const map = new Map<string, Store<any>>();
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
  const scope: ProviderScope = createProviderScope(getCurrentProviderScope(), map);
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

// Context Provider entries: provide a value to the mounted subtree through
// the owner chain. Reactive values (getter/Signal) update and remount the
// subtree when they change; static values reconcile children normally.
export function renderContextChildren(entry: ContextEntry, parentHost: HostNode): void {
  const prevOwner = getCurrentOwner();
  const old = entry.children;
  const next: Entry[] = [];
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
        // best-effort cleanup of partially mounted context children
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

export function disposeContextEntries(entries: Entry[]): void {
  for (const child of entries) {
    if (child.disposed) continue;
    try {
      child.disposeTree();
    } catch (err) {
      reportError(err);
    }
  }
}

export function installContextEffect(entry: ContextEntry, parentHost: HostNode): void {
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
      let next: any;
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

export function mountContextEntry(desc: any, parentHost: HostNode, parentOwner: Owner): Entry {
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

// Re-export the provider scope helper for components that render outside the
// mount pipeline (for tests/utilities).
export { withProviderScope };
