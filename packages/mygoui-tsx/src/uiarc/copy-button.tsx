import { host, onCleanup, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { uiarcTheme } from "./styles";
import { UIArcButton } from "./button";
import { UIArcIcon, UIARC_ICONS } from "./icons";

type CopyState = "idle" | "success" | "error";

export interface UIArcCopyButtonProps {
  text: Reactive<string>;
  label?: Reactive<string>;
  copiedLabel?: Reactive<string>;
  copied?: Reactive<boolean>;
  defaultCopied?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  onCopy?: (text: string) => void;
  onCopiedChange?: (copied: boolean) => void;
  /** Optional render override kept for API compatibility. */
  render?: (state: any) => unknown;
  /** Reference CopyOptions copy. */
  success?: Reactive<string>;
  failure?: Reactive<string>;
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
  notifyToast?: boolean;
  resetAfter?: number;
}

/** UIArc copy button: Secondary Small action using host.clipboard when enabled. */
export function UIArcCopyButton(props: UIArcCopyButtonProps): unknown {
  const { t } = uiarcTheme();
  const state = signal<CopyState>(props.defaultCopied ? "success" : "idle");
  let generation = 0;
  let timer: TimerHandle = null;
  onCleanup(() => {
    cancelTimer(timer);
    timer = null;
  });
  const label = (): string => strOf(props.label ?? "Copy");
  const successLabel = (): string => strOf(props.success ?? props.copiedLabel ?? "Copied");
  const failureLabel = (): string => strOf(props.failure ?? "Copy failed");
  const copiedState = (): boolean => {
    if (state.get() === "success") return true;
    if (props.copied !== undefined) return Boolean(readReactive(props.copied, false));
    return false;
  };
  const displayLabel = (): string => {
    const s = state.get();
    if (s === "success") return successLabel();
    if (s === "error") return failureLabel();
    return copiedState() ? successLabel() : label();
  };
  const iconTone = (): string | undefined => {
    const s = state.get();
    if (s === "success") return t().success;
    if (s === "error") return t().danger;
    return undefined;
  };
  const iconMarkup = (): string => {
    const s = state.get();
    if (s === "success") return UIARC_ICONS.Check;
    if (s === "error") return UIARC_ICONS.CircleAlert;
    return UIARC_ICONS.Copy;
  };
  const armReset = (attempt: number) => {
    cancelTimer(timer);
    const ms = props.resetAfter !== undefined && props.resetAfter > 0 ? props.resetAfter : 2000;
    timer = scheduleTimer(() => {
      timer = null;
      if (attempt === generation) {
        state.set("idle");
        if (props.onCopiedChange) props.onCopiedChange(false);
      }
    }, ms);
  };
  const succeed = (attempt: number) => {
    if (attempt !== generation) return;
    state.set("success");
    if (props.onCopiedChange) props.onCopiedChange(true);
    if (props.onSuccess) props.onSuccess();
    armReset(attempt);
  };
  const fail = (attempt: number, error: unknown) => {
    if (attempt !== generation) return;
    state.set("error");
    if (props.onCopiedChange) props.onCopiedChange(false);
    if (props.onError) props.onError(error);
    armReset(attempt);
  };
  const disabled = (): boolean => Boolean(readReactive(props.disabled, false));
  const copy = () => {
    if (disabled()) return;
    generation++;
    const attempt = generation;
    const value = strOf(props.text);
    try {
      if (props.onCopy) props.onCopy(value);
    } catch (err) {
      fail(attempt, err);
      return;
    }
    let useClipboard = false;
    try {
      useClipboard = Boolean(host.capabilities().clipboard);
    } catch (_) {
      useClipboard = false;
    }
    if (!useClipboard) {
      succeed(attempt);
      return;
    }
    let result: any;
    try {
      result = host.clipboard.writeText(value);
    } catch (err) {
      fail(attempt, err);
      return;
    }
    if (result && typeof result.then === "function") {
      // Start the confirmation motion on the activation frame (the reference
      // CopyButton updates its label from the native clipboard callback before
      // layout), while the clipboard Promise settles the callbacks and reverts
      // to the error state if the write is refused.
      state.set("success");
      result.then(
        () => succeed(attempt),
        (err: unknown) => fail(attempt, err)
      );
      return;
    }
    succeed(attempt);
  };
  const iconOnly = (): boolean => label() === "";
  const onCopyClick = () => copy();
  const icon = (
    <UIArcIcon
      svg={iconMarkup}
      size={16}
      tone="inherit"
      contentTransition={{
        animation: { spring: { duration: 260, bounce: 0 } },
      }}
      style={() => {
        const fg = iconTone();
        return fg ? { fg } : {};
      }}
    />
  );
  const style = (() => {
    const override = props.style;
    return () => {
      const base: StyleSpec = iconOnly()
        ? { w: 36, h: 36, minW: 36, minH: 36, px: 0 }
        : {};
      const o = typeof override === "function" ? override() : override;
      return o ? { ...base, ...o } : base;
    };
  })();
  if (iconOnly()) {
    return (
      <UIArcButton
        label={label}
        text={undefined}
        children={null}
        variant="secondary"
        size="small"
        disabled={props.disabled}
        hidden={props.hidden}
        key={props.key}
        leading={icon}
        style={style}
        onClick={onCopyClick}
      />
    );
  }
  return (
    <UIArcButton
      label={label}
      text={displayLabel}
      variant="secondary"
      size="small"
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      leading={icon}
      style={style}
      onClick={onCopyClick}
    />
  );
}
