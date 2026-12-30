import { Column, Overlay, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl, useValueControl } from "../headless/hooks";
import type { HeadlessColorWellProps } from "../headless/pickers/index";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { normalizeColor, withAlpha } from "../shared/color-utils";
import { PICKER_POPUP_MOTION } from "../headless/pickers/date-picker";
import { UIArcColorChip, UIArcColorPickerPanel } from "./color-picker-panel";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcColorWellProps extends HeadlessColorWellProps {}

/** UIArc color well: 44px pill trigger with 30px chip + HEX readout opening the picker popup. */
export function UIArcColorWell(props: UIArcColorWellProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const showAlpha = (): boolean => (props.showAlpha === undefined ? true : boolOf(props.showAlpha));
  const colorCtrl = useValueControl<string>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : "#7747ff",
    onChange: props.onChange,
    normalize: (raw) => {
      const hex = normalizeColor(raw, "#7747ff");
      return showAlpha() ? hex : withAlpha(hex, 1);
    },
  });
  const openCtrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const display = (): string => (showAlpha() ? colorCtrl.read() : withAlpha(colorCtrl.read(), 1));
  const label = (): string => (props.label !== undefined ? strOf(props.label) : "");

  const triggerStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const open = openCtrl.read();
      const red = reduce();
      return {
        direction: "horizontal",
        align: "center",
        alignSelf: "start",
        h: 44,
        minH: 44,
        py: 6,
        pl: 6,
        pr: 16,
        gap: 10,
        radius: 9999,
        borderWidth: 1,
        borderColor: open ? tk.borderStrong : tk.border,
        bg: open ? tk.surfaceMuted : tk.surface,
        fg: tk.foreground,
        shadow: tk.shadows.resting,
        cursor: "pointer",
        hover: { borderColor: tk.borderStrong, bg: tk.surfaceMuted },
        pressed: { borderColor: tk.borderStrong, bg: tk.surfaceMuted },
        disabled: { opacity: 0.5, cursor: "default" },
        animate: red
          ? { duration: -1, colors: true, shadow: true }
          : { spring: uiarcSpring("snappy"), colors: true, shadow: true },
      };
    },
    props.anchorStyle
  );
  const panelStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        p: 14,
        gap: 2,
        radius: 20,
        borderWidth: 1,
        borderColor: tk.border,
        bg: tk.surfaceRaised,
        fg: tk.foreground,
        shadow: tk.shadows.floating,
        shrink: 0,
      };
    },
    props.style
  );

  const triggerKeyDown = (event: EventPayload): boolean => {
    if (boolOf(props.disabled)) return false;
    const key = String(event.key || "").toLowerCase();
    if (key === "down" || key === "enter" || key === "space") {
      openCtrl.sync(true);
      return true;
    }
    return false;
  };

  const trigger = (
    <Row
      role="colorwell"
      label={() => (props.label !== undefined ? label() : "Color well")}
      valueText={() => display()}
      accessExpanded={() => openCtrl.read()}
      focusable
      disabled={props.disabled}
      style={triggerStyle}
      onKeyDown={triggerKeyDown}
    >
      {UIArcColorChip({ color: display, size: 30 })}
      <Column style={{ gap: 1, minW: 0, align: "start" }}>
        <Show when={() => label() !== ""}>
          <Text
            style={(): StyleSpec => ({
              fontSize: 11,
              noWrap: true,
              fg: t().textSecondary,
            })}
          >
            {() => label()}
          </Text>
        </Show>
        <Text
          style={(): StyleSpec => ({
            fontSize: 14,
            fontWeight: 500,
            fontFeatures: "tnum",
            noWrap: true,
            fg: t().foreground,
          })}
        >
          {() => display()}
        </Text>
      </Column>
    </Row>
  );

  return (
    <Overlay
      label={props.label !== undefined ? label() : "Color well"}
      open={openCtrl.read}
      onChange={(event: EventPayload) => openCtrl.sync(Boolean(event.value))}
      placement="bottom"
      align="start"
      offset={6}
      triggerMode="click"
      motion={PICKER_POPUP_MOTION}
      style={panelStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      trigger={trigger}
    >
      <Show when={openCtrl.read}>
        {UIArcColorPickerPanel({
          value: colorCtrl.read,
          onChange: (next: string) => colorCtrl.sync(next),
          showAlpha: props.showAlpha,
          swatches: props.swatches,
          label: props.label !== undefined ? props.label : "Color picker",
          disabled: props.disabled,
          style: props.pickerStyle,
          framed: false,
        })}
      </Show>
    </Overlay>
  );
}
