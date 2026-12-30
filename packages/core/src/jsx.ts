// JSX descriptor runtime helpers (components return descriptors) and the
// custom-widget TSX tag factory.
import { Fragment } from "./meta";
import { For, Show, Dynamic } from "./components/controlflow";
import { StoreProvider as StoreProviderImpl } from "./store";
import { contextForProvider } from "./context";

export function host(type: string, props: any): any {
  return { kind: "host", type, props: props || {} };
}

export function jsx(type: any, props: any, key?: any): any {
  if (type === Fragment) {
    return { kind: "fragment", children: props ? props.children : null, key };
  }
  if (type === Show) {
    const p = props || {};
    return {
      kind: "show",
      when: p.when,
      children: p.children,
      fallback: p.fallback !== undefined ? p.fallback : p.otherwise,
      key,
    };
  }
  if (type === For) {
    const p = props || {};
    let rowKey = p.key;
    // Automatic JSX passes key as the third argument; For exposes its row key
    // function as a prop, so merge it back unless an explicit props.key wins.
    if (rowKey === undefined && key !== undefined) rowKey = key;
    return {
      kind: "for",
      each: p.each,
      key: rowKey,
      render: p.children !== undefined ? p.children : p.render,
    };
  }
  if (type === Dynamic) {
    const p = props || {};
    return {
      kind: "dynamic",
      component: p.component,
      props: p.props !== undefined ? p.props : p,
      key,
    };
  }
  if (type === StoreProviderImpl) {
    return StoreProviderImpl({ ...(props || {}), key });
  }
  const ctx = contextForProvider(type);
  if (ctx) {
    const p = props || {};
    return {
      kind: "context",
      context: ctx,
      value: p.value,
      children: p.children,
      key: key !== undefined ? key : p.key,
    };
  }
  if (typeof type === "function") {
    return { kind: "component", component: type, props: props || {}, key };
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
