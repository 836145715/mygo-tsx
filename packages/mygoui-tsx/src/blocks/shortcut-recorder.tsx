// Block-local ShortcutRecorder matching the mygoui v0.6.0 shell: a 210x44
// rounded shell with flat centered Kbd caps per shortcut token, recording
// prompt, and a 24px clear/cancel pill. Internal to the Command & notifications
// block so shared UIArc controls stay untouched.

import { Box, ButtonBase, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { formatShortcutEvent } from "../headless/inputs/shortcut-recorder";
import { readReactive } from "../shared/reactive";
import { mergeStyle as mergeSpec } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "../uiarc/icons";
import { UIArcKbd } from "../uiarc/kbd";
import { uiarcTheme, uiarcMotion } from "../uiarc/styles";

export interface BlockShortcutRecorderProps {
  label?: Reactive<string>;
  value: Reactive<string>;
  placeholder?: Reactive<string>;
  recording?: Reactive<boolean>;
  disabled?: Reactive<boolean>;
  style?: StyleSpec | (() => StyleSpec);
  onRecordingChange?: (recording: boolean) => void;
}

function shortcutTokens(raw: string): string[] {
  if (raw === "") return [];
  const parts = raw.split("+").filter((part) => part !== "");
  return parts.length === 0 ? [raw] : parts;
}

export function BlockShortcutRecorder(props: BlockShortcutRecorderProps) {
  const { t, reduce } = uiarcTheme();
  const local = signal(false);
  const triggerRef = createRef<NodeHandle>();
  const rec = (): boolean =>
    props.recording !== undefined ? Boolean(readReactive(props.recording, false)) : local.get();
  const setRec = (next: boolean) => {
    if (props.recording !== undefined) {
      const raw = props.recording as any;
      if (raw && typeof raw.set === "function") raw.set(next);
    } else {
      local.set(next);
    }
    if (props.onRecordingChange) props.onRecordingChange(next);
  };
  const disabled = (): boolean => Boolean(readReactive(props.disabled, false));
  const value = (): string => String(readReactive(props.value, "") || "");
  const placeholder = (): string => String(readReactive(props.placeholder, "Record shortcut") || "Record shortcut");
  const label = (): string => String(readReactive(props.label, "Shortcut") || "Shortcut");

  const onKeyDown = (event: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(event.key || "").toLowerCase();
    if (!rec()) {
      if (key === "enter" || key === "space") {
        setRec(true);
        if ((event as any).preventDefault) (event as any).preventDefault();
        return true;
      }
      return false;
    }
    if (key === "escape") {
      setRec(false);
      if ((event as any).preventDefault) (event as any).preventDefault();
      return true;
    }
    const shortcut = formatShortcutEvent(event);
    if (shortcut === "") return;
    if ((event as any).preventDefault) (event as any).preventDefault();
    const raw = props.value as any;
    if (raw && typeof raw.set === "function") raw.set(shortcut);
    setRec(false);
    return true;
  };

  const shellStyle = mergeSpec(
    (): StyleSpec => ({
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
      radius: 18,
      borderWidth: 1,
      overflow: "clip",
      borderColor: rec() ? t().foreground : t().borderStrong,
      bg: rec() ? t().surfaceMuted : t().surface,
      fg: t().foreground,
      hover: { borderColor: t().foreground },
      focusWithin: { borderColor: t().foreground },
      ...(disabled() ? { opacity: 0.5, bg: t().surfaceMuted } : {}),
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );

  return (
    <Row style={shellStyle}>
      <Box
        ref={(handle: NodeHandle | null) => {
          triggerRef.current = handle;
        }}
        role="button"
        label={label}
        focusable
        accessExpanded={rec}
        style={(): StyleSpec => ({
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
        })}
        onClick={() => {
          if (disabled()) return;
          setRec(!rec());
          triggerRef.current?.focus({ preventScroll: true });
        }}
        onKeyDown={onKeyDown}
      >
        <Show when={rec}>
          <Box style={() => ({ w: 7, h: 7, minW: 7, minH: 7, radius: 9999, shrink: 0, bg: t().foreground })} />
          <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.sm, noWrap: true })}>
            Press shortcut...
          </Text>
        </Show>
        <Show when={() => !rec() && value() !== ""}>
          <Row style={{ direction: "horizontal", align: "center", gap: 4, minW: 0 }}>
            {shortcutTokens(value()).map((token, index) => (
              <UIArcKbd key={index} text={token} />
            ))}
          </Row>
        </Show>
        <Show when={() => !rec() && value() === ""}>
          <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.sm, noWrap: true })}>
            {placeholder}
          </Text>
        </Show>
      </Box>
      <Show when={() => !disabled() && (rec() || value() !== "")}>
        <Box
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            right: 6,
            zIndex: 2,
            align: "center",
            justify: "center",
          }}
        >
          <ButtonBase
            label={() => (rec() ? "Cancel recording" : "Clear shortcut")}
            style={(): StyleSpec => ({
              w: 24,
              h: 24,
              minW: 24,
              minH: 24,
              p: 0,
              radius: 9999,
              borderWidth: 0,
              bg: "#00000000",
              fg: t().textMuted,
              cursor: "pointer",
              align: "center",
              justify: "center",
              hover: { bg: t().surfaceMuted, fg: t().foreground },
            })}
            onClick={() => {
              if (rec()) {
                setRec(false);
                return;
              }
              const raw = props.value as any;
              if (raw && typeof raw.set === "function") raw.set("");
              triggerRef.current?.focus({ preventScroll: true });
            }}
          >
            <UIArcIcon name="X" size={13} tone="muted" accessHidden />
          </ButtonBase>
        </Box>
      </Show>
    </Row>
  );
}
