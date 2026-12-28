// Test double for the virtual __mygo_bridge module. Records protocol calls
// and allocates deterministic NodeIDs. Bundled into core unit tests only.
export let ops = [];
export let errors = [];
let nextId = 1;

export function __resetBridge() {
  ops = [];
  errors = [];
  nextId = 1;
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
export function setProp(id, key, value) {
  ops.push({ op: "setProp", id, key, value });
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
export function batchCommit() {
  ops.push({ op: "batchCommit" });
}
export function reportError(message, stack) {
  errors.push({ message, stack });
  ops.push({ op: "reportError", message, stack });
}
