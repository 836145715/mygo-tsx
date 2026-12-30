// Generic overlay/popup host component.
//
// `Overlay` composes a host node with an optional trigger slot (wrapped in a
// synthetic `OverlayTrigger` child so the adapter can anchor the native layer
// to any element), panel children, controlled/uncontrolled open state and an
// imperative `OverlayHandle` ref (open/close/toggle/isOpen plus NodeHandle).
import { host } from "../jsx";
import { signal } from "../reactive";

function readBool(v: any): boolean {
  if (typeof v === "function") return Boolean(v());
  if (v && typeof v === "object" && typeof v.get === "function") return Boolean(v.get());
  return Boolean(v);
}

function isDescriptor(v: any): boolean {
  if (Array.isArray(v)) {
    return v.some((item) => !!item && typeof item === "object" && typeof item.kind === "string");
  }
  return !!v && typeof v === "object" && typeof v.kind === "string";
}

function setUserRef(ref: any, value: any): void {
  if (!ref) return;
  try {
    if (typeof ref === "function") {
      ref(value);
    } else if (typeof ref === "object") {
      ref.current = value;
    }
  } catch (_) {
    // A failing user ref must not break the overlay tree.
  }
}

function makeOverlayHandle(node: any, methods: any): any {
  if (!node) return null;
  return {
    id: node.id,
    focus: (opts?: any) => node.focus(opts),
    setChanged: () => node.setChanged(),
    bounds: () => node.bounds(),
    scrollIntoView: (opts?: any) => node.scrollIntoView(opts),
    open: methods.open,
    close: methods.close,
    toggle: methods.toggle,
    isOpen: methods.isOpen,
  };
}

export function Overlay(props: any = {}): any {
  const p = props || {};
  const controlled = p.open !== undefined;
  const state = signal(Boolean(p.defaultOpen));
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
  delete rest.trigger;
  delete rest.defaultOpen;
  delete rest.onOpenChange;
  delete rest.ref;

  let trigger = p.trigger;
  if (trigger === undefined && isDescriptor(p.anchor)) {
    trigger = p.anchor;
    delete rest.anchor;
  }

  // Always pass a getter so both controlled props and the uncontrolled local
  // signal stay in sync with the native layer.
  rest.open = current;
  rest.onChange = (e: any) => notify(Boolean(e && e.value), e);

  if (p.ref !== undefined) {
    let last: any = null;
    rest.ref = (node: any) => {
      if (node) {
        last = makeOverlayHandle(node, methods);
        setUserRef(p.ref, last);
      } else {
        if (last) setUserRef(p.ref, null);
        last = null;
      }
    };
  }

  const slotChildren: any[] = [];
  if (trigger !== undefined && trigger !== null) {
    slotChildren.push(host("OverlayTrigger", { children: trigger }));
  }
  if (p.children !== undefined) slotChildren.push(p.children);
  if (slotChildren.length > 0) rest.children = slotChildren;
  else delete rest.children;
  return host("Overlay", rest);
}

export function Popup(props: any = {}): any {
  return Overlay(props);
}
