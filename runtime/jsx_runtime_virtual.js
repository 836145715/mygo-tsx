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
var rootOwner = new Owner();

// packages/core/src/components/controlflow.ts
function For(props = {}) {
  return {
    kind: "for",
    each: props.each,
    key: props.key,
    render: props.children !== void 0 ? props.children : props.render
  };
}

// packages/core/src/jsx.ts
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

// packages/core/src/window.ts
import {
  windowSize as bridgeWindowSize,
  subscribeWindowSize as bridgeSubscribeWindowSize
} from "__mygo_bridge";
export {
  Fragment,
  jsx,
  jsxDEV,
  jsxs
};
