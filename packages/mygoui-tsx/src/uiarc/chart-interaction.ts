// Shared interaction state for chart Select areas and their custom tooltip
// layers: tracks pointer hover, keyboard/modality focus, and the native
// tooltip's dismiss-on-press behavior (a press hides the tip until the pointer
// leaves and returns) without timers or frame loops.

import { afterNextFrame, onCleanup, signal } from "@mygo-tsx/core";
import type { EventPayload } from "@mygo-tsx/core";

export interface ChartHoverTipState {
  hovering: ReturnType<typeof signal<boolean>>;
  focusVisible: ReturnType<typeof signal<boolean>>;
  focused: ReturnType<typeof signal<boolean>>;
  tipDismissed: ReturnType<typeof signal<boolean>>;
  onEnter: () => void;
  onMove: () => void;
  onLeave: () => void;
  onPointer: (event: EventPayload) => void;
  onFocusChange: (event: EventPayload) => void;
}

/** Create shared hover/focus/press-dismiss tooltip modality state. */
export function createChartHoverTipState(): ChartHoverTipState {
  const hovering = signal(false);
  const focusVisible = signal(false);
  const focused = signal(false);
  const tipDismissed = signal(false);
  let hoverMature = false;
  let pointerFocusing = false;
  let cancelMature: (() => void) | null = null;

  const cancelPending = () => {
    if (cancelMature) {
      cancelMature();
      cancelMature = null;
    }
  };
  const scheduleMature = () => {
    if (hoverMature || cancelMature) return;
    cancelMature = afterNextFrame(() => {
      cancelMature = null;
      if (hovering.get()) hoverMature = true;
    });
  };
  onCleanup(cancelPending);

  return {
    hovering,
    focusVisible,
    focused,
    tipDismissed,
    onEnter: () => {
      hovering.set(true);
      hoverMature = false;
      tipDismissed.set(false);
      scheduleMature();
    },
    onMove: () => {
      if (!hovering.get()) {
        hovering.set(true);
        tipDismissed.set(false);
        hoverMature = false;
      }
      scheduleMature();
    },
    onLeave: () => {
      hovering.set(false);
      hoverMature = false;
      tipDismissed.set(false);
      cancelPending();
    },
    onPointer: (event: EventPayload) => {
      const kind = String(event.kind || "");
      if (kind === "press") {
        pointerFocusing = true;
        if (hovering.get() && hoverMature) tipDismissed.set(true);
      }
    },
    onFocusChange: (event: EventPayload) => {
      const nextFocused = Boolean(event.value);
      focused.set(nextFocused);
      if (nextFocused) {
        focusVisible.set(!pointerFocusing);
        pointerFocusing = false;
      } else {
        focusVisible.set(false);
        pointerFocusing = false;
      }
    },
  };
}
