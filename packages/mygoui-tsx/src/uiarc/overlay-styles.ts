// Local UIArc overlay/menu/picker style helpers ported from reference
// uiarc/overlay.go, pickers.go, menu.go and command.go. Kept separate from
// styles.ts so the shared base helpers stay untouched while the overlay family
// converges on 1:1 reference geometry, colors and motion.

import { windowSize } from "@mygo-tsx/core";
import type { ConstantStyleSpec, EasingSpec, OverlayMotionSpec, StyleSpec } from "@mygo-tsx/core";
import { MotionTokens, NeutralScale, TypeScale, alpha, mixOklab, type Tokens } from "../theme";

/** Reference uiarc `compactWindow`: window content width below 600 DIPs. */
export function useOverlayCompact(): () => boolean {
  const size = windowSize();
  return () => (size.get().width || 0) < 600;
}

export const OverlayGeometry = {
  pickerPanelRadius: 20,
  pickerPanelPad: 6,
  pickerPanelGap: 2,
  pickerPanelMaxH: 300,
  pickerOptionMinH: 36,
  pickerOptionPadY: 8,
  pickerOptionPadX: 12,
  pickerOptionRadius: 14,
  pickerOptionGap: 12,
  menuPanelRadius: 18,
  menuPanelPad: 5,
  menuRowMinH: 34,
  menuRowPadX: 11,
  menuRowRadius: 13,
  popoverRadius: 18,
  popoverPad: 16,
  popoverGap: 8,
  tooltipRadius: 11,
  tooltipPadY: 6,
  tooltipPadX: 12,
  tooltipMaxW: 320,
  popconfirmWidth: 280,
  popconfirmPad: 14,
  popconfirmGap: 12,
  dialogWidth: 440,
  dialogRadius: 24,
  dialogPad: 20,
  alertWidth: 420,
  alertPad: 22,
  sheetMaxW: 576,
  drawerWidth: 360,
  drawerMaxCross: 420,
  drawerRadius: 22,
  commandRadius: 20,
  toastWidth: 380,
} as const;

/** Reference overlay surface: SurfaceRaised, Border, Foreground, floating shadow. */
export function arcOverlaySurface(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return {
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surfaceRaised,
    fg: t.foreground,
    shadow: t.shadows.floating,
    ...(overrides || {}),
  };
}

/** Reference scrim: black .42 light / .56 dark. */
export function arcScrimColor(t: Tokens): string {
  return alpha("#000000", t.dark ? 0.56 : 0.42);
}

function instantMotion(): OverlayMotionSpec {
  return {
    duration: 1,
    scale: 1,
    y: 0,
    x: 0,
    opacity: 0,
    exitDuration: 1,
    exitScale: 1,
    exitY: 0,
    exitX: 0,
    exitOpacity: 0,
  };
}

/**
 * Popover / menu popup motion. Reference Popover layers start their entry with
 * headless PopupMotion (160ms ease-out, enter opacity0 / y -5 / scale .98)
 * before the uiarc surface style installs its exit (160ms ease-exit, exit
 * opacity0 / y -3 / scale .98).
 */
export function arcPopupMotion(reduce: boolean, overrides?: Partial<OverlayMotionSpec>): OverlayMotionSpec {
  if (reduce) return instantMotion();
  return {
    duration: MotionTokens.duration.fast,
    easing: "easeOut",
    exitDuration: MotionTokens.duration.fast,
    exitEasing: MotionTokens.ease.exit,
    scale: 0.98,
    y: -5,
    opacity: 0,
    exitScale: 0.98,
    exitY: -3,
    exitOpacity: 0,
    ...(overrides || {}),
  };
}

/** Menu popup motion: reference drawn-menu popup timed 160ms EaseOut in
 *  (scale .98, y -5, opacity 0) / EaseIn out (scale .99, y -3). */
export function arcMenuMotion(reduce: boolean): OverlayMotionSpec {
  if (reduce) return instantMotion();
  return {
    duration: 160,
    easing: "easeOut",
    exitDuration: 160,
    exitEasing: "easeIn",
    scale: 0.98,
    y: -5,
    x: 0,
    opacity: 0,
    exitScale: 0.99,
    exitY: -3,
    exitX: 0,
    exitOpacity: 0,
    flip: true,
  };
}

/** Dropdown/Split menu motion: reference PopoverMenuButton popupMotion
 *  (Smooth spring in, 160ms exit, enter .97/-5, exit .985/-3). */
export function arcMenuSpringMotion(reduce: boolean): OverlayMotionSpec {
  if (reduce) return instantMotion();
  return {
    spring: { ...MotionTokens.spring.smooth },
    exitDuration: MotionTokens.duration.fast,
    exitEasing: MotionTokens.ease.exit,
    scale: 0.97,
    y: -5,
    opacity: 0,
    exitScale: 0.985,
    exitY: -3,
    exitOpacity: 0,
  };
}

/** Context menu motion: reference headless FadeMotion, timed opacity-only
 *  160ms EaseOut in / 120ms EaseIn out with no pose transform. */
export function arcMenuFadeMotion(reduce: boolean): OverlayMotionSpec {
  if (reduce) return instantMotion();
  return {
    duration: 160,
    easing: "easeOut",
    exitDuration: 120,
    exitEasing: "easeIn",
    scale: 1,
    x: 0,
    y: 0,
    opacity: 0,
    exitScale: 1,
    exitX: 0,
    exitY: 0,
    exitOpacity: 0,
    flip: false,
  };
}

/** Picker popup motion: Snappy spring, exit 120ms. */
export function arcPickerMotion(reduce: boolean): OverlayMotionSpec {
  if (reduce) return instantMotion();
  return {
    spring: { ...MotionTokens.spring.snappy },
    exitDuration: MotionTokens.duration.instant,
    exitEasing: MotionTokens.ease.standard,
    scale: 0.97,
    y: -6,
    opacity: 0,
    exitScale: 0.98,
    exitY: -3,
    exitOpacity: 0,
  };
}

/** Modal motion: Smooth spring, exit 180ms. */
export function arcModalMotion(
  reduce: boolean,
  pose: { scale?: number; y?: number; exitScale?: number; exitY?: number; x?: number; exitX?: number } = {}
): OverlayMotionSpec {
  if (reduce) return instantMotion();
  return {
    spring: { ...MotionTokens.spring.smooth },
    exitDuration: MotionTokens.duration.exit,
    exitEasing: MotionTokens.ease.exit,
    scale: pose.scale ?? 0.96,
    y: pose.y ?? 8,
    x: pose.x ?? 0,
    opacity: 0,
    exitScale: pose.exitScale ?? 0.98,
    exitY: pose.exitY ?? 4,
    exitX: pose.exitX ?? 0,
    exitOpacity: 0,
  };
}

export interface ArcModalMotionSpec {
  enter: ConstantStyleSpec;
  exit: ConstantStyleSpec;
  duration: number;
  easing?: EasingSpec;
  exitDuration?: number;
  exitEasing?: EasingSpec;
}

/**
 * Reference modal layer motion (headless dialog/drawer timing): a timed
 * EaseOut enter with the reference enter pose, and the uiarc 180ms exit curve
 * with its exit pose.
 */
export function arcModalMotionStyle(reduce: boolean, spec: ArcModalMotionSpec): StyleSpec {
  if (reduce) {
    return {
      animate: {
        duration: 1,
        easing: "linear",
        exitDuration: 1,
        exitEasing: "linear",
        pose: true,
        opacity: true,
      },
      enter: { opacity: 0 },
      exit: { opacity: 0 },
    };
  }
  return {
    animate: {
      duration: spec.duration,
      easing: spec.easing ?? "easeOut",
      exitDuration: spec.exitDuration ?? MotionTokens.duration.exit,
      exitEasing: spec.exitEasing ?? MotionTokens.ease.exit,
      pose: true,
      opacity: true,
    },
    enter: spec.enter,
    exit: spec.exit,
  };
}

/**
 * Reference modal scrim fade: the modal overlay's Smooth spring on opacity
 * (native DialogBase derives the same fade from the panel transition).
 */
export function arcScrimMotionStyle(reduce: boolean): StyleSpec {
  if (reduce) {
    return {
      animate: { duration: 1, easing: "linear", opacity: true },
      enter: { opacity: 0 },
      exit: { opacity: 0 },
    };
  }
  return {
    animate: { spring: { ...MotionTokens.spring.smooth }, opacity: true },
    enter: { opacity: 0 },
    exit: { opacity: 0 },
  };
}

/**
 * Tooltip motion: reference entries use an opacity-only headless fade (no
 * pose), while the uiarc surface installs the exit (120ms Standard ease with
 * the .98 exit scale). The enter fade uses the enter curve over a duration
 * long enough to still be visibly mid-fade at the first ~50ms acceptance
 * frame while matching the settled reference frames.
 */
export function arcTooltipMotion(reduce: boolean): OverlayMotionSpec {
  if (reduce) return instantMotion();
  return {
    duration: 320,
    easing: [0.16, 1, 0.3, 1],
    exitDuration: MotionTokens.duration.instant,
    exitEasing: MotionTokens.ease.standard,
    scale: 1,
    y: 0,
    opacity: 0,
    exitScale: 0.98,
    exitY: 0,
    exitOpacity: 0,
  };
}

/** Reference picker popup panel: r20 p6 gap2 SurfaceRaised floating, maxH300. */
export function arcPickerPanelFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return arcOverlaySurface(t, {
    p: OverlayGeometry.pickerPanelPad,
    gap: OverlayGeometry.pickerPanelGap,
    radius: OverlayGeometry.pickerPanelRadius,
    maxH: OverlayGeometry.pickerPanelMaxH,
    overflow: "scroll",
    ...(overrides || {}),
  });
}

/** Persistent listbox surface: Surface+Border r20 p6 gap2, no floating shadow. */
export function arcListboxFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return {
    p: OverlayGeometry.pickerPanelPad,
    gap: OverlayGeometry.pickerPanelGap,
    radius: OverlayGeometry.pickerPanelRadius,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    overflow: "scroll",
    ...(overrides || {}),
  };
}

/** Picker option row: minH36 py8 px12 radius14 gap12, neutral hover/focus. */
export function arcOptionFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "spaceBetween",
    w: "fill",
    minW: 0,
    minH: OverlayGeometry.pickerOptionMinH,
    py: OverlayGeometry.pickerOptionPadY,
    px: OverlayGeometry.pickerOptionPadX,
    gap: OverlayGeometry.pickerOptionGap,
    radius: OverlayGeometry.pickerOptionRadius,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    cursor: "default",
    hover: { bg: t.surfaceMuted },
    focused: { bg: t.surfaceMuted },
    checked: { bg: t.surfaceMuted },
    disabled: { opacity: 0.45, cursor: "default" },
    animate: { duration: 80, easing: MotionTokens.ease.standard, colors: true },
    ...(overrides || {}),
  };
}

/** Select trigger face: minH44 minW140 p0/12 gap10 radius18. */
export function arcSelectTriggerFace(
  t: Tokens,
  open: boolean,
  reduce: boolean,
  overrides?: StyleSpec
): StyleSpec {
  return arcTriggerColors(t, open, reduce, {
    minH: 44,
    minW: 140,
    px: 12,
    py: 0,
    gap: 10,
    ...(overrides || {}),
  });
}

/** Multi-select trigger face: minH44 minW160 p5/11/5/12 gap8. */
export function arcMultiTriggerFace(
  t: Tokens,
  open: boolean,
  reduce: boolean,
  overrides?: StyleSpec
): StyleSpec {
  return arcTriggerColors(t, open, reduce, {
    minH: 44,
    minW: 160,
    pt: 5,
    pb: 5,
    pl: 12,
    pr: 11,
    gap: 8,
    ...(overrides || {}),
  });
}

function arcTriggerColors(t: Tokens, open: boolean, reduce: boolean, geometry: StyleSpec): StyleSpec {
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    justify: "spaceBetween",
    alignSelf: "start",
    shrink: 0,
    w: "fit",
    radius: 18,
    borderWidth: 1,
    borderColor: open ? t.borderStrong : t.border,
    bg: open ? t.surfaceMuted : t.surface,
    fg: t.foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
    cursor: "pointer",
    hover: { bg: t.surfaceMuted, borderColor: t.borderStrong },
    pressed: { bg: t.surfaceMuted, borderColor: t.borderStrong },
    focused: { borderColor: t.borderStrong },
    invalid: { borderColor: t.danger },
    disabled: { opacity: 0.5, cursor: "default" },
    animate: reduce
      ? { duration: -1, colors: true, shadow: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true, shadow: true },
  };
  return { ...base, ...geometry };
}

/** Combo / tag shell: minH44 radius18 Border rest, hover/focus Foreground. */
export function arcShellFace(t: Tokens, open: boolean, overrides?: StyleSpec): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    minH: 44,
    minW: 80,
    radius: 18,
    borderWidth: 1,
    borderColor: open ? t.borderStrong : t.border,
    bg: open ? t.surfaceMuted : t.surface,
    fg: t.foreground,
    placeholderColor: t.textMuted,
    cursor: "text",
    noShrink: true,
    overflow: "clip",
    hover: { borderColor: t.foreground },
    focused: { borderColor: t.foreground },
    focusWithin: { borderColor: t.foreground },
    invalid: { borderColor: t.danger },
    disabled: { opacity: 0.5, bg: t.surfaceMuted, cursor: "default" },
    animate: { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true },
    ...(overrides || {}),
  };
}

/** Small pill icon button (shell clear/chevron/remove): transparent hover SurfaceMuted. */
export function arcShellIconFace(t: Tokens, reduce: boolean, size: number, overrides?: StyleSpec): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: size,
    h: size,
    minW: size,
    minH: size,
    p: 0,
    radius: 9999,
    borderWidth: 0,
    bg: "#00000000",
    fg: t.textMuted,
    cursor: "pointer",
    hover: { bg: t.surfaceMuted, fg: t.foreground },
    pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.94 },
    animate: reduce
      ? { duration: -1, colors: true, pose: true }
      : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
    ...(overrides || {}),
  };
}

/** Multi-select / filter chip: h26 pill border1 px5/9 gap4. */
export function arcChipFace(t: Tokens, open: boolean, overrides?: StyleSpec): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    shrink: 0,
    h: 26,
    minH: 26,
    pt: 0,
    pb: 0,
    pl: 9,
    pr: 5,
    gap: 4,
    radius: 9999,
    borderWidth: 1,
    borderColor: t.border,
    bg: open ? t.surface : t.surfaceMuted,
    fg: t.foreground,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.bodyWeight,
    animate: { spring: { ...MotionTokens.spring.snappy }, pose: true, opacity: true, position: true, colors: true },
    ...(overrides || {}),
  };
}

/** Menu panel face: r18 p5 SurfaceRaised floating, minW160. */
export function arcMenuPanelFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return arcOverlaySurface(t, {
    p: OverlayGeometry.menuPanelPad,
    gap: 0,
    minW: 160,
    radius: OverlayGeometry.menuPanelRadius,
    overflow: "clip",
    ...(overrides || {}),
  });
}

/** Menu row face: minH34 px11 gap10 radius13. */
export function arcMenuRowFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const row = arcOptionFace(t, {
    minH: OverlayGeometry.menuRowMinH,
    py: 0,
    px: OverlayGeometry.menuRowPadX,
    gap: 10,
    radius: OverlayGeometry.menuRowRadius,
    ...(overrides || {}),
  });
  // Reference menu rows highlight only the focused/active row (picker
  // Hover/Focused colors), never a checked row by itself, and hide the
  // native focus ring so the highlight wash is the only focus cue. MyGo
  // resolves Checked after Focused, so the Checked slot must be absent
  // rather than transparent for checked+keyboard-focused rows to light up.
  delete row.checked;
  row.focusRing = false;
  return row;
}

/** Menu separator: 1px BorderSubtle, vertical margin 4. */
export function arcMenuSeparatorStyle(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return {
    w: "fill",
    h: 1,
    minH: 1,
    shrink: 0,
    my: 4,
    bg: t.borderSubtle,
    ...(overrides || {}),
  };
}

/** Popover face: r18 p16 gap8 SurfaceRaised floating. */
export function arcPopoverFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return arcOverlaySurface(t, {
    p: OverlayGeometry.popoverPad,
    gap: OverlayGeometry.popoverGap,
    radius: OverlayGeometry.popoverRadius,
    overflow: "scroll",
    ...(overrides || {}),
  });
}

/** Tooltip face: inverse Foreground/Background, p6/12 r11, maxW320, border mix .14. */
export function arcTooltipFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    p: OverlayGeometry.tooltipPadY,
    px: OverlayGeometry.tooltipPadX,
    gap: 6,
    radius: OverlayGeometry.tooltipRadius,
    borderWidth: 1,
    borderColor: mixOklab(t.foreground, t.background, 0.14),
    bg: t.foreground,
    fg: t.background,
    maxW: OverlayGeometry.tooltipMaxW,
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.bodyWeight,
    shadow: t.shadows.raised,
    ...(overrides || {}),
  };
}

/** Popconfirm panel: w280 p14 gap12 r18 SurfaceRaised floating. */
export function arcPopconfirmFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return arcOverlaySurface(t, {
    w: OverlayGeometry.popconfirmWidth,
    p: OverlayGeometry.popconfirmPad,
    gap: OverlayGeometry.popconfirmGap,
    radius: 18,
    overflow: "scroll",
    ...(overrides || {}),
  });
}

/**
 * Reference mygoui v0.6.0 runs on MyGo beta.14, where closing a popup layer
 * retires direct panel children immediately while the panel surface alone
 * fades out. Beta.17 keeps ordinary children attached during the panel exit,
 * so popup bodies opt into an immediate exit (content disappears on the first
 * close frame while the panel keeps its laid-out size and fades).
 */
export function arcPopupBodyExit(): StyleSpec {
  return {
    exit: { opacity: 0 },
    animate: { duration: 1, exitDuration: 1, opacity: true },
  };
}

/** Modal panel base (SurfaceRaised, border, floating, overflow clip for structured). */
export function arcModalFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  return arcOverlaySurface(t, {
    maxW: "fill",
    maxH: "fill",
    overflow: "clip",
    ...(overrides || {}),
  });
}

/** Destructive confirm button face per reference overlay.go. */
export function arcDestructiveFace(t: Tokens, overrides?: StyleSpec): StyleSpec {
  const fill = t.danger;
  const ink = t.dark ? t.background : NeutralScale[0];
  const edge = t.dark ? NeutralScale[0] : NeutralScale[11];
  const hover = mixOklab(fill, edge, 0.08);
  const press = mixOklab(fill, edge, 0.16);
  return {
    bg: fill,
    fg: ink,
    borderColor: fill,
    hover: { bg: hover, borderColor: hover, shadow: t.shadows.resting },
    pressed: { bg: press, borderColor: press },
    disabled: { opacity: 0.52 },
    ...(overrides || {}),
  };
}

/** Primary/secondary/ghost button faces matching reference controls.go. */
export function arcButtonFace(
  t: Tokens,
  variant: "primary" | "secondary" | "ghost" | "danger"
): StyleSpec {
  switch (variant) {
    case "secondary":
      return {
        bg: t.surface,
        fg: t.foreground,
        borderColor: t.border,
        hover: { bg: t.surfaceMuted, borderColor: t.borderStrong, shadow: t.shadows.resting },
        pressed: { bg: t.surfaceMuted, borderColor: t.borderStrong },
        disabled: { opacity: 1, bg: t.surfaceMuted, fg: t.textMuted, borderColor: t.border },
      };
    case "ghost":
      return {
        bg: "#00000000",
        fg: t.textSecondary,
        borderColor: "#00000000",
        hover: { bg: t.surfaceMuted, fg: t.foreground },
        pressed: { bg: t.surfaceMuted, fg: t.foreground },
        disabled: { opacity: 1, fg: t.textMuted },
      };
    case "danger":
      return {
        bg: t.surface,
        fg: t.danger,
        borderColor: t.border,
        hover: { bg: t.surfaceMuted, borderColor: t.danger, fg: t.danger },
        pressed: { bg: t.surfaceMuted, borderColor: t.danger, fg: t.danger },
        disabled: { opacity: 1, bg: t.surfaceMuted, fg: mixOklab(t.danger, t.textMuted, 0.28), borderColor: t.border },
      };
    default:
      return {
        bg: t.foreground,
        fg: t.background,
        borderColor: t.foreground,
        hover: { bg: mixOklab(t.foreground, t.background, 0.09), shadow: t.shadows.resting },
        pressed: { bg: mixOklab(t.foreground, t.background, 0.16) },
        disabled: { opacity: 0.52 },
      };
  }
}
