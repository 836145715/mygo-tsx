// Generic window-level portal layer with optional modal focus scope
// (native Element.Modal), backdrop, Escape/outside dismissal and auto-focus.
// Renders arbitrary children outside the normal flow, like Overlay without an
// anchor, for custom popovers/sheets/command palettes and focus trapping.
import { host } from "../jsx";
import { signal } from "../reactive";

function readBool(v: any): boolean {
  if (typeof v === "function") return Boolean(v());
  if (v && typeof v === "object" && typeof v.get === "function") return Boolean(v.get());
  return Boolean(v);
}

function setUserRef(ref: any, value: any): void {
  if (!ref) return;
  try {
    if (typeof ref === "function") ref(value);
    else if (typeof ref === "object") ref.current = value;
  } catch (_) {
    // A failing user ref must not break the portal tree.
  }
}

function makePortalHandle(node: any, methods: any): any {
  if (!node) return null;
  return {
    id: node.id,
    focus: (opts?: any) => node.focus(opts),
    setChanged: () => node.setChanged(),
    bounds: () => node.bounds(),
    scrollIntoView: (opts?: any) => node.scrollIntoView(opts),
    scrollTo: (opts?: any) => node.scrollTo(opts),
    scrollBy: (opts?: any) => node.scrollBy(opts),
    getScrollMetrics: () => node.getScrollMetrics(),
    open: methods.open,
    close: methods.close,
    toggle: methods.toggle,
    isOpen: methods.isOpen,
  };
}

export function Portal(props: any = {}): any {
  const p = props || {};
  const controlled = p.open !== undefined;
  const state = signal(p.defaultOpen === undefined ? true : Boolean(p.defaultOpen));
  const current = () => (controlled ? readBool(p.open) : state.get());
  const notify = (next: boolean, source?: any) => {
    if (!controlled) state.set(next);
    const ev =
      source && typeof source === "object"
        ? { ...source, type: "change", value: next }
        : { type: "change", target: 0, value: next };
    if (typeof p.onChange === "function") p.onChange(ev);
    if (typeof p.onOpenChange === "function") p.onOpenChange(next);
  };
  const methods = {
    open: () => notify(true),
    close: () => notify(false),
    toggle: () => notify(!current()),
    isOpen: () => current(),
  };
  const rest: any = { ...p };
  delete rest.defaultOpen;
  delete rest.onOpenChange;
  delete rest.ref;
  rest.open = current;
  rest.onChange = (e: any) => notify(Boolean(e && e.value), e);
  if (p.ref !== undefined) {
    let last: any = null;
    rest.ref = (node: any) => {
      if (node) {
        last = makePortalHandle(node, methods);
        setUserRef(p.ref, last);
      } else {
        if (last) setUserRef(p.ref, null);
        last = null;
      }
    };
  }
  return host("Portal", rest);
}
