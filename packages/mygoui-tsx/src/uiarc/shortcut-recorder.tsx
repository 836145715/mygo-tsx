import { signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessShortcutRecorder,
  type HeadlessShortcutRecorderProps,
} from "../headless/inputs/index";
import { isSignalLike, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale } from "../theme";
import { uiarcInputMotion, uiarcReduce } from "./controls-helpers";
import { shellIconButtonFace } from "./inputs-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcShortcutRecorderProps extends HeadlessShortcutRecorderProps {}

/** UIArc shortcut recorder: 210x44 r18 shell with keycaps and 24px pill clear. */
export function UIArcShortcutRecorder(
  props: UIArcShortcutRecorderProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const local = signal(false);
  const recording = (): boolean =>
    props.recording !== undefined ? Boolean(readReactive(props.recording)) : local.get();
  const handleRecording = (next: boolean) => {
    if (props.recording === undefined) local.set(next);
    else if (isSignalLike(props.recording)) props.recording.set(next);
    if (props.onRecordingChange) props.onRecordingChange(next);
  };
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = uiarcReduce(reduce);
      const on = recording();
      const dis = Boolean(readReactive(props.disabled, false));
      return {
        direction: "horizontal",
        align: "center",
        position: "relative",
        w: "fit",
        minW: 210,
        minH: 44,
        pt: 0,
        pr: 34,
        pb: 0,
        pl: 12,
        gap: 8,
        radius: Radii.control,
        borderWidth: 1,
        overflow: "clip",
        borderColor: on ? tk.foreground : tk.borderStrong,
        bg: on ? tk.surfaceMuted : tk.surface,
        fg: tk.foreground,
        hover: { borderColor: tk.foreground },
        focusWithin: { borderColor: tk.foreground },
        ...(dis ? { opacity: 0.5, bg: tk.surfaceMuted } : {}),
        animate: uiarcInputMotion(red),
      };
    },
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      grow: 1,
      minW: 0,
      h: "fill",
      px: 0,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      cursor: "pointer",
      overflow: "clip",
    }),
    props.triggerStyle
  );
  const valueStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 22,
      minW: 22,
      minH: 22,
      px: 6,
      py: 0,
      gap: 3,
      radius: Radii.badge,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surfaceMuted,
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      fontFeatures: "tnum",
      shrink: 0,
      noWrap: true,
    }),
    props.valueStyle
  );
  const placeholderStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      singleLine: true,
    }),
    props.placeholderStyle
  );
  const promptStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      singleLine: true,
    }),
    props.promptStyle
  );
  const dotStyle = mergeStyle(
    (): StyleSpec => ({
      w: 7,
      h: 7,
      minW: 7,
      minH: 7,
      radius: 9999,
      shrink: 0,
      bg: t().foreground,
    }),
    props.dotStyle
  );
  const actionStyle = mergeStyle(
    (): StyleSpec =>
      shellIconButtonFace(t(), uiarcReduce(reduce), {
        w: 24,
        h: 24,
        minW: 24,
        minH: 24,
        radius: 9999,
        position: "absolute",
        top: 0,
        bottom: 0,
        right: 6,
        zIndex: 2,
      }),
    props.actionStyle
  );
  return (
    <HeadlessShortcutRecorder
      {...props}
      clearable={props.clearable === undefined ? true : props.clearable}
      recording={recording}
      onRecordingChange={handleRecording}
      style={style}
      triggerStyle={triggerStyle}
      valueStyle={valueStyle}
      placeholderStyle={placeholderStyle}
      promptStyle={promptStyle}
      dotStyle={dotStyle}
      actionStyle={actionStyle}
    />
  );
}
