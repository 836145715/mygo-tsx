// packages/core/src/index.ts
import {
  registerStyles as bridgeRegisterStyles,
  createNode as bridgeCreateNode,
  createText as bridgeCreateText,
  setProp as bridgeSetProp,
  insertChild as bridgeInsertChild,
  removeChild as bridgeRemoveChild,
  addEvent as bridgeAddEvent,
  batchCommit as bridgeBatchCommit,
  reportError as bridgeReportError
} from "__mygo_bridge";
var Fragment = /* @__PURE__ */ Symbol.for("mygo-tsx.fragment");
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
var Owner = class {
  disposed = false;
  cleanups = [];
  children = /* @__PURE__ */ new Set();
  parent = null;
  constructor(parent) {
    if (parent) {
      this.parent = parent;
      parent.children.add(this);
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
    this.cleanups.push(fn);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.parent) {
      this.parent.children.delete(this);
      this.parent = null;
    }
    for (let i = this.cleanups.length - 1; i >= 0; i--) {
      try {
        this.cleanups[i]();
      } catch (err) {
        reportError(err);
      }
    }
    this.cleanups.length = 0;
    for (const child of Array.from(this.children)) {
      child.dispose();
    }
    this.children.clear();
  }
};
var rootOwner = new Owner();
function jsx(type, props, key) {
  if (type === Fragment) {
    return { kind: "fragment", children: props ? props.children : null, key };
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
export {
  Fragment,
  jsx,
  jsxDEV,
  jsxs
};
