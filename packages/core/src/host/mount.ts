// Descriptor mounting: normalize JSX/component descriptors, mount host/text
// entries, reactive props/styles/events and Show/For/Dynamic control flow.
import { reportError } from "../errors";
import { isSignalLike, normalizeText } from "../text";
import {
  Owner,
  rootOwner,
  getCurrentOwner,
  setCurrentOwner,
  type SignalImpl,
  createOwnedEffect,
  createSeededEffect,
  captureValue,
  captureText,
} from "../reactive";
import {
  internStyle,
  hasStyleFieldGetters,
  mergeAnimStyle,
  resolveStyleGetter,
  captureStyle,
} from "../style";
import {
  registerCallback,
  unregisterCallback,
  hasCallback,
  opAddEvent,
  flushOps,
} from "../bridge-ops";
import {
  isHmrProxy,
  registerHmrInstance,
  unregisterHmrInstance,
  hasHmrInstance,
  hmrInstanceSnapshot,
  type HmrInstance,
} from "../hmr/registry";
import {
  CONTROLLED_KEYS,
  HostNode,
  CompositeEntry,
  ShowEntry,
  ForEntry,
  type Entry,
  type ForRow,
} from "./entries";

function normalizeDescriptor(desc: any): any {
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

function mountChildrenInto(value: any, out: Entry[], parentHost: HostNode): void {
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
      const prevOwner = getCurrentOwner();
      setCurrentOwner(entry);
      try {
        let rendered: any = null;
        try {
          rendered = norm.component(norm.props || {});
        } catch (err) {
          reportError(err);
        }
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
    default:
      return null;
  }
}

const ANIM_PROP_KEYS = ["enter", "exit", "animate", "matchId"];
const EMPTY_CONTROLLED: Array<[string, () => any]> = [];

// ---------------------------------------------------------------------------
// Phase 5 HMR component instances. A stable proxy component mounts through the
// same descriptor pipeline but records an HmrInstance whose renderOwner owns
// the effects/cleanups/host nodes created by the latest render. Only proxies
// whose kernel signature changed are rerendered on a hot update; unchanged
// instances are left untouched. Non-HMR components never enter this path.

function mountHmrComponentEntry(norm: any, parentHost: HostNode, parentOwner: Owner): Entry {
  // A hot rerender may replace this host's direct children, so the parent host
  // must carry the "children" dynamic marker in its create op before sealing.
  parentHost.dynamicChildren = true;
  const entry = new CompositeEntry(parentOwner, parentHost);
  const proxy = norm.component;
  const inst: HmrInstance = {
    entry,
    proxy,
    props: norm.props || {},
    signature: proxy.__mygoHmrSignature,
    renderOwner: null,
    renders: 0,
    failed: false,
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

function renderHmrInstance(inst: HmrInstance): boolean {
  const entry = inst.entry;
  const prevOwner = getCurrentOwner();
  const nextOwner = new Owner(entry);
  let rendered: any = null;
  let failed = false;
  setCurrentOwner(nextOwner);
  try {
    rendered = inst.proxy(inst.props);
  } catch (err) {
    failed = true;
    inst.failed = true;
    reportError(err);
  } finally {
    setCurrentOwner(prevOwner);
  }
  if (failed) {
    // Keep the previous branch/UI intact when the component function throws;
    // record the attempted signature so unrelated updates do not retry it and
    // a later signature-changing update can recover.
    nextOwner.dispose();
    inst.signature = inst.proxy.__mygoHmrSignature;
    return false;
  }
  const oldChildren = entry.children;
  entry.children = [];
  for (const child of oldChildren) child.disposeTree();
  if (inst.renderOwner) {
    inst.renderOwner.dispose();
    inst.renderOwner = null;
  }
  inst.renderOwner = nextOwner;
  inst.failed = false;
  inst.renders++;
  setCurrentOwner(nextOwner);
  try {
    mountChildrenInto(rendered, entry.children, entry.parentHost);
  } catch (err) {
    inst.failed = true;
    reportError(err);
  } finally {
    setCurrentOwner(prevOwner);
  }
  inst.signature = inst.proxy.__mygoHmrSignature;
  return !inst.failed;
}

// rerenderHmrChangedInstances rerenders only mounted HMR proxy instances whose
// kernel signature changed. Returns how many instances changed.
export function rerenderHmrChangedInstances(): number {
  const list = hmrInstanceSnapshot();
  let changed = 0;
  for (const inst of list) {
    if (!hasHmrInstance(inst)) continue;
    if (inst.signature !== inst.proxy.__mygoHmrSignature) {
      renderHmrInstance(inst);
      inst.entry.parentHost.syncChildren();
      changed++;
    }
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

function resyncControlledProps(
  node: HostNode,
  controlledGetters: Array<[string, () => any]>,
  payload: any
): void {
  if (controlledGetters.length === 0) return;
  const hasValue =
    !!payload &&
    typeof payload === "object" &&
    Object.prototype.hasOwnProperty.call(payload, "value");
  const eventValue = hasValue ? payload.value : undefined;
  for (const [key, getter] of controlledGetters) {
    let v: any;
    try {
      v = getter();
    } catch (err) {
      reportError(err);
      continue;
    }
    if (v === undefined) v = null;
    if (hasValue && Object.is(v, eventValue)) {
      node.updateMirror(key, v);
      continue;
    }
    node.setProp(key, v, true, node.lastNativeSeq);
  }
}

export function mountHostEntry(desc: any, _parentHost: HostNode, parentOwner: Owner): Entry {
  const type: string = desc.type;
  const props: Record<string, any> = desc.props || {};
  const childrenValue = props.children;
  const initial: Record<string, any> = {};
  type DynamicProp = [string, () => any, Set<SignalImpl<any>> | undefined];
  let dynamicProps: DynamicProp[] | null = null;
  let events: Array<[string, (payload: any) => void]> | null = null;
  let dynamicStyle: (() => any) | null = null;
  let dynamicAnim: Record<string, any> | null = null;
  let styleDeps: Set<SignalImpl<any>> | undefined = undefined;
  // Declarative animation props are compiled into the style bundle (Go maps
  // them to MyGo's Animate/Enter/Exit/Match); they never run frame callbacks
  // in JS. Only allocate the spec object when an animation prop is present.
  let animSpec: Record<string, any> | null = null;
  for (const k of ANIM_PROP_KEYS) {
    if (props[k] !== undefined) {
      if (animSpec === null) animSpec = {};
      animSpec[k] = props[k];
    }
  }
  const hasAnim = animSpec !== null;
  let sawStyle = false;

  for (const key in props) {
    if (!Object.prototype.hasOwnProperty.call(props, key)) continue;
    if (key === "children") continue;
    if (key === "enter" || key === "exit" || key === "animate" || key === "matchId") continue;
    let val = props[key];
    if (
      key !== "style" &&
      val &&
      typeof val === "object" &&
      typeof val.get === "function" &&
      typeof val.set === "function"
    ) {
      const sig = val;
      val = () => sig.get();
    }
    if (key === "style") {
      sawStyle = true;
      const styleSignal = isSignalLike(val);
      if (styleSignal || typeof val === "function" || hasStyleFieldGetters(val)) {
        let getter: () => any;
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
          // Retry through a regular effect so later signal changes can recover.
          dynamicStyle = getter;
          styleDeps = undefined;
        }
        // style 0 is a valid initial value (no style / later clear).
        initial.style = id;
        dynamicAnim = anim;
      } else if (val && typeof val === "object") {
        const id = internStyle(mergeAnimStyle(val, animSpec));
        if (id) initial.style = id;
      } else if (hasAnim) {
        const id = internStyle(mergeAnimStyle(undefined, animSpec));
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
      let deps: Set<SignalImpl<any>> | undefined = undefined;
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
    if (typeof val === "function") {
      let v: any;
      let deps: Set<SignalImpl<any>> | undefined = undefined;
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
      if (v !== undefined) initial[key] = v;
      if (tracked) {
        if (dynamicProps === null) dynamicProps = [];
        dynamicProps.push([key, val, deps]);
      }
      continue;
    }
    if (val === undefined) continue;
    initial[key] = val;
  }
  if (!sawStyle && hasAnim) {
    const id = internStyle(animSpec!);
    if (id) initial.style = id;
  }

  let dynamicNames: string[] | null = null;
  if (dynamicProps !== null) {
    dynamicNames = [];
    for (const [key] of dynamicProps) dynamicNames.push(key);
  }
  if (dynamicStyle) {
    if (dynamicNames === null) dynamicNames = [];
    dynamicNames.push("style");
  }
  const node = new HostNode(
    type,
    initial,
    false,
    dynamicNames !== null ? dynamicNames : undefined,
    parentOwner
  );

  // Controlled props read their getter again after a change callback: if the
  // JS model rejected or transformed the native edit (including writing back
  // the same old signal value, which schedules no effect), send the
  // authoritative value immediately. If it equals the native event value, just
  // update the mirror so the queued effect does not echo a redundant write.
  let controlledGetters: Array<[string, () => any]> = EMPTY_CONTROLLED;
  if (dynamicProps !== null) {
    for (const [k, getter] of dynamicProps) {
      if (CONTROLLED_KEYS.has(k)) {
        if (controlledGetters === EMPTY_CONTROLLED) controlledGetters = [];
        controlledGetters.push([k, getter]);
      }
    }
  }

  const prevOwner = getCurrentOwner();
  setCurrentOwner(node);
  try {
    if (events !== null) {
      for (const [event, fn] of events) {
        const cbId = registerCallback((payload) => {
          if (!hasCallback(cbId)) return;
          const seq = payload && typeof payload === "object" ? Number(payload.nativeSeq) : 0;
          if (Number.isFinite(seq) && seq > node.lastNativeSeq) node.lastNativeSeq = seq;
          try {
            fn(payload);
          } catch (err) {
            reportError(err);
          }
          if (event === "change") resyncControlledProps(node, controlledGetters, payload);
        });
        node.addCleanup(() => {
          unregisterCallback(cbId);
        });
        opAddEvent(node.id, event, cbId);
      }
    }

    if (dynamicStyle) {
      const styleGetter = dynamicStyle;
      const anim = dynamicAnim;
      const runStyle = () => {
        let spec: any;
        try {
          spec = resolveStyleGetter(styleGetter, anim);
        } catch (err) {
          reportError(err);
          return;
        }
        const id = internStyle(spec);
        // Always send the style handle, including 0, so an undefined getter
        // restores the default (unstyled) state instead of keeping an old style.
        node.setProp("style", id);
      };
      if (styleDeps) {
        createSeededEffect(node, runStyle, styleDeps);
      } else {
        createOwnedEffect(node, runStyle, true);
      }
    }
    if (dynamicProps !== null) {
      for (const [key, getter, deps] of dynamicProps) {
        const runProp = () => {
          let v = key === "text" ? normalizeText(getter()) : getter();
          if (v === undefined) {
            if (key === "text") {
              v = "";
            } else {
              // undefined restores the component default (adapter resets on null).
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

    // Container children
    if (type !== "Text" && type !== "Button" && childrenValue !== undefined) {
      const entries: Entry[] = [];
      node.entries = entries;
      mountChildrenInto(childrenValue, entries, node);
      node.syncChildren();
    }
  } finally {
    setCurrentOwner(prevOwner);
  }
  node.sealCreate();

  return node;
}

function mountTextEntry(desc: any, _parentHost: HostNode, parentOwner: Owner): Entry {
  return mountTextValue(desc.value, _parentHost, parentOwner);
}

function mountTextValue(rawValue: any, _parentHost: HostNode, parentOwner: Owner): Entry {
  let value = rawValue;
  if (isSignalLike(value)) {
    const sig = value;
    value = () => sig.get();
  }
  const isGetter = typeof value === "function";
  let initial = "";
  let deps: Set<SignalImpl<any>> | null = null;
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
    initial = value === undefined || value === null ? "" : String(value);
  }
  const tracked = failed || deps !== null;
  const node = new HostNode("Text", { text: initial }, true, tracked ? ["text"] : undefined, parentOwner);
  if (tracked) {
    const runText = () => {
      const v = value();
      node.setProp("text", normalizeText(v));
    };
    if (failed) {
      createOwnedEffect(node, runText, true);
    } else {
      createSeededEffect(node, runText, deps!);
    }
  }
  node.sealCreate();
  return node;
}

function mountShowEntry(desc: any, parentHost: HostNode, parentOwner: Owner): Entry {
  parentHost.dynamicChildren = true;
  const entry = new ShowEntry(parentOwner, parentHost);
  const when = desc.when;
  let initialized = false;
  let last = false;
  createOwnedEffect(
    entry,
    () => {
      let on = false;
      if (typeof when === "function") {
        on = Boolean(when());
      } else if (when && typeof when === "object" && typeof when.get === "function") {
        on = Boolean(when.get());
      } else {
        on = Boolean(when);
      }
      if (initialized && on === last) return;
      initialized = true;
      last = on;
      const old = entry.branch;
      entry.branch = [];
      const prevOwner = getCurrentOwner();
      setCurrentOwner(entry);
      try {
        mountChildrenInto(on ? desc.children : desc.fallback, entry.branch, parentHost);
      } finally {
        setCurrentOwner(prevOwner);
      }
      parentHost.syncChildren();
      for (const item of old) item.disposeTree();
    },
    true
  );
  return entry;
}

function mountForEntry(desc: any, parentHost: HostNode, parentOwner: Owner): Entry {
  parentHost.dynamicChildren = true;
  const entry = new ForEntry(parentOwner, parentHost);
  const each = desc.each;
  const keyFn = desc.key;
  const render = desc.render;
  createOwnedEffect(
    entry,
    () => {
      let items: any[];
      if (typeof each === "function") {
        items = each();
      } else if (each && typeof each === "object" && typeof each.get === "function") {
        items = each.get();
      } else {
        items = each;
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
        let key: any = keyFn ? keyFn(item, i) : i;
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
        const rowOwner = new Owner(entry);
        const prevOwner = getCurrentOwner();
        setCurrentOwner(rowOwner);
        let rendered: any = null;
        try {
          rendered = typeof render === "function" ? render(item, i) : null;
        } catch (err) {
          reportError(err);
        }
        const rowEntries: Entry[] = [];
        try {
          mountChildrenInto(rendered, rowEntries, parentHost);
        } catch (err) {
          reportError(err);
        }
        setCurrentOwner(prevOwner);
        nextRows.push({ key, item, owner: rowOwner, entries: rowEntries });
      }
      for (const row of Array.from(oldMap.values())) toDispose.push(row);
      entry.rows = nextRows;
      parentHost.syncChildren();
      for (const row of toDispose) {
        for (const e of row.entries) e.disposeTree();
        row.owner.dispose();
      }
    },
    true
  );
  return entry;
}

function mountDynamicEntry(desc: any, parentHost: HostNode, parentOwner: Owner): Entry {
  const entry = new CompositeEntry(parentOwner, parentHost);
  const prevOwner = getCurrentOwner();
  setCurrentOwner(entry);
  try {
    let rendered: any = null;
    try {
      if (typeof desc.component === "function") {
        rendered = desc.component(desc.props || {});
      } else {
        rendered = desc.component;
      }
    } catch (err) {
      reportError(err);
    }
    mountChildrenInto(rendered, entry.children, parentHost);
  } finally {
    setCurrentOwner(prevOwner);
  }
  return entry;
}
