// @mygo-tsx/core runtime: fine-grained reactivity (signals/memos/effects),
// JSX descriptor runtime, control flow (Show/For/Dynamic), first-batch
// components and the JS side of the __mygo_bridge protocol.
//
// This module is bundled by @mygo-tsx/cli into dist/ui.js; it imports only
// the virtual __mygo_bridge module which Go resolves at Load time.

import {
  batchCommit as bridgeBatchCommit,
  reportError as bridgeReportError,
  windowSize as bridgeWindowSize,
  subscribeWindowSize as bridgeSubscribeWindowSize,
} from "__mygo_bridge";

export const __mygo_tsx_meta__ = {
  protocolVersion: 1,
  minEngineVersion: "0.3.0",
};

export const Fragment = Symbol.for("mygo-tsx.fragment");

// ---------------------------------------------------------------------------
// Error reporting

function reportError(err: any): void {
  let message = "unknown error";
  let stack = "";
  try {
    if (err && typeof err === "object") {
      message = err.message !== undefined ? String(err.message) : String(err);
      stack = err.stack ? String(err.stack) : "";
    } else {
      message = String(err);
    }
  } catch (_) {}
  try {
    bridgeReportError(message, stack);
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// Owners (cleanup scopes)

type CleanupFn = () => void;

type Disposable = { dispose(): void };

class Owner {
  disposed = false;
  cleanups: Array<CleanupFn | Disposable> | null = null;
  childOwners: Set<Owner> | null = null;
  parent: Owner | null = null;

  constructor(parent?: Owner | null) {
    if (parent) {
      this.parent = parent;
      (parent.childOwners || (parent.childOwners = new Set())).add(this);
    }
  }

  addCleanup(fn: CleanupFn): void {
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

  addDisposable(target: Disposable): void {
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

  dispose(): void {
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
}

let currentOwner: Owner | null = null;
const rootOwner = new Owner();

export function onCleanup(fn: CleanupFn): void {
  if (typeof fn !== "function") return;
  (currentOwner || rootOwner).addCleanup(fn);
}

// ---------------------------------------------------------------------------
// Signals, effects, memos, batch

interface Subscriber {
  deps: Set<SignalImpl<any>>;
  schedule(): void;
}

class SignalImpl<T> {
  value: T;
  subs: Set<Subscriber> = new Set();
  equals: (a: T, b: T) => boolean;

  constructor(value: T, equals?: (a: T, b: T) => boolean) {
    this.value = value;
    this.equals = equals || Object.is;
  }

  get(): T {
    if (capturing) {
      if (captureDeps === null) captureDeps = new Set();
      captureDeps.add(this);
      return this.value;
    }
    if (currentComputation) {
      currentComputation.deps.add(this);
      this.subs.add(currentComputation);
    }
    return this.value;
  }

  peek(): T {
    return this.value;
  }

  set(v: T): void {
    if (this.equals(this.value, v)) return;
    this.value = v;
    this.notifySubscribers();
  }

  update(fn: (v: T) => T): void {
    this.set(fn(this.value));
  }

  notifySubscribers(): void {
    for (const sub of this.subs) {
      sub.schedule();
    }
    scheduleFlush();
  }

  /** Internal write used by memos. */
  writeMemo(v: T): void {
    if (this.equals(this.value, v)) return;
    this.value = v;
    this.notifySubscribers();
  }
}

export interface Signal<T> {
  get(): T;
  peek(): T;
  set(v: T): void;
  update(fn: (v: T) => T): void;
}

export function signal<T>(initial: T, opts?: { equals?: (a: T, b: T) => boolean }): Signal<T> {
  return new SignalImpl(initial, opts && opts.equals);
}

let currentComputation: Effect | null = null;
// Dependency capture used while evaluating initial getter props/styles during
// mount: records which signals were read without subscribing the mounting
// effect, and lets static values skip creating a reactive Effect/UI binding.
let capturing = false;
let captureDeps: Set<SignalImpl<any>> | null = null;

function captureValue(getter: () => any): { value: any; deps: Set<SignalImpl<any>> | null } {
  const prevCapturing = capturing;
  const prevDeps = captureDeps;
  capturing = true;
  captureDeps = null;
  try {
    const value = getter();
    return { value, deps: captureDeps };
  } finally {
    capturing = prevCapturing;
    captureDeps = prevDeps;
  }
}

function normalizeText(v: any): string {
  return v === undefined || v === null ? "" : String(v);
}

function captureText(getter: () => any): { value: string; deps: Set<SignalImpl<any>> | null } {
  const prevCapturing = capturing;
  const prevDeps = captureDeps;
  capturing = true;
  captureDeps = null;
  try {
    const value = normalizeText(getter());
    return { value, deps: captureDeps };
  } finally {
    capturing = prevCapturing;
    captureDeps = prevDeps;
  }
}

function resolveStyleGetter(getter: () => any, animSpec: Record<string, any> | null): any {
  return mergeAnimStyle(resolveStyleSpec(getter()), animSpec);
}

function captureStyle(
  getter: () => any,
  animSpec: Record<string, any> | null
): { value: any; deps: Set<SignalImpl<any>> | null } {
  const prevCapturing = capturing;
  const prevDeps = captureDeps;
  capturing = true;
  captureDeps = null;
  try {
    const value = resolveStyleGetter(getter, animSpec);
    return { value, deps: captureDeps };
  } finally {
    capturing = prevCapturing;
    captureDeps = prevDeps;
  }
}

const dirty = new Set<Effect>();
let microtaskQueued = false;
let batchDepth = 0;

class Effect implements Subscriber {
  deps: Set<SignalImpl<any>>;
  owner: Owner;
  runOwner: Owner | null = null;
  disposed = false;
  queued = false;
  fn: () => void;
  // Simple effects run pure getter/updater bodies that never register
  // cleanups or child owners, so they skip allocating a per-run Owner.
  simple: boolean;

  constructor(fn: () => void, owner: Owner, simple = false, deps?: Set<SignalImpl<any>>) {
    this.fn = fn;
    this.owner = owner;
    this.simple = simple;
    this.deps = deps || new Set();
    owner.addDisposable(this);
  }

  schedule(): void {
    if (this.disposed || this.queued) return;
    this.queued = true;
    dirty.add(this);
    if (batchDepth === 0) scheduleFlush();
  }

  run(): void {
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

  dispose(): void {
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
}

export function effect(fn: () => void): void {
  const eff = new Effect(fn, currentOwner || rootOwner);
  eff.run();
}

function createOwnedEffect(owner: Owner, fn: () => void, simple = false): Effect {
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

// Creates a simple effect already subscribed to the dependencies captured
// during the initial synchronous getter evaluation, skipping a duplicate
// initial run (and its extra object/style interning allocations).
function createSeededEffect(owner: Owner, fn: () => void, deps: Set<SignalImpl<any>>): Effect {
  const eff = new Effect(fn, owner, true, deps);
  for (const dep of deps) {
    dep.subs.add(eff);
  }
  return eff;
}

export function memo<T>(fn: () => T): () => T {
  const sig = new SignalImpl<T>(undefined as any);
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

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    batchDepth--;
    if (batchDepth === 0) scheduleFlush();
  }
}

function scheduleFlush(): void {
  if (batchDepth > 0 || microtaskQueued) return;
  if (dirty.size === 0 && !opsPending) return;
  microtaskQueued = true;
  queueMicrotask(runFlush);
}

function runFlush(): void {
  microtaskQueued = false;
  let guard = 0;
  while (dirty.size > 0) {
    const list = Array.from(dirty);
    dirty.clear();
    for (const eff of list) {
      eff.queued = false;
      eff.run();
    }
    if (++guard > 1000) {
      reportError(new Error("reactive update loop detected"));
      break;
    }
  }
  flushOps();
}

// ---------------------------------------------------------------------------
// Bridge helpers

let opsPending = false;
// All protocol operations are buffered and sent as one JSON batch at flush
// time. Node handles come from a per-runtime monotonic counter; the Go session
// validates uniqueness and bounds when it applies the batch.
let bufferedOps: any[] | null = null;
let nextNodeId = 1;

function markOps(): void {
  opsPending = true;
}

function queueOp(op: any): void {
  markOps();
  if (bufferedOps === null) bufferedOps = [];
  bufferedOps.push(op);
}

function opCreateNode(type: string, props: any, dynamic?: string[]): any {
  const id = nextNodeId++;
  const op: any = { op: "createNode", id, type, props: props === undefined ? {} : props };
  op.dynamic = dynamic || [];
  queueOp(op);
  return op;
}

function opCreateText(initial: string, dynamic?: string[]): any {
  const id = nextNodeId++;
  const op: any = { op: "createText", id, text: initial };
  op.dynamic = dynamic || [];
  queueOp(op);
  return op;
}

function opSetProp(id: number, key: string, value: any, rev?: number): void {
  queueOp({ op: "setProp", id, key, value, rev: rev === undefined || rev === null ? 0 : rev });
}

function opInsertChild(parent: number, child: number, anchor?: number): void {
  queueOp({ op: "insertChild", parent, child, anchor: anchor === undefined ? 0 : anchor });
}

function opRemoveChild(parent: number, child: number): void {
  queueOp({ op: "removeChild", parent, child });
}

function opAddEvent(id: number, event: string, cbId: number): void {
  queueOp({ op: "addEvent", id, event, cbId });
}

function flushOps(): void {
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

// ---------------------------------------------------------------------------
// Styles (dedup + register)

const styleCache = new Map<string, number>();
let nextStyleId = 1;

function stableStringify(v: any): string {
  if (v === null || typeof v !== "object") {
    if (typeof v === "number" && !isFinite(v)) return "null";
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) {
    return "[" + v.map((x) => stableStringify(x)).join(",") + "]";
  }
  const keys = Object.keys(v).filter((k) => v[k] !== undefined).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(v[k])).join(",") + "}";
}

function hasStyleFieldGetters(spec: any): boolean {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) return false;
  for (const k of Object.keys(spec)) {
    if (typeof spec[k] === "function") return true;
  }
  return false;
}

// StyleSpec fields may be getters (for example style={{ h: () => collapsed()
// ? 20 : 120 }}). Evaluate them inside the owning style effect so every
// signal read is tracked; undefined fields are omitted from the spec.
function resolveStyleSpec(spec: any): any {
  if (!hasStyleFieldGetters(spec)) return spec;
  const out: Record<string, any> = {};
  for (const k of Object.keys(spec)) {
    const raw = spec[k];
    if (typeof raw === "function") {
      let v: any;
      try {
        v = raw();
      } catch (err) {
        reportError(err);
        continue;
      }
      if (v !== undefined) out[k] = v;
    } else if (raw !== undefined) {
      out[k] = raw;
    }
  }
  return out;
}

function internStyle(spec: any): number {
  if (!spec || typeof spec !== "object") return 0;
  const key = stableStringify(spec);
  const existing = styleCache.get(key);
  if (existing !== undefined) return existing;
  const id = nextStyleId++;
  styleCache.set(key, id);
  queueOp({ op: "registerStyles", styles: { [String(id)]: spec } });
  return id;
}

// ---------------------------------------------------------------------------
// Text content helper (Text/Button children -> text prop)

function isSignalLike(v: any): boolean {
  return (
    !!v &&
    typeof v === "object" &&
    typeof v.get === "function" &&
    typeof v.set === "function"
  );
}

function toTextProp(value: any): any {
  if (isSignalLike(value)) return value;
  if (typeof value === "function") return value;
  if (Array.isArray(value)) {
    const parts = value.map(toTextProp);
    if (parts.every((p) => typeof p === "string")) return parts.join("");
    return () => parts.map((p) => (typeof p === "function" ? p() : p)).join("");
  }
  if (value === null || value === undefined || typeof value === "boolean") return "";
  if (typeof value === "object") return "";
  return String(value);
}

// ---------------------------------------------------------------------------
// JSX runtime helpers (components return descriptors)

export function jsx(type: any, props: any, key?: any): any {
  if (type === Fragment) {
    return { kind: "fragment", children: props ? props.children : null, key };
  }
  if (typeof type === "function") {
    let merged = props || {};
    // Automatic JSX passes `key` as the third argument, while For exposes the
    // key function as a prop. Merge it back for For so `<For key={...}>`
    // behaves like For({ key: ... }); explicit props.key wins.
    if (type === For && key !== undefined && merged.key === undefined) {
      merged = { ...merged, key };
    }
    return { kind: "component", component: type, props: merged, key };
  }
  if (typeof type === "string") {
    return { kind: "host", type, props: props || {}, key };
  }
  throw new Error("mygo-tsx: invalid JSX element type: " + String(type));
}

export const jsxs = jsx;
export const jsxDEV = jsx;

// widget returns a TSX component function for a custom widget registered on
// the Go Engine with RegisterWidget(name). Use it as:
//
//	const StreamProbe = widget("StreamProbe");
//	<StreamProbe streamId={1} label={...} />
//
// so TSX tags do not need a compile-time declaration for each custom widget.
export function widget(type: string): (props?: any) => any {
  const name = String(type);
  return function customWidget(props: any = {}): any {
    return host(name, { ...props });
  };
}

// ---------------------------------------------------------------------------
// Basic components

function host(type: string, props: any): any {
  return { kind: "host", type, props: props || {} };
}

export function Box(props: any = {}): any {
  return host("Box", props);
}

export function Column(props: any = {}): any {
  return host("Column", props);
}

export function Row(props: any = {}): any {
  return host("Row", props);
}

export function ScrollView(props: any = {}): any {
  return host("ScrollView", props);
}

// Phase 2 component descriptors. Each returns a host descriptor; the Go
// adapter maps it to a real MyGo primitive (see docs/02-architecture.md §12).

export function Grid(props: any = {}): any {
  return host("Grid", { ...props });
}

export function Split(props: any = {}): any {
  return host("Split", { ...props });
}

export function Tabs(props: any = {}): any {
  return host("Tabs", { ...props });
}

export function TabsBase(props: any = {}): any {
  return host("TabsBase", { ...props });
}

export function Sidebar(props: any = {}): any {
  return host("Sidebar", { ...props });
}

export function List(props: any = {}): any {
  return host("List", { ...props });
}

export function Table(props: any = {}): any {
  return host("Table", { ...props });
}

export function Tree(props: any = {}): any {
  return host("Tree", { ...props });
}

export function Select(props: any = {}): any {
  return host("Select", { ...props });
}

export function ComboboxBase(props: any = {}): any {
  return host("ComboboxBase", { ...props });
}

export function Toggle(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  delete p.children;
  return host("Toggle", p);
}

export function Checkbox(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  delete p.children;
  return host("Checkbox", p);
}

export function Switch(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  delete p.children;
  return host("Switch", p);
}

// Headless (unstyled, app-composed) bases from MyGo 1.0. They keep children
// so callers can draw their own checkbox mark, switch track/thumb or radio
// dot while MyGo owns focus, keys and accessibility.
export function CheckboxBase(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  return host("CheckboxBase", p);
}

export function SwitchBase(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  return host("SwitchBase", p);
}

export function ToggleBase(props: any = {}): any {
  const p = { ...props };
  if (p.checked === undefined && p.value !== undefined) p.checked = p.value;
  return host("ToggleBase", p);
}

export function RadioGroup(props: any = {}): any {
  return host("RadioGroup", { ...props });
}

export function RadioBase(props: any = {}): any {
  return host("RadioBase", { ...props });
}

export function Slider(props: any = {}): any {
  return host("Slider", { ...props });
}

export function Icon(props: any = {}): any {
  return host("Icon", { ...props });
}

export function Image(props: any = {}): any {
  return host("Image", { ...props });
}

// Phase 3 graphics escape hatches. All rendering happens in Go/MyGo: TSX
// only declares markup/commands/preset names, never runs a frame loop.

export function Svg(props: any = {}): any {
  const p = { ...props };
  if (p.svg === undefined) {
    if (p.content !== undefined) p.svg = p.content;
    else if (p.src !== undefined) p.svg = p.src;
  }
  delete p.content;
  delete p.src;
  delete p.children;
  return host("Svg", p);
}

export function Canvas(props: any = {}): any {
  const p = { ...props };
  delete p.children;
  return host("Canvas", p);
}

export function ShaderBox(props: any = {}): any {
  const p = { ...props };
  delete p.children;
  return host("ShaderBox", p);
}

export function Badge(props: any = {}): any {
  const p = { ...props };
  if (p.text === undefined) p.text = toTextProp(p.children);
  delete p.children;
  return host("Badge", p);
}

// Spinner maps to MyGo's native ui.Spinner(): an indeterminate progress
// indicator that keeps turning natively (continuous animation lives in Go,
// never in a JS frame loop). Size it with style w/h; color with style fg.
export function Spinner(props: any = {}): any {
  const p = { ...props };
  delete p.children;
  return host("Spinner", p);
}

export function Divider(props: any = {}): any {
  return host("Divider", { ...props });
}

export function Progress(props: any = {}): any {
  return host("Progress", { ...props });
}

export function ButtonBase(props: any = {}): any {
  return host("ButtonBase", { ...props });
}

export function PopoverBase(props: any = {}): any {
  return host("PopoverBase", { ...props });
}

export function DialogBase(props: any = {}): any {
  return host("DialogBase", { ...props });
}

export function Popover(props: any = {}): any {
  return host("Popover", { ...props });
}

export function Dialog(props: any = {}): any {
  return host("Dialog", { ...props });
}

export function Menu(props: any = {}): any {
  return host("Menu", { ...props });
}

export function Toast(props: any = {}): any {
  return host("Toast", { ...props });
}

export function Shortcut(props: any = {}): any {
  return host("Shortcut", { ...props });
}

export function ThemeProvider(props: any = {}): any {
  return host("ThemeProvider", { ...props });
}

export function Text(props: any = {}): any {
  const p = { ...props };
  if (p.text === undefined) p.text = toTextProp(p.children);
  delete p.children;
  return host("Text", p);
}

export function Button(props: any = {}): any {
  const p = { ...props };
  if (p.text === undefined) p.text = toTextProp(p.children);
  delete p.children;
  return host("Button", p);
}

export function Input(props: any = {}): any {
  const p = { ...props };
  // Support `<Input value={sig} />` where sig is a signal-like object.
  if (p.value && typeof p.value === "object" && typeof p.value.get === "function") {
    const sig = p.value;
    p.value = () => sig.get();
  }
  delete p.children;
  return host("Input", p);
}

export function Show(props: any = {}): any {
  return {
    kind: "show",
    when: props.when,
    children: props.children,
    fallback: props.fallback !== undefined ? props.fallback : props.otherwise,
  };
}

export function For(props: any = {}): any {
  return {
    kind: "for",
    each: props.each,
    key: props.key,
    render: props.children !== undefined ? props.children : props.render,
  };
}

export function Dynamic(props: any = {}): any {
  return {
    kind: "dynamic",
    component: props.component,
    props: props.props !== undefined ? props.props : props,
  };
}

export function FragmentComponent(props: any = {}): any {
  return { kind: "fragment", children: props.children };
}

// ---------------------------------------------------------------------------
// Descriptor runtime

interface Entry {
  disposed: boolean;
  collectNodes(out: number[]): void;
  disposeTree(): void;
}

const CONTROLLED_KEYS = new Set(["value", "checked", "selected", "index", "open", "size"]);

class HostNode extends Owner implements Entry {
  id: number;
  type: string;
  entries: Entry[] | null = null;
  synced: number[] | null = null;
  mirror: Record<string, any> | null = null;
  mirrorShared = false;
  // Highest native user-edit revision received in a change event payload.
  lastNativeSeq = 0;
  // Temporary reference to the queued create op so mount can append the
  // "children" dynamic marker once child descriptors are mounted.
  createOp: any = null;
  dynamicChildren = false;

  constructor(
    type: string,
    initialProps: Record<string, any>,
    createText: boolean,
    dynamic?: string[],
    parentOwner?: Owner
  ) {
    super(parentOwner || rootOwner);
    this.type = type;
    // Mirrors back initial props only for dynamic nodes (static nodes never
    // call setProp, so they avoid allocating/copying a mirror object).
    if (dynamic !== undefined && dynamic.length > 0) {
      // Share the initial props object until the first write; the queued
      // create op is serialized before any later setProp can mutate it.
      this.mirror = initialProps;
      this.mirrorShared = true;
    }
    const op = createText
      ? opCreateText(String(initialProps.text ?? ""), dynamic)
      : opCreateNode(type, initialProps, dynamic);
    this.id = op.id;
    this.createOp = op;
  }

  sealCreate(): void {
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

  collectNodes(out: number[]): void {
    if (this.disposed) return;
    out.push(this.id);
  }

  dispose(): void {
    if (this.disposed) return;
    const entries = this.entries;
    this.entries = null;
    this.synced = null;
    if (entries) {
      for (const entry of entries) entry.disposeTree();
    }
    super.dispose();
  }

  disposeTree(): void {
    this.dispose();
  }

  updateMirror(key: string, value: any): void {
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

  setProp(key: string, value: any, force = false, rev = 0): void {
    if (this.disposed) return;
    if (
      !force &&
      this.mirror !== null &&
      Object.prototype.hasOwnProperty.call(this.mirror, key) &&
      Object.is(this.mirror[key], value)
    ) {
      return;
    }
    this.updateMirror(key, value);
    opSetProp(this.id, key, value, rev > 0 ? rev : undefined);
  }

  syncChildren(): void {
    if (this.disposed) return;
    const desired: number[] = [];
    if (this.entries) {
      for (const entry of this.entries) {
        entry.collectNodes(desired);
      }
    }
    // Double-check uniqueness defensively (children lists are small).
    const unique: number[] = [];
    for (const id of desired) {
      if (!unique.includes(id)) {
        unique.push(id);
      }
    }
    syncNodeChildren(this.id, this.synced || [], unique);
    this.synced = unique;
  }
}

function syncNodeChildren(parentID: number, prev: number[], desired: number[]): void {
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
      opInsertChild(parentID, target, anchor || undefined);
      current.splice(idx, 1);
      current.splice(i, 0, target);
    } else {
      const anchor = i < current.length ? current[i] : 0;
      opInsertChild(parentID, target, anchor || undefined);
      current.splice(i, 0, target);
    }
  }
  for (const id of current) {
    if (desired.indexOf(id) < 0) {
      opRemoveChild(parentID, id);
    }
  }
}

class CompositeEntry extends Owner implements Entry {
  parentHost: HostNode;
  children: Entry[] = [];

  constructor(parentOwner: Owner, parentHost: HostNode) {
    super(parentOwner);
    this.parentHost = parentHost;
  }

  collectNodes(out: number[]): void {
    if (this.disposed) return;
    for (const entry of this.children) {
      entry.collectNodes(out);
    }
  }

  disposeTree(): void {
    if (this.disposed) return;
    const children = this.children;
    this.children = [];
    for (const entry of children) entry.disposeTree();
    this.dispose();
  }
}

class ShowEntry extends Owner implements Entry {
  parentHost: HostNode;
  branch: Entry[] = [];

  constructor(parentOwner: Owner, parentHost: HostNode) {
    super(parentOwner);
    this.parentHost = parentHost;
  }

  collectNodes(out: number[]): void {
    if (this.disposed) return;
    for (const entry of this.branch) entry.collectNodes(out);
  }

  disposeTree(): void {
    if (this.disposed) return;
    const branch = this.branch;
    this.branch = [];
    for (const entry of branch) entry.disposeTree();
    this.dispose();
  }
}

interface ForRow {
  key: any;
  item: any;
  owner: Owner;
  entries: Entry[];
}

class ForEntry extends Owner implements Entry {
  parentHost: HostNode;
  rows: ForRow[] = [];

  constructor(parentOwner: Owner, parentHost: HostNode) {
    super(parentOwner);
    this.parentHost = parentHost;
  }

  collectNodes(out: number[]): void {
    if (this.disposed) return;
    for (const row of this.rows) {
      for (const entry of row.entries) entry.collectNodes(out);
    }
  }

  disposeTree(): void {
    if (this.disposed) return;
    const rows = this.rows;
    this.rows = [];
    for (const row of rows) {
      for (const entry of row.entries) entry.disposeTree();
      row.owner.dispose();
    }
    this.dispose();
  }
}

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
    out.push(mountTextValue(value, parentHost, currentOwner || rootOwner));
    return;
  }
  const norm = normalizeDescriptor(value);
  if (!norm) return;
  const entry = mountDescriptor(norm, parentHost);
  if (entry) out.push(entry);
}

function mountDescriptor(desc: any, parentHost: HostNode): Entry | null {
  const norm = normalizeDescriptor(desc);
  if (!norm) return null;
  const parentOwner = currentOwner || rootOwner;
  switch (norm.kind) {
    case "host":
      return mountHostEntry(norm, parentHost, parentOwner);
    case "text":
      return mountTextEntry(norm, parentHost, parentOwner);
    case "fragment": {
      const entry = new CompositeEntry(parentOwner, parentHost);
      const prevOwner = currentOwner;
      currentOwner = entry;
      try {
        mountChildrenInto(norm.children, entry.children, parentHost);
      } finally {
        currentOwner = prevOwner;
      }
      return entry;
    }
    case "component": {
      const entry = new CompositeEntry(parentOwner, parentHost);
      const prevOwner = currentOwner;
      currentOwner = entry;
      try {
        let rendered: any = null;
        try {
          rendered = norm.component(norm.props || {});
        } catch (err) {
          reportError(err);
        }
        mountChildrenInto(rendered, entry.children, parentHost);
      } finally {
        currentOwner = prevOwner;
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

let nextCallbackId = 1;
const callbacks = new Map<number, (payload: any) => void>();

export interface WindowSize {
  width: number;
  height: number;
}

const DEFAULT_WINDOW_SIZE: WindowSize = { width: 920, height: 700 };
let windowSizeSignal: SignalImpl<WindowSize> | null = null;

function parseHostWindowSize(raw: unknown): { width: number; height: number; ready: boolean } | null {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object") return null;
    return {
      width: Number(v.width) || 0,
      height: Number(v.height) || 0,
      ready: Boolean(v.ready),
    };
  } catch (_) {
    return null;
  }
}

/**
 * Reactive size of the hosting MyGo window content in DIPs (ui.Context.Size).
 * The runtime pushes resize events from the native window; no polling or
 * frame loop runs in JS. Before the window is bound it reports the default
 * 920x700 desktop size, then updates on the first rendered frame.
 */
export function windowSize(): Signal<WindowSize> {
  if (windowSizeSignal) return windowSizeSignal;
  const sig = new SignalImpl<WindowSize>({ ...DEFAULT_WINDOW_SIZE });
  windowSizeSignal = sig;
  try {
    const initial = parseHostWindowSize(bridgeWindowSize());
    if (initial && initial.ready && initial.width > 0 && initial.height > 0) {
      sig.value = { width: initial.width, height: initial.height };
    }
  } catch (err) {
    reportError(err);
  }
  const cbId = nextCallbackId++;
  callbacks.set(cbId, (payload: any) => {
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

const ANIM_PROP_KEYS = ["enter", "exit", "animate", "matchId"];
const EMPTY_CONTROLLED: Array<[string, () => any]> = [];

function mergeAnimStyle(sp: any, animSpec: Record<string, any> | null): any {
  if (animSpec === null) return sp;
  if (sp && typeof sp === "object" && !Array.isArray(sp)) {
    return { ...sp, ...animSpec };
  }
  return { ...animSpec };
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

function mountHostEntry(desc: any, _parentHost: HostNode, parentOwner: Owner): Entry {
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

  const prevOwner = currentOwner;
  currentOwner = node;
  try {
    if (events !== null) {
      for (const [event, fn] of events) {
        const cbId = nextCallbackId++;
        callbacks.set(cbId, (payload) => {
          if (!callbacks.has(cbId)) return;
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
          callbacks.delete(cbId);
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
    currentOwner = prevOwner;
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
      const prevOwner = currentOwner;
      currentOwner = entry;
      try {
        mountChildrenInto(on ? desc.children : desc.fallback, entry.branch, parentHost);
      } finally {
        currentOwner = prevOwner;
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
        const prevOwner = currentOwner;
        currentOwner = rowOwner;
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
        currentOwner = prevOwner;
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
  const prevOwner = currentOwner;
  currentOwner = entry;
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
    currentOwner = prevOwner;
  }
  return entry;
}

// Dev state snapshot/injection is an explicit, coarse-grained development
// escape hatch for Reload. It is not module-level HMR: only state a component
// declares here is exported before Reload and offered to the rebuilt Session.
export interface DevStateProvider {
  snapshot?: () => unknown;
  restore?: (state: any) => void;
}

let devStateProvider: DevStateProvider | null = null;
let pendingDevState: any = undefined;
let hasPendingDevState = false;

/**
 * Declares explicit developer state that may survive a development Reload
 * (coarse-grained snapshot/injection). Call inside app/component setup so the
 * provider sees any pending snapshot injected before mount. Not a general
 * signal store and not a substitute for host-owned state.
 */
export function defineDevState(provider: DevStateProvider | null): void {
  if (!provider) {
    devStateProvider = null;
    hasPendingDevState = false;
    pendingDevState = undefined;
    return;
  }
  devStateProvider = provider;
  if (hasPendingDevState) {
    const state = pendingDevState;
    hasPendingDevState = false;
    pendingDevState = undefined;
    if (typeof provider.restore === "function") {
      try {
        provider.restore(state);
      } catch (err) {
        reportError(err);
      }
    }
  }
}

/** @internal Called by the runtime to export the declared JS state snapshot. */
export function __mygo_export_dev_state(): any {
  const provider = devStateProvider;
  if (!provider || typeof provider.snapshot !== "function") return undefined;
  return provider.snapshot();
}

/** @internal Called by the runtime with a snapshot before mount or on restore. */
export function __mygo_restore_dev_state(state: any): void {
  if (state === undefined) return;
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

// ---------------------------------------------------------------------------
// Public entry hooks called by the CLI/wrapper or Go runtime

export function __mountComponent(app: any, props?: any): number {
  let host: HostNode | null = null;
  // props may arrive from Go MountOptions.Props as a plain object.
  const mountProps = props && typeof props === "object" ? props : {};
  const topOwner = new Owner(rootOwner);
  const prevOwner = currentOwner;
  currentOwner = topOwner;
  try {
    host = new HostNode("Box", {}, false, undefined, topOwner);
    const desc = { kind: "component", component: app, props: mountProps };
    const entries: Entry[] = [];
    host.entries = entries;
    currentOwner = host;
    const child = mountDescriptor(desc, host);
    if (child) entries.push(child);
    host.syncChildren();
    host.sealCreate();
    return host.id;
  } catch (err) {
    reportError(err);
    if (host) return host.id;
    return 0;
  } finally {
    currentOwner = prevOwner;
    flushOps();
  }
}

export function __dispatchEvent(cbId: any, payloadJson: any): void {
  try {
    const fn = callbacks.get(Number(cbId));
    if (!fn) return;
    let payload: any = null;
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

// Test helper: run pending reactive flush synchronously. Used only by core
// unit tests with a stub bridge.
export function __flushForTests(): void {
  while (dirty.size > 0) {
    const list = Array.from(dirty);
    dirty.clear();
    for (const eff of list) {
      eff.queued = false;
      eff.run();
    }
  }
  flushOps();
}
