// packages/core/src/meta.ts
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
var rootOwner = new Owner();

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

// packages/core/src/store.ts
import * as bridge from "__mygo_bridge";
function StoreProvider(props = {}) {
  return {
    kind: "provider",
    store: props.store,
    stores: props.stores,
    children: props.children,
    key: props.key
  };
}

// packages/core/src/jsx.ts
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

// packages/core/src/window.ts
import {
  windowSize as bridgeWindowSize,
  subscribeWindowSize as bridgeSubscribeWindowSize
} from "__mygo_bridge";

// packages/core/src/ref.ts
import {
  focusNode as bridgeFocusNode,
  setChangedNode as bridgeSetChangedNode
} from "__mygo_bridge";

// packages/core/src/style-sites.ts
import { hmrValidateStyle } from "__mygo_bridge";

// packages/core/src/hmr/sourcemap.ts
import { hmrRegisterSourceMap } from "__mygo_bridge";
export {
  Fragment,
  jsx,
  jsxDEV,
  jsxs
};
