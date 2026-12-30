import { signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessShortcutRecorder,
  type HeadlessShortcutRecorderProps,
} from "../headless/inputs/index";
import { isSignalLike, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcIconButton, uiarcInputFace, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcShortcutRecorderProps extends HeadlessShortcutRecorderProps {}

/** UIArc shortcut recorder: capsule trigger, key hint and optional clear. */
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
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fit",
      maxW: 360,
    }),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec =>
      uiarcInputFace(t(), reduce(), {
        direction: "horizontal",
        align: "center",
        justify: "center",
        w: "fit",
        h: 36,
        minH: 36,
        px: 12,
        gap: 6,
        fontSize: TypeScale.sm,
        fontWeight: 500,
        cursor: "pointer",
        borderColor: recording() ? t().accent : t().border,
        bg: recording() ? t().accentSubtle : t().surface,
      }),
    props.triggerStyle
  );
  const valueStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.xs,
      fontWeight: 500,
      fontFamily: "monospace",
      px: 8,
      py: 4,
      radius: 6,
      bg: t().surfaceMuted,
      borderWidth: 1,
      borderColor: t().border,
      noWrap: true,
      animate: uiarcMotion(reduce()),
    }),
    props.valueStyle
  );
  const actionStyle = mergeStyle(
    () => uiarcIconButton(t(), reduce(), { w: 26, h: 26, minW: 26, minH: 26 }),
    props.actionStyle
  );
  return (
    <HeadlessShortcutRecorder
      {...props}
      recording={recording}
      onRecordingChange={handleRecording}
      style={style}
      triggerStyle={triggerStyle}
      valueStyle={valueStyle}
      actionStyle={actionStyle}
    />
  );
}
