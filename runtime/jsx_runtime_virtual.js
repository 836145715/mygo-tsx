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

// packages/core/src/text.ts
function isSignalLike(v) {
  return !!v && typeof v === "object" && typeof v.get === "function" && typeof v.set === "function";
}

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

// packages/core/src/context.ts
var providerContexts = /* @__PURE__ */ new WeakMap();
function createContext(defaultValue) {
  const ctx = {
    defaultValue,
    Provider: null
  };
  const provider = (props = {}) => ({
    kind: "context",
    context: ctx,
    value: props.value,
    children: props.children,
    key: props.key
  });
  providerContexts.set(provider, ctx);
  ctx.Provider = provider;
  return ctx;
}
function contextForProvider(type) {
  if (typeof type !== "function") return null;
  return providerContexts.get(type) || null;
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
  const ctx = contextForProvider(type);
  if (ctx) {
    const p = props || {};
    return {
      kind: "context",
      context: ctx,
      value: p.value,
      children: p.children,
      key: key !== void 0 ? key : p.key
    };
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

// packages/core/src/theme-context.ts
var ThemeContext = createContext(null);
var scopeParents = /* @__PURE__ */ new WeakMap();
var scopeTokenReaders = /* @__PURE__ */ new WeakMap();
function readReactive(value) {
  if (value === void 0 || value === null) return void 0;
  if (typeof value === "function") return value();
  if (isSignalLike(value)) return value.get();
  if (typeof value === "object" && typeof value.get === "function") return value.get();
  return value;
}
function readMap(value) {
  const resolved = readReactive(value);
  if (!resolved || typeof resolved !== "object" || Array.isArray(resolved)) return void 0;
  return resolved;
}
function resolveTokenValue(value) {
  if (typeof value === "function") return value();
  if (value && typeof value === "object" && typeof value.get === "function" && typeof value.set === "function") {
    return value.get();
  }
  return value;
}
function createTokensProxy(scope) {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return void 0;
        return scope.token(prop);
      },
      has(_target, prop) {
        if (typeof prop !== "string") return false;
        return scope.token(prop) !== void 0;
      },
      ownKeys() {
        const keys = /* @__PURE__ */ new Set();
        const seen = /* @__PURE__ */ new Set();
        for (let cur = scope; cur && !seen.has(cur); cur = scopeParents.get(cur) || null) {
          seen.add(cur);
          const reader = scopeTokenReaders.get(cur);
          const map = reader ? reader() : void 0;
          if (map) for (const key of Object.keys(map)) keys.add(key);
        }
        return Array.from(keys);
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (typeof prop !== "string") return void 0;
        const value = scope.token(prop);
        if (value === void 0) return void 0;
        return { configurable: true, enumerable: true, value, writable: false };
      }
    }
  );
}
function createThemeScope(parent, props) {
  const ownTokens = () => {
    const primary = readMap(props.tokens);
    const extended = readMap(props.extendPalette);
    if (!primary && !extended) return void 0;
    if (!primary) return extended;
    if (!extended) return primary;
    return { ...primary, ...extended };
  };
  const scope = {
    get theme() {
      const mode = readReactive(props.theme);
      if (mode === "light" || mode === "dark") return mode;
      return parent ? parent.theme : "inherit";
    },
    get accent() {
      const value = readReactive(props.accent);
      if (typeof value === "string" && value !== "") return value;
      return parent ? parent.accent : void 0;
    },
    get spacing() {
      const value = readReactive(props.spacing);
      if (typeof value === "number" && Number.isFinite(value)) return value;
      return parent ? parent.spacing : void 0;
    },
    get palette() {
      const own = readMap(props.palette);
      const inherited = parent ? parent.palette : void 0;
      if (!own) return inherited;
      if (!inherited) return own;
      return { ...inherited, ...own };
    },
    tokens: null,
    token(name) {
      const own = ownTokens();
      if (own && Object.prototype.hasOwnProperty.call(own, name)) {
        return resolveTokenValue(own[name]);
      }
      return parent ? parent.token(name) : void 0;
    }
  };
  scopeParents.set(scope, parent);
  scopeTokenReaders.set(scope, ownTokens);
  scope.tokens = createTokensProxy(scope);
  return scope;
}
var defaultScope = createThemeScope(null, {});

// packages/core/src/window.ts
import {
  windowSize as bridgeWindowSize,
  subscribeWindowSize as bridgeSubscribeWindowSize
} from "__mygo_bridge";

// packages/core/src/frame.ts
import {
  subscribeAfterFrame as bridgeSubscribeAfterFrame,
  unsubscribeAfterFrame as bridgeUnsubscribeAfterFrame
} from "__mygo_bridge";

// packages/core/src/animated.ts
import {
  createAnimatedNumber as bridgeCreateAnimatedNumber,
  setAnimatedNumberTarget as bridgeSetAnimatedNumberTarget,
  destroyAnimatedNumber as bridgeDestroyAnimatedNumber
} from "__mygo_bridge";

// packages/core/src/host.ts
import {
  hostCapabilities as bridgeHostCapabilities,
  hostWindowState as bridgeHostWindowState,
  hostSubscribeWindowState as bridgeHostSubscribeWindowState,
  hostSubscribeFileDrop as bridgeHostSubscribeFileDrop,
  hostUnsubscribeFileDrop as bridgeHostUnsubscribeFileDrop,
  hostClipboardWriteText as bridgeClipboardWriteText,
  hostClipboardReadText as bridgeClipboardReadText,
  hostOpenURL as bridgeOpenURL,
  hostPickFiles as bridgePickFiles,
  hostWindowStateQuery as bridgeHostWindowStateQuery,
  hostSetWindowZoom as bridgeHostSetWindowZoom
} from "__mygo_bridge";

// packages/core/src/ref.ts
import {
  focusNode as bridgeFocusNode,
  setChangedNode as bridgeSetChangedNode,
  setActiveDescendantNode as bridgeSetActiveDescendantNode,
  nodeBounds as bridgeNodeBounds,
  scrollIntoView as bridgeScrollIntoView,
  scrollTo as bridgeScrollTo,
  scrollBy as bridgeScrollBy,
  scrollMetrics as bridgeScrollMetrics,
  inputSelection as bridgeInputSelection,
  inputSetSelection as bridgeInputSetSelection,
  inputSelectAll as bridgeInputSelectAll,
  inputReplaceText as bridgeInputReplaceText,
  inputInsertText as bridgeInputInsertText
} from "__mygo_bridge";

// packages/core/src/measure.ts
import { measureText as bridgeMeasureText } from "__mygo_bridge";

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
