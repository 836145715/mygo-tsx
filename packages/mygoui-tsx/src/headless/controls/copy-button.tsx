import { ButtonBase, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessCopyButtonState {
  copied: () => boolean;
  text: () => string;
  label: () => string;
  copy: () => void;
}

export interface HeadlessCopyButtonProps {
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
  render?: (state: HeadlessCopyButtonState) => unknown;
}

/**
 * Copy-to-clipboard action with a persistent copied confirmation. TSX has no
 * direct clipboard API yet, so the host performs the copy in `onCopy` while
 * this component owns the action label, copied state and disabled semantics.
 */
export function HeadlessCopyButton(props: HeadlessCopyButtonProps): unknown {
  const text = () => strOf(props.text);
  const copiedCtrl = useValueControl<boolean>({
    value: props.copied,
    defaultValue: Boolean(props.defaultCopied),
    onChange: props.onCopiedChange,
  });
  const copied = () => Boolean(copiedCtrl.read());
  const label = () => {
    if (copied()) return strOf(props.copiedLabel || "Copied");
    return strOf(props.label || "Copy");
  };
  const copy = () => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const value = text();
    if (props.onCopy) props.onCopy(value);
    copiedCtrl.sync(true);
  };
  const state: HeadlessCopyButtonState = {
    copied,
    text,
    label,
    copy,
  };
  if (props.render) return props.render(state);
  return (
    <ButtonBase
      label={label}
      disabled={props.disabled}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
      onClick={copy}
    >
      <Text style={{ noWrap: true }}>{label}</Text>
    </ButtonBase>
  );
}
