// Style helpers shared by base components, headless controls and UIArc
// components. This module has no theme/appearance dependency.

import type { StyleSpec } from "@mygo-tsx/core";
import type { LooseSize, Size } from "../types";

export function mergeStyle(
  base: () => StyleSpec,
  override?: StyleSpec | (() => StyleSpec)
): () => StyleSpec {
  return () => {
    const b = base();
    const o = typeof override === "function" ? override() : override;
    return o ? { ...b, ...o } : b;
  };
}

export function normalizeSize(size?: LooseSize): Size {
  switch (size) {
    case "sm":
    case "small":
      return "small";
    case "lg":
    case "large":
      return "large";
    default:
      return "medium";
  }
}

/** Default spring transitions shared by headless activation controls. */
export function controlMotion(): StyleSpec["animate"] {
  return {
    spring: "snappy",
    colors: true,
    pose: true,
    opacity: true,
  };
}
