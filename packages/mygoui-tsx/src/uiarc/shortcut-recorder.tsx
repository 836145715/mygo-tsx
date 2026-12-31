import { For, Row, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessShortcutRecorder,
  type HeadlessShortcutRecorderProps,
} from "../headless/inputs/index";
import { isSignalLike, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale } from "../theme";
import { uiarcInputMotion, uiarcReduce } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import { shellIconButtonFace } from "./inputs-helpers";
import { UIArcKbd } from "./kbd";
import { shortcutTokens } from "./sliding-indicator";
import { uiarcTheme } from "./styles";

export interface UIArcShortcutRecorderProps extends HeadlessShortcutRecorderProps {}

/** UIArc shortcut recorder: 210x44 r18 shell with per-token Kbd caps and 24px pill clear. */
export function UIArcShortcutRecorder(
  props: UIArcShortcutRecorderProps = {}
): unknown {
  const { t, reduce } = uiarcTheme();
  const local = signal(false);
  const localRefused = signal("");
  const recording = (): boolean =>
    props.recording !== undefined ? Boolean(readReactive(props.recording)) : local.get();
  const handleRecording = (next: boolean) => {
    if (props.recording === undefined) local.set(next);
    else if (isSignalLike(props.recording)) props.recording.set(next);
    if (!next) localRefused.set("");
    if (props.onRecordingChange) props.onRecordingChange(next);
  };
  const validate = (shortcut: string): string | void => {
    if (!props.validate) return;
    const problem = props.validate(shortcut);
    if (problem !== undefined && problem !== null && String(problem) !== "") {
      localRefused.set(String(problem));
      return problem;
    }
    localRefused.set("");
    return undefined;
  };
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = uiarcReduce(reduce);
      const on = recording();
      const dis = Boolean(readReactive(props.disabled, false));
      const refused = localRefused.get() !== "";
      const border = refused ? tk.danger : on ? tk.foreground : tk.borderStrong;
      const bg = refused ? tk.surface : on ? tk.surfaceMuted : tk.surface;
      return {
        direction: "horizontal",
        align: "center",
        position: "relative",
        w: "fit",
        shrink: 0,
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
        cursor: "text",
        borderColor: border,
        bg,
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
      w: "fill",
      h: "fit",
      minW: 0,
      px: 26,
      py: 6,
      borderWidth: 1,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      opacity: 0,
      direction: "horizontal",
      align: "center",
      gap: 0,
      bg: "#00000000",
      cursor: "default",
      overflow: "clip",
    }),
    props.triggerStyle
  );
  const valueStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fit",
      gap: 4,
      shrink: 0,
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
      fg: localRefused.get() !== "" ? t().danger : t().textSecondary,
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
      bg: localRefused.get() !== "" ? t().danger : t().foreground,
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
      }),
    props.actionStyle
  );
  const renderValue = (read: () => string) => (
    <Row style={valueStyle}>
      <For each={() => shortcutTokens(read())} key={(tok: string, index: number) => tok + ":" + index}>
        {(tok: string) => <UIArcKbd text={tok} />}
      </For>
    </Row>
  );
  return (
    <HeadlessShortcutRecorder
      {...props}
      clearable={props.clearable === undefined ? true : props.clearable}
      recording={recording}
      onRecordingChange={handleRecording}
      validate={props.validate ? validate : undefined}
      overlayTrigger
      style={style}
      triggerStyle={triggerStyle}
      valueStyle={valueStyle}
      placeholderStyle={placeholderStyle}
      promptStyle={promptStyle}
      promptRefusedStyle={() => ({ fg: t().danger })}
      dotStyle={dotStyle}
      dotRefusedStyle={() => ({ bg: t().danger })}
      renderValue={props.renderValue || renderValue}
      clearContent={props.clearContent ?? <UIArcIcon name="X" size={13} accessHidden />}
      actionStyle={actionStyle}
    />
  );
}
