// Test double for the virtual __mygo_bridge module. Records protocol calls
// and allocates deterministic NodeIDs. Bundled into core unit tests only.
export let ops = [];
export let errors = [];
let nextId = 1;
export let focusCalls = [];
export let setChangedCalls = [];
export let boundsCalls = [];
export let scrollIntoViewCalls = [];
export let scrollToCalls = [];
export let scrollByCalls = [];
export let scrollMetricsCalls = [];
export let nextScrollMetrics = { valid: false };
export let nextBounds = { x: 0, y: 0, width: 0, height: 0, valid: false };
export function __setNextBounds(b) {
  nextBounds = b;
}
export function __setNextScrollMetrics(m) {
  nextScrollMetrics = m;
}

export function __resetBridge() {
  ops = [];
  errors = [];
  windowSizeCalls = 0;
  windowSizeSubscriptions = [];
  nextId = 1;
  focusCalls = [];
  setChangedCalls = [];
  boundsCalls = [];
  scrollIntoViewCalls = [];
  scrollToCalls = [];
  scrollByCalls = [];
  scrollMetricsCalls = [];
  nextScrollMetrics = { valid: false };
  nextBounds = { x: 0, y: 0, width: 0, height: 0, valid: false };
  hostCapabilitiesValue = {
    available: false,
    clipboard: false,
    openURL: false,
    pickFiles: false,
    fileDrop: false,
    window: false,
  };
  hostWindowStateValue = {
    ready: false,
    preferences: {
      reduceMotion: false,
      reduceTransparency: false,
      highContrast: false,
      alwaysShowScrollbars: false,
      accent: "",
      textScale: 1,
      pointer: "fine",
      anyPointer: "fine",
      noHover: false,
      noAnyHover: false,
    },
    active: true,
    zoom: 1,
    vibrancy: false,
    hidden: false,
  };
  hostWindowStateSubscriptions = [];
  hostFileDropSubscriptions = [];
  hostCalls = [];
  hostClipboardText = "";
  hostPickFilesResult = [];
  hostZoomResult = 1;
}

export function registerStyles(styles) {
  ops.push({ op: "registerStyles", styles });
}
export function createNode(type, props) {
  const id = nextId++;
  ops.push({ op: "createNode", id, type, props });
  return id;
}
export function createText(initial) {
  const id = nextId++;
  ops.push({ op: "createText", id, text: initial });
  return id;
}
export function setProp(id, key, value, rev) {
  ops.push({ op: "setProp", id, key, value, rev: rev === undefined ? 0 : rev });
}
export function insertChild(parent, child, anchor) {
  ops.push({ op: "insertChild", parent, child, anchor: anchor === undefined ? 0 : anchor });
}
export function removeChild(parent, child) {
  ops.push({ op: "removeChild", parent, child });
}
export function addEvent(id, event, cbId) {
  ops.push({ op: "addEvent", id, event, cbId });
}
export function removeEvent(id, event, cbId) {
  ops.push({ op: "removeEvent", id, event, cbId });
}
export function batchCommit(batch) {
  if (Array.isArray(batch)) {
    for (const op of batch) ops.push(op);
  }
  ops.push({ op: "batchCommit" });
}
export function reportError(message, stack) {
  errors.push({ message, stack });
  ops.push({ op: "reportError", message, stack });
}
export let hmrSourceMaps = [];
export function __resetHmrSourceMaps() {
  hmrSourceMaps = [];
}
export function hmrRegisterSourceMap(moduleId, sourceName, lineOffset, mapJSON) {
  hmrSourceMaps.push({ moduleId, sourceName, lineOffset, mapJSON });
}
export function hmrValidateStyle(specJson) {
  // Core unit tests use the stub bridge; validation errors are covered by Go
  // integration tests with the real adapter validator.
}
export let windowSizeCalls = 0;
export let windowSizeSubscriptions = [];
export function windowSize() {
  windowSizeCalls++;
  return JSON.stringify({ width: 0, height: 0, ready: false });
}
export function subscribeWindowSize(cbId) {
  windowSizeSubscriptions.push(cbId);
}
// In-memory Instance store bridge double for core Node tests.
export let storeEntries = {};
export let storeMode = { mode: "load", generation: 1 };
export let storeDiagnosticsLog = [];
export let storeSetCount = 0;
export function __resetStores() {
  storeEntries = {};
  storeMode = { mode: "load", generation: 1 };
  storeDiagnosticsLog = [];
  storeSetCount = 0;
}
export function storeSnapshot() {
  return JSON.stringify(storeEntries);
}
export function storeContext() {
  return JSON.stringify(storeMode);
}
export function storeSet(key, entry) {
  storeSetCount++;
  storeEntries[String(key)] = entry;
}
export function storeDelete(key) {
  delete storeEntries[String(key)];
}
export function storeDiagnostic(key, reason) {
  storeDiagnosticsLog.push({ key: String(key), reason: String(reason) });
}
export function focusNode(id, options) {
  focusCalls.push({ id, options });
}
export function setChangedNode(id) {
  setChangedCalls.push(id);
}
export function nodeBounds(id) {
  boundsCalls.push(id);
  return JSON.stringify(nextBounds);
}
export function scrollIntoView(id, options) {
  scrollIntoViewCalls.push({ id, options });
}
export function scrollTo(id, options) {
  scrollToCalls.push({ id, options });
}
export function scrollBy(id, options) {
  scrollByCalls.push({ id, options });
}
export function scrollMetrics(id) {
  scrollMetricsCalls.push(id);
  return JSON.stringify(nextScrollMetrics);
}

// Generic host action bridge doubles.
export let hostCapabilitiesValue = {
  available: false,
  clipboard: false,
  openURL: false,
  pickFiles: false,
  fileDrop: false,
  window: false,
};
export let hostWindowStateValue = {
  ready: false,
  preferences: {
    reduceMotion: false,
    reduceTransparency: false,
    highContrast: false,
    alwaysShowScrollbars: false,
    accent: "",
    textScale: 1,
    pointer: "fine",
    anyPointer: "fine",
    noHover: false,
    noAnyHover: false,
  },
  active: true,
  zoom: 1,
  vibrancy: false,
  hidden: false,
};
export let hostWindowStateSubscriptions = [];
export let hostFileDropSubscriptions = [];
export let hostCalls = [];
export let hostClipboardText = "";
export let hostPickFilesResult = [];
export let hostZoomResult = 1;

export function __setHostCapabilities(caps) {
  hostCapabilitiesValue = { ...hostCapabilitiesValue, ...caps };
}
export function __setHostWindowState(state) {
  hostWindowStateValue = { ...hostWindowStateValue, ...state };
}
export function __setHostClipboardText(text) {
  hostClipboardText = String(text);
}
export function __setHostPickFilesResult(paths) {
  hostPickFilesResult = paths.slice();
}
export function __setHostZoomResult(zoom) {
  hostZoomResult = zoom;
}


export function hostCapabilities() {
  return JSON.stringify(hostCapabilitiesValue);
}
export function hostWindowState() {
  return JSON.stringify(hostWindowStateValue);
}
export function hostSubscribeWindowState(cbId) {
  hostWindowStateSubscriptions.push(cbId);
}
export function hostSubscribeFileDrop(cbId) {
  hostFileDropSubscriptions.push(cbId);
}
export function hostUnsubscribeFileDrop(cbId) {
  const i = hostFileDropSubscriptions.indexOf(cbId);
  if (i >= 0) hostFileDropSubscriptions.splice(i, 1);
}
// Core tests run synchronously in a script runtime without an event loop, so
// the stub's async bridge doubles use synchronous thenables. Go integration
// tests cover the real Promise path through runtime AsyncHostFunc.
function syncResolved(value) {
  return {
    then(onFulfilled, onRejected) {
      if (typeof onFulfilled !== "function") return syncResolved(value);
      try {
        return syncResolved(onFulfilled(value));
      } catch (err) {
        return { then(_ok, onErr) { if (typeof onErr === "function") onErr(err); } };
      }
    },
    catch() {
      return syncResolved(value);
    },
  };
}
export function hostClipboardWriteText(text) {
  hostCalls.push({ name: "clipboardWriteText", text });
  return syncResolved(undefined);
}
export function hostClipboardReadText() {
  hostCalls.push({ name: "clipboardReadText" });
  return syncResolved(hostClipboardText);
}
export function hostOpenURL(url) {
  hostCalls.push({ name: "openURL", url });
  return syncResolved(undefined);
}
export function hostPickFiles(optionsJson) {
  hostCalls.push({ name: "pickFiles", optionsJson });
  return syncResolved(JSON.stringify(hostPickFilesResult));
}
export function hostWindowStateQuery() {
  hostCalls.push({ name: "windowStateQuery" });
  return syncResolved(JSON.stringify(hostWindowStateValue));
}
export function hostSetWindowZoom(zoom) {
  hostCalls.push({ name: "setWindowZoom", zoom });
  return syncResolved(hostZoomResult);
}
