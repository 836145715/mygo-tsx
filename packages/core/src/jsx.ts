// JSX descriptor runtime helpers (components return descriptors) and the
// custom-widget TSX tag factory.
import { Fragment } from "./meta";
import { For } from "./components/controlflow";

export function host(type: string, props: any): any {
  return { kind: "host", type, props: props || {} };
}

export function jsx(type: any, props: any, key?: any): any {
  if (type === Fragment) {
    return { kind: "fragment", children: props ? props.children : null, key };
  }
  if (typeof type === "function") {
    let merged = props || {};
    // Automatic JSX passes `key` as the third argument, while For exposes the
    // key function as a prop. Merge it back for For so `<For key={...}>`
    // behaves like For({ key: ... }); explicit props.key wins.
    if (type === For && key !== undefined && merged.key === undefined) {
      merged = { ...merged, key };
    }
    return { kind: "component", component: type, props: merged, key };
  }
  if (typeof type === "string") {
    return { kind: "host", type, props: props || {}, key };
  }
  throw new Error("mygo-tsx: invalid JSX element type: " + String(type));
}

export const jsxs = jsx;
export const jsxDEV = jsx;

// widget returns a TSX component function for a custom widget registered on
// the Go Engine with RegisterWidget(name). Use it as:
//
//	const StreamProbe = widget("StreamProbe");
//	<StreamProbe streamId={1} label={...} />
//
// so TSX tags do not need a compile-time declaration for each custom widget.
export function widget(type: string): (props?: any) => any {
  const name = String(type);
  return function customWidget(props: any = {}): any {
    return host(name, { ...props });
  };
}
