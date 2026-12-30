import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface HeadlessTitleBarProps {
  label?: Reactive<string>;
  title?: Reactive<string>;
  subtitle?: Reactive<string>;
  leading?: unknown;
  trailing?: unknown;
  showWindowControls?: boolean;
  controlsPosition?: "left" | "right";
  minimizeLabel?: Reactive<string>;
  maximizeLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  leadingStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  subtitleStyle?: StyleSpec | (() => StyleSpec);
  trailingStyle?: StyleSpec | (() => StyleSpec);
  controlsStyle?: StyleSpec | (() => StyleSpec);
  controlStyle?: StyleSpec | (() => StyleSpec);
  closeControlStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Window-like title bar chrome: leading slot, centered title/subtitle,
 * trailing slot and minimize/maximize/close buttons. The buttons do not drive
 * a real OS window; they report intent through `onMinimize`/`onMaximize`/
 * `onClose` so hosts can wire them to their own window manager.
 */
export function HeadlessTitleBar(props: HeadlessTitleBarProps = {}): unknown {
  const title = () => (props.title !== undefined ? strOf(props.title) : "");
  const subtitle = () => (props.subtitle !== undefined ? strOf(props.subtitle) : "");
  const label = () => (props.label !== undefined ? strOf(props.label) : title() || "Title bar");
  const minimizeLabel = () =>
    props.minimizeLabel !== undefined ? strOf(props.minimizeLabel) : "Minimize window";
  const maximizeLabel = () =>
    props.maximizeLabel !== undefined ? strOf(props.maximizeLabel) : "Maximize window";
  const closeLabel = () =>
    props.closeLabel !== undefined ? strOf(props.closeLabel) : "Close window";
  const showControls = () => props.showWindowControls !== false;
  const controlsLeft = () => props.controlsPosition === "left";
  const disabled = () => Boolean(readReactive(props.disabled, false));

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      px: 8,
      py: 4,
    }),
    props.style
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: 13,
      fontWeight: 500,
      noWrap: true,
    }),
    props.titleStyle
  );
  const subtitleStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: 11,
      fontWeight: 400,
      noWrap: true,
    }),
    props.subtitleStyle
  );

  const controls = () => (
    <Row style={mergeStyle((): StyleSpec => ({ direction: "horizontal", align: "center", gap: 4, shrink: 0 }), props.controlsStyle)}>
      <ButtonBase
        label={minimizeLabel}
        role="button"
        disabled={props.disabled}
        style={props.controlStyle}
        onClick={() => {
          if (!disabled() && props.onMinimize) props.onMinimize();
        }}
      >
        <Text style={{ noWrap: true }}>–</Text>
      </ButtonBase>
      <ButtonBase
        label={maximizeLabel}
        role="button"
        disabled={props.disabled}
        style={props.controlStyle}
        onClick={() => {
          if (!disabled() && props.onMaximize) props.onMaximize();
        }}
      >
        <Text style={{ noWrap: true }}>□</Text>
      </ButtonBase>
      <ButtonBase
        label={closeLabel}
        role="button"
        disabled={props.disabled}
        style={mergeStyle(() => ({}), props.closeControlStyle)}
        onClick={() => {
          if (!disabled() && props.onClose) props.onClose();
        }}
      >
        <Text style={{ noWrap: true }}>×</Text>
      </ButtonBase>
    </Row>
  );

  return (
    <Row role="banner" label={label} style={rootStyle} hidden={props.hidden} key={props.key}>
      <Show when={() => showControls() && controlsLeft()}>{controls()}</Show>
      <Show when={() => props.leading !== undefined && props.leading !== null}>
        <Row style={mergeStyle((): StyleSpec => ({ direction: "horizontal", align: "center", gap: 6, shrink: 0 }), props.leadingStyle)}>
          {props.leading}
        </Row>
      </Show>
      <Column style={{ grow: 1, minW: 0, w: "fill", align: "center", gap: 0 }}>
        <Text style={titleStyle}>{title}</Text>
        <Show when={() => subtitle() !== ""}>
          <Text style={subtitleStyle}>{subtitle}</Text>
        </Show>
      </Column>
      <Show when={() => props.trailing !== undefined && props.trailing !== null}>
        <Row style={mergeStyle((): StyleSpec => ({ direction: "horizontal", align: "center", gap: 6, shrink: 0 }), props.trailingStyle)}>
          {props.trailing}
        </Row>
      </Show>
      <Show when={() => showControls() && !controlsLeft()}>{controls()}</Show>
    </Row>
  );
}
