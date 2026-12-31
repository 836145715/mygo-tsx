import { Show, onCleanup, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { mergeStyle } from "../shared/style";
import { mixOklab } from "../theme";
import { UIArcButton, type UIArcButtonProps } from "./button";
import { UIArcIcon, UIARC_ICONS, type UIArcIconName } from "./icons";
import { uiarcTheme } from "./styles";

export type ActionPhase = "idle" | "loading" | "success" | "error";

export interface UIArcActionButtonProps extends UIArcButtonProps {
  /** Legacy leading icon name. */
  icon?: UIArcIconName;
  /** Render only the icon with the label kept for accessibility. */
  iconOnly?: boolean;
  /** Async action with explicit loading/success/error phases. */
  action?: () => Promise<void> | void;
  loadingLabel?: Reactive<string>;
  successLabel?: Reactive<string>;
  errorLabel?: Reactive<string>;
  /** Restore idle after success/error; <=0 disables auto reset (default 2200ms). */
  resetAfter?: number;
  /** Stable min width while labels change; 0 defaults to 120, <0 disables. */
  minWidth?: number;
  phase?: Reactive<ActionPhase>;
  onError?: (error: unknown) => void;
}

function textOf(v: any, fallback: string): string {
  if (v === undefined) return fallback;
  if (typeof v === "function") return String(v() ?? "");
  if (v && typeof v.get === "function") return String(v.get() ?? "");
  return v === null ? "" : String(v);
}

/** UIArc ActionButton: inline icon action or async action state machine. */
export function UIArcActionButton(props: UIArcActionButtonProps = {}): unknown {
  const { t } = uiarcTheme();
  const {
    icon,
    iconOnly,
    action,
    loadingLabel,
    successLabel,
    errorLabel,
    resetAfter,
    minWidth,
    phase,
    onError,
    ...rest
  } = props;
  if (action === undefined && phase === undefined) {
    const leadingIcon =
      icon !== undefined ? <UIArcIcon name={icon} size={16} tone="inherit" /> : rest.leading;
    if (iconOnly) {
      return (
        <UIArcButton
          {...rest}
          text={undefined}
          children={null}
          leading={leadingIcon}
          label={props.label}
        />
      );
    }
    return <UIArcButton {...rest} leading={leadingIcon} />;
  }

  const internal = signal<ActionPhase>("idle");
  const current = (): ActionPhase => {
    if (phase !== undefined) {
      if (typeof phase === "function") return (phase as () => ActionPhase)();
      if (phase && typeof (phase as any).get === "function") return (phase as any).get();
      return phase as ActionPhase;
    }
    return internal.get();
  };
  const setPhase = (next: ActionPhase) => {
    if (phase !== undefined) {
      if (typeof phase === "object" && phase && typeof (phase as any).set === "function") {
        (phase as any).set(next);
      }
    } else {
      internal.set(next);
    }
  };
  const baseLabel = (): string => {
    const raw: any = props.text !== undefined ? props.text : props.label;
    if (typeof raw === "function") return String(raw() ?? "");
    if (raw && typeof raw.get === "function") return String(raw.get() ?? "");
    return raw === undefined || raw === null ? "" : String(raw);
  };
  const displayText = (): string => {
    switch (current()) {
      case "loading":
        return textOf(loadingLabel, baseLabel());
      case "success":
        return textOf(successLabel, "Done");
      case "error":
        return textOf(errorLabel, "Failed");
      default:
        return baseLabel();
    }
  };
  const resolvedMinWidth = minWidth === undefined ? 120 : minWidth;
  const resetMs = resetAfter === undefined ? 2200 : resetAfter;
  let timer: TimerHandle = null;
  let runID = 0;
  let disposed = false;
  onCleanup(() => {
    disposed = true;
    cancelTimer(timer);
    timer = null;
  });
  const armReset = (id: number) => {
    cancelTimer(timer);
    if (resetMs <= 0) return;
    timer = scheduleTimer(() => {
      timer = null;
      if (!disposed && id === runID) setPhase("idle");
    }, resetMs);
  };
  const semanticColor = (positive: boolean): string => {
    const tk = t();
    if (props.variant === "primary") {
      return positive ? tk.tones.green : tk.tones.rose;
    }
    return positive ? tk.success : tk.danger;
  };
  const loading = (): boolean => current() === "loading";
  const disabled = (): boolean => {
    const d: any = props.disabled;
    if (typeof d === "function") return Boolean(d());
    if (d && typeof d.get === "function") return Boolean(d.get());
    return Boolean(d);
  };
  const style = mergeStyle(
    (): StyleSpec => {
      const p = current();
      const tk = t();
      const face: StyleSpec = {};
      if (p === "success" && props.variant !== "primary") {
        face.borderColor = mixOklab(tk.border, tk.success, 0.55);
      } else if (p === "error" && props.variant !== "primary") {
        face.borderColor = mixOklab(tk.border, tk.danger, 0.65);
      }
      return {
        minW: resolvedMinWidth > 0 ? resolvedMinWidth : undefined,
        ...face,
      };
    },
    props.style
  );
  const onClick = (event: any) => {
    if (props.onClick) props.onClick(event);
    if (disabled() || loading()) return;
    runID++;
    const id = runID;
    cancelTimer(timer);
    timer = null;
    try {
      const result = action!();
      if (result && typeof (result as any).then === "function") {
        setPhase("loading");
        (result as Promise<void>).then(
          () => {
            if (disposed || id !== runID) return;
            setPhase("success");
            armReset(id);
          },
          (err) => {
            if (disposed || id !== runID) return;
            setPhase("error");
            if (onError) onError(err);
            armReset(id);
          }
        );
      } else {
        setPhase("success");
        armReset(id);
      }
    } catch (err) {
      setPhase("error");
      if (onError) onError(err);
      armReset(id);
    }
  };
  const leading =
    icon !== undefined ? (
      <>
        <Show when={() => current() === "idle"}>
          <UIArcIcon name={icon} size={16} tone="inherit" />
        </Show>
        <Show when={() => current() === "success" || current() === "error"}>
          <UIArcIcon
            svg={() =>
              current() === "error"
                ? UIARC_ICONS.CircleAlert
                : UIARC_ICONS.Check
            }
            size={15}
            accessHidden
            style={() => ({ fg: semanticColor(current() === "success") })}
          />
        </Show>
      </>
    ) : (
      <Show when={() => current() === "success" || current() === "error"}>
        <UIArcIcon
          svg={() =>
            current() === "error" ? UIARC_ICONS.CircleAlert : UIARC_ICONS.Check
          }
          size={15}
          accessHidden
          style={() => ({ fg: semanticColor(current() === "success") })}
        />
      </Show>
    );
  return (
    <UIArcButton
      {...rest}
      label={() => baseLabel()}
      text={displayText}
      busy={loading}
      disabled={() => disabled()}
      loading={loading}
      leading={leading}
      style={style}
      onClick={onClick}
    />
  );
}
