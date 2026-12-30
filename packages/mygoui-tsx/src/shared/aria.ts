// Generic ARIA / accessibility prop forwarding shared by headless wrappers.
// Wave 1 added these props to core CommonProps; headless components forward
// the ones present in their incoming props without inventing defaults.
import type { CommonProps } from "@mygo-tsx/core";

export type AriaProps = Pick<
  CommonProps,
  | "role"
  | "orientation"
  | "focusGroup"
  | "focusable"
  | "group"
  | "accessSelected"
  | "accessExpanded"
  | "accessHidden"
  | "labelledBy"
  | "describedBy"
  | "description"
  | "error"
  | "invalid"
  | "range"
  | "valueText"
  | "step"
  | "onKeyDown"
  | "onPointerEnter"
  | "onPointerLeave"
  | "onPointerMove"
  | "onFocusChange"
>;

const ARIA_KEYS: Array<keyof AriaProps | "key"> = [
  "key",
  "role",
  "orientation",
  "focusGroup",
  "focusable",
  "group",
  "accessSelected",
  "accessExpanded",
  "accessHidden",
  "labelledBy",
  "describedBy",
  "description",
  "error",
  "invalid",
  "range",
  "valueText",
  "step",
  "onKeyDown",
  "onPointerEnter",
  "onPointerLeave",
  "onPointerMove",
  "onFocusChange",
];

/** Pick only accessibility/pointer props that were explicitly provided. */
export function ariaProps(props: any): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of ARIA_KEYS) {
    if (props[key] !== undefined) out[key] = props[key];
  }
  return out;
}
