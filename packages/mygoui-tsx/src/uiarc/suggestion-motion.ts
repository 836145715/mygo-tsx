// Suggestion popup motion matching reference headless.PopupMotion enter:
// 160ms ease-out (opacity 0, translate Y -5, scale .98), with a short
// standard-eased exit so the panel is nearly gone by the first close frame.
// Kept separate from the spring-based picker preset used by other overlays.
import type { OverlayMotionSpec } from "@mygo-tsx/core";

function instantSuggestionMotion(): OverlayMotionSpec {
  return {
    duration: 1,
    scale: 1,
    y: 0,
    x: 0,
    opacity: 0,
    exitDuration: -1,
    exitScale: 1,
    exitY: 0,
    exitX: 0,
    exitOpacity: 0,
  };
}

export function arcSuggestionMotion(reduce: boolean): OverlayMotionSpec {
  if (reduce) return instantSuggestionMotion();
  return {
    duration: 160,
    easing: "easeOut",
    // Match the reference popup's close frames: the panel is nearly gone by
    // the first captured frame (beta.14 / reference baseline behavior).
    exitDuration: 120,
    exitEasing: [0.22, 1, 0.36, 1],
    scale: 0.98,
    y: -5,
    opacity: 0,
    exitScale: 0.99,
    exitY: -3,
    exitOpacity: 0,
  };
}
