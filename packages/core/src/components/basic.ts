// Basic layout, text, input and display host descriptors.
import { host } from "../jsx";
import { toTextProp } from "../text";

export function Box(props: any = {}): any {
  return host("Box", props);
}

export function Column(props: any = {}): any {
  return host("Column", props);
}

export function Row(props: any = {}): any {
  return host("Row", props);
}

// TitleBar maps to a MyGo Row that drags a hidden-titlebar window and clears
// the native window controls using Context.TitleBar insets.
export function TitleBar(props: any = {}): any {
  return host("TitleBar", props);
}

// Phase 2 component descriptors. Each returns a host descriptor; the Go
// adapter maps it to a real MyGo primitive (see docs/02-architecture.md §12).

export function Grid(props: any = {}): any {
  return host("Grid", { ...props });
}

export function Split(props: any = {}): any {
  return host("Split", { ...props });
}

export function ButtonBase(props: any = {}): any {
  return host("ButtonBase", { ...props });
}

export function Icon(props: any = {}): any {
  return host("Icon", { ...props });
}

export function Image(props: any = {}): any {
  return host("Image", { ...props });
}

export function Badge(props: any = {}): any {
  const p = { ...props };
  if (p.text === undefined) p.text = toTextProp(p.children);
  delete p.children;
  return host("Badge", p);
}

// Spinner maps to MyGo's native ui.Spinner(): an indeterminate progress
// indicator that keeps turning natively (continuous animation lives in Go,
// never in a JS frame loop). Size it with style w/h; color with style fg.
export function Spinner(props: any = {}): any {
  const p = { ...props };
  delete p.children;
  return host("Spinner", p);
}

export function Divider(props: any = {}): any {
  return host("Divider", { ...props });
}

export function Progress(props: any = {}): any {
  return host("Progress", { ...props });
}

export function Text(props: any = {}): any {
  const p = { ...props };
  if (p.text === undefined) p.text = toTextProp(p.children);
  delete p.children;
  return host("Text", p);
}

export function Button(props: any = {}): any {
  const p = { ...props };
  if (p.text === undefined) p.text = toTextProp(p.children);
  delete p.children;
  return host("Button", p);
}

// Signals passed as `value` are unwrapped to getters so the native controlled
// value binding sees a reactive getter instead of a plain object.
function unwrapSignalValue(p: any): void {
  if (p.value && typeof p.value === "object" && typeof p.value.get === "function") {
    const sig = p.value;
    p.value = () => sig.get();
  }
}

export function Input(props: any = {}): any {
  const p = { ...props };
  unwrapSignalValue(p);
  delete p.children;
  return host("Input", p);
}

// One-time-code field backed by MyGo's native ui.OneTimeCodeInput: one text
// editor drawn as boxes, with native focus, keyboard, paste, IME/autofill and
// a single RoleTextField accessibility node.
export function OneTimeCodeInput(props: any = {}): any {
  const p = { ...props };
  unwrapSignalValue(p);
  delete p.children;
  return host("OneTimeCodeInput", p);
}
