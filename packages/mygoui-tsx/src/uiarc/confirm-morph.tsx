import { ButtonBase, Row, Show, Text, createRef, measureText, onCleanup, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessConfirmMorph,
  type HeadlessConfirmMorphProps,
} from "../headless/controls/index";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { mergeStyle, normalizeSize } from "../shared/style";
import { TypeScale, alpha } from "../theme";
import { Spinner } from "../components/spinner";
import { buttonFace, destructiveButtonFace, uiarcReduce } from "./controls-helpers";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcTheme, uiarcSpring } from "./styles";

export type UIArcConfirmPhase =
  | "idle"
  | "confirming"
  | "pending"
  | "done"
  | "error";

export interface UIArcConfirmMorphProps extends HeadlessConfirmMorphProps {
  prompt?: Reactive<string>;
  /** Optional leading icon name rendered in the idle action. */
  icon?: UIArcIconName;
  destructive?: boolean;
  size?: "small" | "medium" | "large";
  pendingLabel?: Reactive<string>;
  doneLabel?: Reactive<string>;
  errorLabel?: Reactive<string>;
  confirmTimeout?: number;
  resultTimeout?: number;
  onError?: (error: Error) => void;
}

/** UIArc confirm morph: in-place morphing pill with confirm/cancel actions. */
export function UIArcConfirmMorph(props: UIArcConfirmMorphProps = {}): unknown {
  if (props.render) {
    return <HeadlessConfirmMorph {...props} />;
  }
  const { t, reduce } = uiarcTheme();
  const size = normalizeSize(props.size);
  const pillH = size === "large" ? 50 : size === "medium" ? 40 : 36;
  const innerBtnH = Math.max(pillH - 8, 26);
  const destructive = Boolean(props.destructive);
  const phase = signal<UIArcConfirmPhase>(
    readReactive(props.armed, false) || props.defaultArmed ? "confirming" : "idle"
  );
  const hovered = signal(false);
  const pillRef = createRef();
  const triggerRef = createRef();
  const confirmRef = createRef();
  const doneRef = createRef();
  const retryRef = createRef();
  const bindPill = (handle: any) => {
    pillRef.current = handle;
    if (handle && typeof handle.bounds === "function") handle.bounds();
  };
  const fitScale: Record<UIArcConfirmPhase, number> = {
    idle: 1,
    confirming: 1,
    pending: 1,
    done: 1,
    error: 1,
  };
  let generation = 0;
  let timer: TimerHandle = null;
  let focusToken = 0;
  let disposed = false;
  onCleanup(() => {
    disposed = true;
    cancelTimer(timer);
  });
  const label = () => strOf(props.label || "Delete");
  const confirmLabel = () => strOf(props.confirmLabel || (destructive ? "Delete" : "Confirm"));
  const cancelLabel = () => strOf(props.cancelLabel || "Cancel");
  const prompt = () => strOf(props.prompt);
  const pendingLabel = () => strOf(props.pendingLabel || "Working...");
  const doneLabel = () => strOf(props.doneLabel || "Done");
  const errorLabel = () => strOf(props.errorLabel || "Failed");
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const textW = (value: string, fontSize: number, weight: number): number =>
    measureText(value, { style: { fontSize, fontWeight: weight, noWrap: true } }).width;
  // Natural content widths mirror the reference MeasureWithin() boxes so the
  // morph can scale newly mounted content into the previous pill width.
  const idleWidth = (): number =>
    28 +
    (props.icon !== undefined ? 15 + 8 : 0) +
    textW(label(), TypeScale.sm, TypeScale.labelWeight);
  const confirmingWidth = (): number => {
    const hasPrompt = prompt() !== "";
    const promptW = hasPrompt
      ? textW(prompt(), TypeScale.sm, TypeScale.labelWeight) + 16
      : 0;
    const cancelW = textW(cancelLabel(), TypeScale.sm, TypeScale.labelWeight) + 22;
    const confirmW = textW(confirmLabel(), TypeScale.sm, TypeScale.labelWeight) + 24 + 2;
    const gaps = (hasPrompt ? 3 : 2) - 1;
    return 8 + gaps * 4 + promptW + cancelW + confirmW;
  };
  const pendingWidth = (): number =>
    26 + 14 + 8 + textW(pendingLabel(), TypeScale.sm, TypeScale.labelWeight);
  const doneWidth = (): number =>
    26 + 15 + 7 + textW(doneLabel(), TypeScale.sm, TypeScale.labelWeight);
  const errorWidth = (): number => {
    const retryW = 20 + 2 + textW("Retry", TypeScale.xs, TypeScale.labelWeight);
    return (
      16 +
      15 +
      6 +
      textW(errorLabel(), TypeScale.sm, TypeScale.labelWeight) +
      6 +
      retryW
    );
  };
  const widthFor = (p: UIArcConfirmPhase): number => {
    switch (p) {
      case "confirming":
        return confirmingWidth();
      case "pending":
        return pendingWidth();
      case "done":
        return doneWidth();
      case "error":
        return errorWidth();
      default:
        return idleWidth();
    }
  };
  const currentAvailable = (): number => {
    const node = pillRef.current;
    const b = node && typeof node.bounds === "function" ? node.bounds() : null;
    if (b && b.width > 2) return b.width - 2;
    return widthFor(phase.peek());
  };
  const goPhase = (next: UIArcConfirmPhase) => {
    const available = currentAvailable();
    const width = widthFor(next);
    fitScale[next] = available > 0 && width > available ? available / width : 1;
    phase.set(next);
  };
  const fitEnterStyle = (scale: number): StyleSpec => {
    if (!(scale < 1)) return {};
    return {
      noShrink: true,
      origin: [0, 0.5],
      enter: { scale },
      animate: { spring: uiarcSpring("morph"), pose: true },
    };
  };
  const syncArmed = (next: boolean) => {
    if (props.armed !== undefined && isSignalLike(props.armed)) {
      (props.armed as any).set(next);
    }
    if (props.onArmedChange) props.onArmedChange(next);
  };
  const focusSoon = (ref: any, expected: UIArcConfirmPhase) => {
    const token = ++focusToken;
    // Queue after the reactive mount microtask so the new branch ref exists;
    // NodeHandle.focus posts the native focus to the next UI frame.
    Promise.resolve().then(() => {
      if (token !== focusToken || disposed || phase.peek() !== expected) return;
      const h = ref && ref.current;
      if (h && typeof h.focus === "function") h.focus({ noRing: false });
    });
  };
  const timeoutFor = (expected: UIArcConfirmPhase): number => {
    if (expected === "confirming") {
      const v = props.confirmTimeout === undefined ? 5000 : props.confirmTimeout;
      return v > 0 ? v : 0;
    }
    if (expected === "done" || expected === "error") {
      const v = props.resultTimeout === undefined ? 2500 : props.resultTimeout;
      return v > 0 ? v : 0;
    }
    return 0;
  };
  const armTimeout = (runID: number, expected: UIArcConfirmPhase) => {
    cancelTimer(timer);
    timer = null;
    if (hovered.peek()) return;
    const ms = timeoutFor(expected);
    if (ms <= 0) return;
    timer = scheduleTimer(() => {
      timer = null;
      if (disposed || generation !== runID || phase.peek() !== expected) return;
      if (expected === "confirming") {
        goPhase("idle");
        syncArmed(false);
        if (props.onCancel) props.onCancel();
      } else if (expected === "done" || expected === "error") {
        goPhase("idle");
      }
    }, ms);
  };
  const returnToIdle = (refocus: boolean) => {
    cancelTimer(timer);
    const p = phase.peek();
    if (p !== "confirming" && p !== "done" && p !== "error") return;
    goPhase("idle");
    syncArmed(false);
    if (p === "confirming" && props.onCancel) props.onCancel();
    if (refocus) {
      focusSoon(triggerRef, "idle");
    }
  };
  const arm = () => {
    if (disabled()) return;
    cancelTimer(timer);
    generation++;
    const runID = generation;
    goPhase("confirming");
    syncArmed(true);
    if (props.onArm) props.onArm();
    armTimeout(runID, "confirming");
    focusSoon(confirmRef, "confirming");
  };
  const runConfirm = () => {
    if (disabled() || phase.peek() === "pending") return;
    cancelTimer(timer);
    generation++;
    const runID = generation;
    goPhase("pending");
    try {
      const result: any = props.onConfirm ? (props.onConfirm as any)() : undefined;
      if (result && typeof result.then === "function") {
        result.then(
          () => {
            if (disposed || generation !== runID) return;
            goPhase("done");
            armTimeout(runID, "done");
            focusSoon(doneRef, "done");
          },
          (err: unknown) => {
            if (disposed || generation !== runID) return;
            goPhase("error");
            if (props.onError) props.onError(err as Error);
            armTimeout(runID, "error");
            focusSoon(retryRef, "error");
          }
        );
      } else {
        goPhase("done");
        armTimeout(runID, "done");
        focusSoon(doneRef, "done");
      }
    } catch (err) {
      goPhase("error");
      if (props.onError) props.onError(err as Error);
      armTimeout(runID, "error");
      focusSoon(retryRef, "error");
    }
  };
  const onKeyDown = (e: any): boolean | void => {
    if (String(e.key || "").toLowerCase() === "escape") {
      const p = phase.peek();
      if (p === "confirming" || p === "done" || p === "error") {
        returnToIdle(true);
        return true;
      }
    }
  };
  const pillStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        shrink: 0,
        w: "fit",
        h: pillH,
        minH: pillH,
        radius: 9999,
        borderWidth: 1,
        overflow: "clip",
        borderColor: phase.get() === "confirming" ? tk.borderStrong : tk.border,
        bg: tk.surfaceRaised,
        fg: tk.foreground,
        shadow: tk.shadows.resting,
        animate: {
          spring: uiarcSpring("morph"),
          width: true,
          colors: true,
          opacity: true,
        },
      };
    },
    props.style
  );
  const idleStyle = (): StyleSpec => ({
    ...fitEnterStyle(fitScale.idle),
    direction: "horizontal",
    align: "center",
    justify: "center",
    h: "fill",
    minH: pillH - 2,
    px: 14,
    py: 0,
    gap: 8,
    radius: 9999,
    borderWidth: 0,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    bg: "#00000000",
    fg: t().foreground,
    hover: { bg: t().surfaceMuted },
    pressed: { bg: alpha(t().foreground, 0.09) },
    borderColor: "#00000000",
    shadow: [],
    animate: {
      spring: uiarcSpring("snappy"),
      colors: true,
      pose: true,
      shadow: true,
    },
  });
  const smallButton = (base: StyleSpec, pressScale = 0.97): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    h: innerBtnH,
    minH: innerBtnH,
    px: 11,
    py: 0,
    radius: 9999,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    borderWidth: 0,
    animate: {
      spring: uiarcSpring("snappy"),
      colors: true,
      pose: true,
      shadow: true,
    },
    ...base,
    pressed: {
      ...((base.pressed as any) || {}),
      scale: uiarcReduce(reduce) ? 1 : pressScale,
    },
  });
  return (
    <Row
      ref={bindPill}
      role="group"
      label={label}
      style={pillStyle}
      hidden={props.hidden}
      disabled={props.disabled}
      key={props.key}
      onPointerEnter={() => {
        hovered.set(true);
        cancelTimer(timer);
        timer = null;
      }}
      onPointerLeave={() => {
        hovered.set(false);
        armTimeout(generation, phase.peek());
      }}
      onKeyDown={onKeyDown}
    >
      <Show when={() => phase.get() === "idle"}>
        <ButtonBase
          ref={triggerRef}
          label={label}
          style={idleStyle}
          onClick={arm}
        >
          {props.icon !== undefined ? (
            <UIArcIcon name={props.icon} size={15} tone="secondary" accessHidden />
          ) : null}
          <Text style={{ noWrap: true, shrink: 0 }}>{label}</Text>
        </ButtonBase>
      </Show>
      <Show when={() => phase.get() === "confirming"}>
        <Row
          style={() => ({
            ...fitEnterStyle(fitScale.confirming),
            direction: "horizontal",
            align: "center",
            gap: 4,
            py: 0,
            px: 4,
            minW: 0,
          })}
        >
          <Show when={() => prompt() !== ""}>
            <Text
              style={() => ({
                fg: t().foreground,
                fontSize: TypeScale.sm,
                fontWeight: TypeScale.labelWeight,
                noWrap: true,
                py: 0,
                pr: 6,
                pl: 10,
              })}
            >
              {prompt}
            </Text>
          </Show>
          <ButtonBase
            label={cancelLabel}
            style={() => smallButton({
              bg: "#00000000",
              fg: t().textSecondary,
              hover: { bg: t().surfaceMuted, fg: t().foreground },
            })}
            onClick={() => returnToIdle(true)}
          >
            <Text style={{ noWrap: true, shrink: 0 }}>{cancelLabel}</Text>
          </ButtonBase>
          <ButtonBase
            ref={confirmRef}
            label={confirmLabel}
            style={() => smallButton({
              ...(destructive ? destructiveButtonFace(t()) : buttonFace("primary", t())),
              borderWidth: 1,
              px: 12,
            })}
            onClick={runConfirm}
          >
            <Text style={{ noWrap: true, shrink: 0 }}>{confirmLabel}</Text>
          </ButtonBase>
        </Row>
      </Show>
      <Show when={() => phase.get() === "pending"}>
        <Row
          style={() => ({
            ...fitEnterStyle(fitScale.pending),
            direction: "horizontal",
            align: "center",
            gap: 8,
            pt: 0,
            pr: 14,
            pb: 0,
            pl: 12,
          })}
        >
          <Spinner size="small" label="" style={() => ({ fg: t().textSecondary })} />
          <Text
            style={() => ({
              fg: t().textSecondary,
              fontSize: TypeScale.sm,
              fontWeight: TypeScale.labelWeight,
              noWrap: true,
            })}
          >
            {pendingLabel}
          </Text>
        </Row>
      </Show>
      <Show when={() => phase.get() === "done"}>
        <Row
          ref={doneRef}
          focusable
          style={() => ({
            ...fitEnterStyle(fitScale.done),
            direction: "horizontal",
            align: "center",
            gap: 7,
            pt: 0,
            pr: 14,
            pb: 0,
            pl: 12,
          })}
        >
          <UIArcIcon name="Check" size={15} tone="success" accessHidden />
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: TypeScale.sm,
              fontWeight: TypeScale.labelWeight,
              noWrap: true,
            })}
          >
            {doneLabel}
          </Text>
        </Row>
      </Show>
      <Show when={() => phase.get() === "error"}>
        <Row
          style={() => ({
            ...fitEnterStyle(fitScale.error),
            direction: "horizontal",
            align: "center",
            gap: 6,
            pt: 0,
            pr: 4,
            pb: 0,
            pl: 12,
          })}
        >
          <UIArcIcon name="CircleAlert" size={15} tone="danger" accessHidden />
          <Text
            style={() => ({
              fg: t().danger,
              fontSize: TypeScale.sm,
              fontWeight: TypeScale.labelWeight,
              noWrap: true,
            })}
          >
            {errorLabel}
          </Text>
          <ButtonBase
            ref={retryRef}
            label="Retry"
            style={() => smallButton({
              ...buttonFace("secondary", t()),
              h: innerBtnH,
              minH: innerBtnH,
              px: 10,
              radius: 9999,
              borderWidth: 1,
              fontSize: TypeScale.xs,
              bg: t().surface,
              fg: t().foreground,
              borderColor: t().border,
            }, 1)}
            onClick={runConfirm}
          >
            <Text style={{ noWrap: true, shrink: 0 }}>Retry</Text>
          </ButtonBase>
        </Row>
      </Show>
    </Row>
  );
}
