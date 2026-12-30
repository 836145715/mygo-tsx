// Fine-grained reactivity (signals/memos/effects), batch scheduling, cleanup
// owners and dependency-capture helpers shared with style and host mounting.
import { reportError } from "./errors";
import { flushOps, hasPendingOps } from "./bridge-ops";
import { normalizeText } from "./text";
import { runtimeMetrics } from "./metrics";

// ---------------------------------------------------------------------------
// Owners (cleanup scopes)

type CleanupFn = () => void;

type Disposable = { dispose(): void };

export class Owner {
  disposed = false;
  cleanups: Array<CleanupFn | Disposable> | null = null;
  childOwners: Set<Owner> | null = null;
  parent: Owner | null = null;

  constructor(parent?: Owner | null) {
    if (runtimeMetrics.enabled) {
      runtimeMetrics.ownersCreated++;
      runtimeMetrics.activeOwners++;
    }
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
    if (runtimeMetrics.enabled) {
      runtimeMetrics.cleanupsRegistered++;
      runtimeMetrics.activeCleanups++;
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
  removeDisposable(target: Disposable): void {
    const cleanups = this.cleanups;
    if (!cleanups) return;
    const idx = cleanups.indexOf(target);
    if (idx < 0) return;
    cleanups.splice(idx, 1);
    if (runtimeMetrics.enabled && runtimeMetrics.activeCleanups > 0) {
      runtimeMetrics.activeCleanups--;
    }
  }

  dispose(): void {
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
  disposeCleanups(): void {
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
}

let currentOwner: Owner | null = null;
export const rootOwner = new Owner();

export function getCurrentOwner(): Owner | null {
  return currentOwner;
}

export function setCurrentOwner(owner: Owner | null): void {
  currentOwner = owner;
}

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

export class SignalImpl<T> {
  value: T;
  subs: Set<Subscriber> = new Set();
  equals: (a: T, b: T) => boolean;

  constructor(value: T, equals?: (a: T, b: T) => boolean) {
    this.value = value;
    this.equals = equals || Object.is;
    if (runtimeMetrics.enabled) runtimeMetrics.signalsCreated++;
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

export function withCapture<T>(
  read: () => T
): { value: T; deps: Set<SignalImpl<any>> | null } {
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

export function captureValue(
  getter: () => any
): { value: any; deps: Set<SignalImpl<any>> | null } {
  return withCapture(getter);
}

export function captureText(
  getter: () => any
): { value: string; deps: Set<SignalImpl<any>> | null } {
  return withCapture(() => normalizeText(getter()));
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
    if (runtimeMetrics.enabled) {
      runtimeMetrics.effectsCreated++;
      runtimeMetrics.activeEffects++;
    }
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
    // Simple effects still expose their owning node so context lookups inside
    // reactive style/prop getters resolve the nearest Provider scope.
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

  dispose(): void {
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
}

export function effect(fn: () => void): void {
  const eff = new Effect(fn, currentOwner || rootOwner);
  eff.run();
}

export function createOwnedEffect(owner: Owner, fn: () => void, simple = false): Effect {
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
export function createSeededEffect(
  owner: Owner,
  fn: () => void,
  deps: Set<SignalImpl<any>>
): Effect {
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
  if (dirty.size === 0 && !hasPendingOps()) return;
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

// Test helper core: run pending reactive flush synchronously without the
// update-loop guard (used only by core unit tests with a stub bridge).
export function flushDirtyEffectsForTests(): void {
  while (dirty.size > 0) {
    const list = Array.from(dirty);
    dirty.clear();
    for (const eff of list) {
      eff.queued = false;
      eff.run();
    }
  }
}
