// Experimental Phase 5 HMR patch appended to the real @mygo-tsx/core ESM
// bundle by the Phase 5 spike only. It is NOT production code and does not
// change packages/core/src/index.ts or runtime/core_virtual.js.
//
// It gives the core descriptor runtime two small capabilities needed to test
// same-runtime HMR:
//   1. component proxies (functions tagged __mygoHmrProxy) mount as tracked
//      instances whose latest target code is read when re-rendered;
//   2. __mygoHmrRerenderChanged() re-renders only component instances whose
//      stable proxy signature changed, leaving other instances untouched.

const __mygoHmrInstances = new Set();
const __mygoHmrOrigMountDescriptor = mountDescriptor;

mountDescriptor = function (desc, parentHost) {
  const norm = normalizeDescriptor(desc);
  if (norm && norm.kind === "component" && norm.component && norm.component.__mygoHmrProxy) {
    return __mygoHmrMountComponent(norm, parentHost);
  }
  return __mygoHmrOrigMountDescriptor(desc, parentHost);
};

function __mygoHmrMountComponent(norm, parentHost) {
  const parentOwner = currentOwner || rootOwner;
  // A component's rendered host subtree can change on a hot update. In this
  // spike every host that directly owns an HMR component is declared with a
  // dynamic children list before its create op is sealed, so the adapter's
  // children signal rebuilds that host's child list when nodes are replaced.
  parentHost.dynamicChildren = true;
  const entry = new CompositeEntry(parentOwner, parentHost);
  const proxy = norm.component;
  const inst = {
    entry: entry,
    proxy: proxy,
    props: norm.props || {},
    signature: proxy.__mygoHmrSignature,
    renderOwner: null,
    renders: 0,
    failed: false
  };
  entry.__mygoHmrInst = inst;
  __mygoHmrInstances.add(inst);
  const originalDisposeTree = entry.disposeTree.bind(entry);
  entry.disposeTree = function () {
    __mygoHmrInstances.delete(inst);
    originalDisposeTree();
  };
  __mygoHmrRenderInstance(inst, parentHost);
  return entry;
}

function __mygoHmrRenderInstance(inst, parentHost) {
  const prevOwner = currentOwner;
  const oldChildren = inst.entry.children;
  inst.entry.children = [];
  for (const child of oldChildren) {
    child.disposeTree();
  }
  if (inst.renderOwner) {
    inst.renderOwner.dispose();
    inst.renderOwner = null;
  }
  const runOwner = new Owner(inst.entry);
  inst.renderOwner = runOwner;
  currentOwner = runOwner;
  inst.failed = false;
  inst.renders++;
  let rendered = null;
  try {
    rendered = inst.proxy(inst.props);
  } catch (err) {
    inst.failed = true;
    reportError(err);
  }
  try {
    if (!inst.failed) {
      mountChildrenInto(rendered, inst.entry.children, parentHost);
    }
  } catch (err) {
    inst.failed = true;
    reportError(err);
  } finally {
    currentOwner = prevOwner;
  }
  inst.signature = inst.proxy.__mygoHmrSignature;
}

function __mygoHmrRerenderChanged() {
  const list = Array.from(__mygoHmrInstances);
  let changed = 0;
  for (const inst of list) {
    if (!__mygoHmrInstances.has(inst)) continue;
    if (inst.signature !== inst.proxy.__mygoHmrSignature) {
      __mygoHmrRenderInstance(inst, inst.entry.parentHost);
      inst.entry.parentHost.syncChildren();
      changed++;
    }
  }
  if (changed > 0) flushOps();
  return changed;
}

function __mygoHmrSnapshotInstances() {
  const out = [];
  for (const inst of __mygoHmrInstances) {
    out.push({ id: inst.proxy.__mygoHmrId, renders: inst.renders, failed: inst.failed });
  }
  return out;
}

export { __mygoHmrInstances, __mygoHmrRerenderChanged, __mygoHmrSnapshotInstances };
