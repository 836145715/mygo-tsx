export { jsx, jsxs, jsxDEV, Fragment } from "./index";

export namespace JSX {
  type Element = unknown;
  interface ElementChildrenAttribute {
    children: {};
  }
  interface IntrinsicElements {
    [elemName: string]: any;
  }
}
