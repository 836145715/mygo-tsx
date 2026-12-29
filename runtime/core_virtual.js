// packages/core/src/meta.ts
var __mygo_tsx_meta__ = {
  protocolVersion: 1,
  minEngineVersion: "0.4.0"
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
function opAddEvent(id, event, cbId) {
  queueOp({ op: "addEvent", id, event, cbId });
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

// packages/core/src/reactive.ts
var Owner = class {
  disposed = false;
  cleanups = null;
  childOwners = null;
  parent = null;
  constructor(parent) {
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
    (this.cleanups || (this.cleanups = [])).push(target);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.parent) {
      this.parent.childOwners?.delete(this);
      this.parent = null;
    }
    const cleanups = this.cleanups;
    if (cleanups) {
      this.cleanups = null;
      for (let i = cleanups.length - 1; i >= 0; i--) {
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
    const childOwners = this.childOwners;
    if (childOwners) {
      this.childOwners = null;
      for (const child of childOwners) {
        child.dispose();
      }
      childOwners.clear();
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
    currentOwner = this.simple ? null : this.runOwner;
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

// packages/core/src/jsx.ts
function host(type, props) {
  return { kind: "host", type, props: props || {} };
}
function jsx(type, props, key) {
  if (type === Fragment) {
    return { kind: "fragment", children: props ? props.children : null, key };
  }
  if (typeof type === "function") {
    let merged = props || {};
    if (type === For && key !== void 0 && merged.key === void 0) {
      merged = { ...merged, key };
    }
    return { kind: "component", component: type, props: merged, key };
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
function ScrollView(props = {}) {
  return host("ScrollView", props);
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
function Input(props = {}) {
  const p = { ...props };
  if (p.value && typeof p.value === "object" && typeof p.value.get === "function") {
    const sig = p.value;
    p.value = () => sig.get();
  }
  delete p.children;
  return host("Input", p);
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

// packages/core/src/components/theme.ts
function ThemeProvider(props = {}) {
  return host("ThemeProvider", { ...props });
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
    this.createOp = null;
    this.dynamicChildren = false;
  }
  collectNodes(out) {
    if (this.disposed) return;
    out.push(this.id);
  }
  dispose() {
    if (this.disposed) return;
    const entries = this.entries;
    this.entries = null;
    this.synced = null;
    if (entries) {
      for (const entry of entries) entry.disposeTree();
    }
    super.dispose();
  }
  disposeTree() {
    this.dispose();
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
      row.owner.dispose();
    }
    this.dispose();
  }
};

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

// packages/core/src/hmr/registry.ts
function isHmrProxy(value) {
  return typeof value === "function" && value.__mygoHmrProxy === true;
}
function createHmrProxy(id) {
  const proxy = function(...args) {
    proxy.__mygoHmrRenders = (proxy.__mygoHmrRenders || 0) + 1;
    return proxy.__mygoHmrTarget.apply(this, args);
  };
  proxy.__mygoHmrProxy = true;
  proxy.__mygoHmrId = id;
  proxy.__mygoHmrTarget = null;
  proxy.__mygoHmrSignature = "";
  proxy.__mygoHmrRenders = 0;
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
function hmrFailedInstanceCount() {
  let count = 0;
  for (const inst of instances) {
    if (inst.failed) count++;
  }
  return count;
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
        let rendered = null;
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
var ANIM_PROP_KEYS = ["enter", "exit", "animate", "matchId"];
var EMPTY_CONTROLLED = [];
function mountHmrComponentEntry(norm, parentHost, parentOwner) {
  parentHost.dynamicChildren = true;
  const entry = new CompositeEntry(parentOwner, parentHost);
  const proxy = norm.component;
  const inst = {
    entry,
    proxy,
    props: norm.props || {},
    signature: proxy.__mygoHmrSignature,
    renderOwner: null,
    renders: 0,
    failed: false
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
  const nextOwner = new Owner(entry);
  let rendered = null;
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
function rerenderHmrChangedInstances() {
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
function disposeHmrModuleComponents(moduleId) {
  const prefix = moduleId + "#";
  const list = hmrInstanceSnapshot();
  let disposed = 0;
  const hosts = [];
  for (const inst of list) {
    if (!hasHmrInstance(inst)) continue;
    if (String(inst.proxy.__mygoHmrId).indexOf(prefix) !== 0) continue;
    const host2 = inst.entry.parentHost;
    inst.entry.disposeTree();
    if (host2 && hosts.indexOf(host2) < 0) hosts.push(host2);
    disposed++;
  }
  for (const host2 of hosts) host2.syncChildren();
  if (disposed > 0) flushOps();
  return disposed;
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
    if (hasValue && Object.is(v, eventValue)) {
      node.updateMirror(key, v);
      continue;
    }
    node.setProp(key, v, true, node.lastNativeSeq);
  }
}
function mountHostEntry(desc, _parentHost, parentOwner) {
  const type = desc.type;
  const props = desc.props || {};
  const childrenValue = props.children;
  const initial = {};
  let dynamicProps = null;
  let events = null;
  let dynamicStyle = null;
  let dynamicAnim = null;
  let styleDeps = void 0;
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
    if (key === "enter" || key === "exit" || key === "animate" || key === "matchId") continue;
    let val = props[key];
    if (key !== "style" && val && typeof val === "object" && typeof val.get === "function" && typeof val.set === "function") {
      const sig = val;
      val = () => sig.get();
    }
    if (key === "style") {
      sawStyle = true;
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
  const node = new HostNode(
    type,
    initial,
    false,
    dynamicNames !== null ? dynamicNames : void 0,
    parentOwner
  );
  let controlledGetters = EMPTY_CONTROLLED;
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
    if (type !== "Text" && type !== "Button" && childrenValue !== void 0) {
      const entries = [];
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
function mountTextEntry(desc, _parentHost, parentOwner) {
  return mountTextValue(desc.value, _parentHost, parentOwner);
}
function mountTextValue(rawValue, _parentHost, parentOwner) {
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
  const node = new HostNode("Text", { text: initial }, true, tracked ? ["text"] : void 0, parentOwner);
  if (tracked) {
    const runText = () => {
      const v = value();
      node.setProp("text", normalizeText(v));
    };
    if (failed) {
      createOwnedEffect(node, runText, true);
    } else {
      createSeededEffect(node, runText, deps);
    }
  }
  node.sealCreate();
  return node;
}
function mountShowEntry(desc, parentHost, parentOwner) {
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
function mountForEntry(desc, parentHost, parentOwner) {
  parentHost.dynamicChildren = true;
  const entry = new ForEntry(parentOwner, parentHost);
  const each = desc.each;
  const keyFn = desc.key;
  const render = desc.render;
  createOwnedEffect(
    entry,
    () => {
      let items;
      if (typeof each === "function") {
        items = each();
      } else if (each && typeof each === "object" && typeof each.get === "function") {
        items = each.get();
      } else {
        items = each;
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
        let key = keyFn ? keyFn(item, i) : i;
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
        const rowOwner = new Owner(entry);
        const prevOwner = getCurrentOwner();
        setCurrentOwner(rowOwner);
        let rendered = null;
        try {
          rendered = typeof render === "function" ? render(item, i) : null;
        } catch (err) {
          reportError(err);
        }
        const rowEntries = [];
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
function mountDynamicEntry(desc, parentHost, parentOwner) {
  const entry = new CompositeEntry(parentOwner, parentHost);
  const prevOwner = getCurrentOwner();
  setCurrentOwner(entry);
  try {
    let rendered = null;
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

// packages/core/src/entry.ts
function __mountComponent(app, props) {
  let host2 = null;
  const mountProps = props && typeof props === "object" ? props : {};
  const topOwner = new Owner(rootOwner);
  const prevOwner = getCurrentOwner();
  setCurrentOwner(topOwner);
  try {
    host2 = new HostNode("Box", {}, false, void 0, topOwner);
    const desc = { kind: "component", component: app, props: mountProps };
    const entries = [];
    host2.entries = entries;
    setCurrentOwner(host2);
    const child = mountDescriptor(desc, host2);
    if (child) entries.push(child);
    host2.syncChildren();
    host2.sealCreate();
    return host2.id;
  } catch (err) {
    reportError(err);
    if (host2) return host2.id;
    return 0;
  } finally {
    setCurrentOwner(prevOwner);
    flushOps();
  }
}
function __dispatchEvent(cbId, payloadJson) {
  try {
    const fn = getCallback(Number(cbId));
    if (!fn) return;
    let payload = null;
    try {
      payload = JSON.parse(String(payloadJson));
    } catch (_) {
      payload = {};
    }
    fn(payload);
  } catch (err) {
    reportError(err);
  }
}
function __flushForTests() {
  flushDirtyEffectsForTests();
  flushOps();
}

// packages/core/src/hmr/kernel.ts
function createHMRKernel(core) {
  const modules = /* @__PURE__ */ new Map();
  const externals = /* @__PURE__ */ Object.create(null);
  let txn = null;
  let stats = {
    generation: 0,
    updates: 0,
    rollbacks: 0,
    disposeErrors: 0,
    lastChangedInstances: 0
  };
  let lastResult = null;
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
  function evaluateRecord(rec) {
    if (rec.evaluated) return;
    if (rec.evaluating) {
      throw new Error("HMR: circular module dependency involving '" + rec.id + "'");
    }
    rec.evaluating = true;
    rec.evalCount = (rec.evalCount || 0) + 1;
    const moduleObj = { exports: {} };
    try {
      rec.factory.call(void 0, moduleObj, moduleObj.exports, makeRequire(rec.id));
    } finally {
      rec.evaluating = false;
    }
    rec.evaluated = true;
    installExports(rec, moduleObj.exports);
  }
  function makeRequire(fromId) {
    return function requireModule(spec) {
      if (spec === "@mygo-tsx/core") return core;
      if (spec === "@mygo-tsx/core/jsx-runtime") return jsxRuntime;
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
      evalCount: rec.evalCount
    });
  }
  function begin(generation, info) {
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
      allIds: new Set(active || []),
      snapshots: /* @__PURE__ */ new Map(),
      added: []
    };
  }
  function module(id, hash, initHash, meta, factory) {
    if (!txn) throw new Error("HMR: module() called outside an update transaction");
    const existing = modules.get(id);
    if (existing && existing.hash === hash) return;
    let rec;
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
        rawExports: void 0,
        values: /* @__PURE__ */ Object.create(null),
        proxies: /* @__PURE__ */ new Map(),
        facade: {}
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
    for (const rec of current.added) {
      if (modules.get(rec.id) === rec) modules.delete(rec.id);
    }
    for (const [id, snap] of current.snapshots.entries()) {
      restoreSnapshot(id, snap);
    }
  }
  function callDispose(rawExports) {
    if (!rawExports) return;
    let dispose;
    try {
      dispose = rawExports.__hmr_dispose;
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
  function end() {
    if (!txn) throw new Error("HMR: end() called without an update transaction");
    const current = txn;
    const removed = [];
    const changedIDs = [];
    for (const [id, rec] of Array.from(modules.entries())) {
      if (!current.allIds.has(id)) {
        removed.push(rec);
      } else if (current.snapshots.has(id)) {
        changedIDs.push(id);
      }
    }
    const addedIDs = current.added.map((rec) => rec.id).filter((id) => current.allIds.has(id) && modules.has(id));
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
      renderFailures
    };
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
        exports: Object.keys(rec.values).sort()
      };
      for (const [key, proxy] of rec.proxies.entries()) {
        renders[id + "#" + key] = proxy.__mygoHmrRenders || 0;
      }
    }
    const instances2 = hmrInstanceSnapshot().map((inst) => ({
      id: inst.proxy.__mygoHmrId,
      renders: inst.renders,
      failed: inst.failed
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
      instances: instances2,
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
  Popover,
  PopoverBase,
  Progress,
  RadioBase,
  RadioGroup,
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
  Svg,
  Switch,
  SwitchBase,
  Table,
  Tabs,
  TabsBase,
  Text,
  ThemeProvider,
  Toast,
  Toggle,
  ToggleBase,
  Tree,
  createHMRKernel as __createHMRKernel,
  __dispatchEvent,
  __flushForTests,
  __mountComponent,
  __mygo_export_dev_state,
  __mygo_restore_dev_state,
  __mygo_tsx_meta__,
  batch,
  defineDevState,
  effect,
  jsx,
  jsxDEV,
  jsxs,
  memo,
  onCleanup,
  signal,
  widget,
  windowSize
};
