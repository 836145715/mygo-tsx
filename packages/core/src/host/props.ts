// Host/text prop preparation and binding helpers shared by initial mounting
// and HMR tree reconciliation (reused nodes rebound without recreating IDs).
import { reportError } from "../errors";
import { isSignalLike, normalizeText } from "../text";
import {
  type SignalImpl,
  getCurrentOwner,
  setCurrentOwner,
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
  isStyleSiteToken,
  getHmrStyleSiteSpec,
  bindHmrStyleSite,
} from "../style-sites";
import {
  registerCallback,
  unregisterCallback,
  hasCallback,
  opAddEvent,
  opRemoveEvent,
} from "../bridge-ops";
import { CONTROLLED_KEYS, HostNode } from "./entries";

const ANIM_PROP_KEYS = ["enter", "exit", "animate", "matchId", "keyframes", "colorEffect"];
const EMPTY_CONTROLLED: Array<[string, () => any]> = [];

export type DynamicProp = [string, () => any, Set<SignalImpl<any>> | undefined];

export type DeferredHostProp = [string, () => any];

export interface PreparedHostProps {
  initial: Record<string, any>;
  dynamicProps: DynamicProp[] | null;
  dynamicNames: string[] | null;
  /**
   * Reactive props whose getter reads refs that only exist after mounting
   * (currently activeDescendant). They are bound after the tree mounts so
   * child/sibling node handles are available on the first evaluation.
   */
  deferredProps: DeferredHostProp[] | null;
  events: Array<[string, (payload: any) => void]> | null;
  dynamicStyle: (() => any) | null;
  dynamicAnim: Record<string, any> | null;
  styleDeps: Set<SignalImpl<any>> | undefined;
  /** Static style-site token from HMR instrumentation, if any. */
  styleSite: string | null;
  styleSiteAnim: Record<string, any> | null;
  controlledGetters: Array<[string, () => any]>;
  /** All prop keys that this binding writes (initial + dynamic + style). */
  boundKeys: string[];
}

export interface PreparedTextValue {
  initial: string;
  getter: (() => any) | null;
  deps: Set<SignalImpl<any>> | null;
  tracked: boolean;
  failed: boolean;
}

export function prepareHostProps(props: Record<string, any>): PreparedHostProps {
  const initial: Record<string, any> = {};
  let dynamicProps: DynamicProp[] | null = null;
  let deferredProps: DeferredHostProp[] | null = null;
  let events: Array<[string, (payload: any) => void]> | null = null;
  let dynamicStyle: (() => any) | null = null;
  let dynamicAnim: Record<string, any> | null = null;
  let styleDeps: Set<SignalImpl<any>> | undefined = undefined;
  let styleSite: string | null = null;
  let styleSiteAnim: Record<string, any> | null = null;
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
    // Refs are host-tree bindings (mount/dispose), never serialized props.
    if (key === "ref") continue;
    if (key === "enter" || key === "exit" || key === "animate" || key === "matchId" || key === "keyframes" || key === "colorEffect") continue;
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
      if (isStyleSiteToken(val)) {
        const site = val.site;
        const id = internStyle(mergeAnimStyle(getHmrStyleSiteSpec(site), animSpec));
        // Always write the style prop (including 0) so a reused node clears
        // an old style when the site resolves to an empty spec.
        initial.style = id;
        styleSite = site;
        styleSiteAnim = animSpec;
        continue;
      }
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
    if (key === "activeDescendant" && typeof val === "function") {
      // Defer until after the tree mounts so refs to options/descendants exist
      // for the first evaluation; later signal changes flow reactively.
      if (deferredProps === null) deferredProps = [];
      deferredProps.push([key, val]);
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
  if (deferredProps !== null) {
    if (dynamicNames === null) dynamicNames = [];
    for (const [key] of deferredProps) dynamicNames.push(key);
  }
  let controlledGetters: Array<[string, () => any]> = EMPTY_CONTROLLED;
  if (dynamicProps !== null) {
    for (const [k, getter] of dynamicProps) {
      if (CONTROLLED_KEYS.has(k)) {
        if (controlledGetters === EMPTY_CONTROLLED) controlledGetters = [];
        controlledGetters.push([k, getter]);
      }
    }
  }
  const boundSet = new Set<string>();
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
    boundKeys: Array.from(boundSet),
  };
}

// Post-mount deferred prop queue: host nodes register ref-reading prop
// bindings during mount and the root entry flushes them after the whole tree
// (including siblings and Show branches) has attached its refs.
let postMountQueue: Array<() => void> | null = null;

export function schedulePostMount(fn: () => void): void {
  if (postMountQueue === null) postMountQueue = [];
  postMountQueue.push(fn);
}

export function flushPostMount(): void {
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

/** Bind deferred ref-reading reactive props on node (creates owned effects). */
export function bindDeferredHostProps(node: HostNode, deferred: DeferredHostProp[] | null): void {
  if (deferred === null || deferred.length === 0) return;
  const prevOwner = getCurrentOwner();
  setCurrentOwner(node);
  try {
    for (const [key, getter] of deferred) {
      const runProp = () => {
        let v = getter();
        if (v === undefined) v = null;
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
    const sameInterval = node.type === "RangeSlider" && key === "value" &&
      Array.isArray(v) && Array.isArray(eventValue) && v.length === 2 && eventValue.length === 2 &&
      v[0] === eventValue[0] && v[1] === eventValue[1];
    if (hasValue && (Object.is(v, eventValue) || sameInterval)) {
      node.updateMirror(key, v);
      continue;
    }
    node.setProp(key, v, true, node.lastNativeSeq);
  }
}

/** Register event callbacks/effects for a prepared host prop set on node. */
export function bindHostProps(node: HostNode, prep: PreparedHostProps): void {
  const controlledGetters = prep.controlledGetters;
  const prevOwner = getCurrentOwner();
  setCurrentOwner(node);
  try {
    const desiredEvents: Record<string, boolean> = {};
    if (prep.events !== null) {
      for (const [event, fn] of prep.events) {
        desiredEvents[event] = true;
        if (node.eventBindings === null) node.eventBindings = Object.create(null);
        const existing = node.eventBindings![event];
        if (existing) {
          existing.handler = fn;
          existing.controlledGetters = controlledGetters;
          continue;
        }
        const binding: any = {
          cbId: 0,
          handler: fn,
          controlledGetters,
          event,
        };
        binding.cbId = registerCallback((payload: any) => {
          if (!hasCallback(binding.cbId)) return undefined;
          const ev = payload && typeof payload === "object" ? payload : {};
          const seq = Number(ev.nativeSeq) || 0;
          if (Number.isFinite(seq) && seq > node.lastNativeSeq) node.lastNativeSeq = seq;
          if (event === "keydown") {
            // Let handlers consume the key either by returning true or by
            // calling event.preventDefault()/event.consume().
            let consumed = false;
            const prevent = () => {
              consumed = true;
              ev.defaultPrevented = true;
            };
            ev.preventDefault = prevent;
            ev.consume = prevent;
            let result: any;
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
          return undefined;
        });
        node.eventBindings![event] = binding;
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
        },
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
  } finally {
    setCurrentOwner(prevOwner);
  }
}

export function prepareTextValue(rawValue: any): PreparedTextValue {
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
  return { initial, getter: isGetter ? value : null, deps, tracked, failed };
}

export function bindTextNode(node: HostNode, prep: PreparedTextValue): void {
  if (!prep.tracked || !prep.getter) return;
  const runText = () => {
    const v = prep.getter!();
    node.setProp("text", normalizeText(v));
  };
  if (prep.failed) {
    createOwnedEffect(node, runText, true);
  } else {
    createSeededEffect(node, runText, prep.deps!);
  }
}
