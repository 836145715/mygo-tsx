const host = globalThis.__mygo_host;
delete globalThis.__mygo_host;

export function registerStyles(styles) {
  host.registerStyles(JSON.stringify(styles));
}

export function createNode(type, props) {
  return host.createNode(String(type), props === undefined ? "" : JSON.stringify(props));
}

export function createText(initial) {
  return host.createText(String(initial));
}

export function setProp(id, key, value, rev) {
  host.setProp(
    Number(id),
    String(key),
    JSON.stringify(value === undefined ? null : value),
    rev === undefined || rev === null ? 0 : Number(rev)
  );
}

export function insertChild(parent, child, anchor) {
  host.insertChild(Number(parent), Number(child), anchor === undefined || anchor === null ? 0 : Number(anchor));
}

export function removeChild(parent, child) {
  host.removeChild(Number(parent), Number(child));
}

export function addEvent(id, event, cbId) {
  host.addEvent(Number(id), String(event), Number(cbId));
}

export function removeEvent(id, event, cbId) {
  host.removeEvent(Number(id), String(event), Number(cbId));
}

export function batchCommit(ops) {
  host.batchCommit(ops === undefined ? "" : JSON.stringify(ops));
}

export function reportError(message, stack) {
  host.reportError(String(message), stack === undefined ? "" : String(stack));
}

export function hmrRegisterSourceMap(moduleId, sourceName, lineOffset, mapJSON) {
  host.hmrRegisterSourceMap(
    String(moduleId),
    String(sourceName),
    Number(lineOffset) || 0,
    String(mapJSON)
  );
}

export function hmrValidateStyle(specJson) {
  host.hmrValidateStyle(String(specJson));
}

export function windowSize() {
  return host.windowSize();
}

export function subscribeWindowSize(cbId) {
  host.subscribeWindowSize(Number(cbId));
}

export function subscribeAfterFrame(cbId) {
  host.subscribeAfterFrame(Number(cbId));
}

export function unsubscribeAfterFrame(cbId) {
  host.unsubscribeAfterFrame(Number(cbId));
}

export function createAnimatedNumber(cbId, initial, animation) {
  host.createAnimatedNumber(
    Number(cbId),
    Number(initial),
    animation === undefined || animation === null ? "" : JSON.stringify(animation)
  );
}

export function setAnimatedNumberTarget(cbId, target) {
  host.setAnimatedNumberTarget(Number(cbId), Number(target));
}

export function destroyAnimatedNumber(cbId) {
  host.destroyAnimatedNumber(Number(cbId));
}

// Instance store bridge (Phase 5 M2): persistence across Reload/HMR and host
// injection/diagnostics. Entries are JSON objects {version, value}.
export function storeSnapshot() {
  return host.storeSnapshot();
}

export function storeContext() {
  return host.storeContext();
}

export function storeSet(key, entry) {
  host.storeSet(String(key), JSON.stringify(entry));
}

export function storeDelete(key) {
  host.storeDelete(String(key));
}

export function storeDiagnostic(key, reason) {
  host.storeDiagnostic(String(key), String(reason));
}

export function focusNode(id, options) {
  host.focusNode(
    Number(id),
    options === undefined || options === null ? "" : JSON.stringify(options)
  );
}

export function setChangedNode(id) {
  host.setChangedNode(Number(id));
}

export function setActiveDescendantNode(id, targetId) {
  host.setActiveDescendantNode(Number(id), Number(targetId));
}

export function nodeBounds(id) {
  return host.nodeBounds(Number(id));
}

export function scrollIntoView(id, options) {
  host.scrollIntoView(
    Number(id),
    options === undefined || options === null ? "" : JSON.stringify(options)
  );
}

export function scrollTo(id, options) {
  host.scrollTo(
    Number(id),
    options === undefined || options === null ? "" : JSON.stringify(options)
  );
}

export function scrollBy(id, options) {
  host.scrollBy(
    Number(id),
    options === undefined || options === null ? "" : JSON.stringify(options)
  );
}

export function scrollMetrics(id) {
  return host.scrollMetrics(Number(id));
}

export function measureText(text, style, maxWidth) {
  return host.measureText(
    String(text),
    style === undefined || style === null ? "" : String(style),
    maxWidth === undefined || maxWidth === null ? 0 : Number(maxWidth)
  );
}

export function inputSelection(id) {
  return host.inputSelection(Number(id));
}

export function inputSetSelection(id, start, end) {
  host.inputSetSelection(Number(id), Number(start), Number(end));
}

export function inputSelectAll(id) {
  host.inputSelectAll(Number(id));
}

export function inputReplaceText(id, start, end, text) {
  host.inputReplaceText(Number(id), Number(start), Number(end), String(text));
}

export function inputInsertText(id, text) {
  host.inputInsertText(Number(id), String(text));
}

// Generic host actions: capabilities and reactive window/file-drop
// subscriptions are synchronous bridge calls; OS/async actions return
// Promises created by the Go runtime's AsyncHostFunc plumbing.
export function hostCapabilities() {
  return host.hostCapabilities();
}

export function hostWindowState() {
  return host.hostWindowState();
}

export function hostSubscribeWindowState(cbId) {
  host.hostSubscribeWindowState(Number(cbId));
}

export function hostSubscribeFileDrop(cbId) {
  host.hostSubscribeFileDrop(Number(cbId));
}

export function hostUnsubscribeFileDrop(cbId) {
  host.hostUnsubscribeFileDrop(Number(cbId));
}

export function hostClipboardWriteText(text) {
  return host.hostClipboardWriteText(String(text));
}

export function hostClipboardReadText() {
  return host.hostClipboardReadText();
}

export function hostOpenURL(url) {
  return host.hostOpenURL(String(url));
}

export function hostPickFiles(optionsJson) {
  return host.hostPickFiles(String(optionsJson));
}

export function hostWindowStateQuery() {
  return host.hostWindowStateQuery();
}

export function hostSetWindowZoom(zoom) {
  return host.hostSetWindowZoom(Number(zoom));
}
