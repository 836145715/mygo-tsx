// Internal UIArc color swatch button with hover tooltip (reference
// headless.ColorPicker.Swatch + native .Tooltip(name)). Shared by the UIArc
// color picker panel and color well; not re-exported.

import { Box, ButtonBase, Column, Overlay, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, StyleSpec } from "@mygo-tsx/core";
import { TypeScale, alpha } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcColorSwatchButtonProps {
  key?: string | number;
  name: string;
  color: string;
  selected: () => boolean;
  style: () => StyleSpec;
  onSelect: () => void;
}

/** Circular swatch button: checked/described button, active swatch ring and tooltip. */
export function UIArcColorSwatchButton(props: UIArcColorSwatchButtonProps): unknown {
  const { t } = uiarcTheme();
  const anchorRef = createRef<NodeHandle>();
  const shown = signal(false);
  const tooltipPanelStyle = (): StyleSpec => {
    const tk = t();
    return {
      p: 4,
      px: 8,
      gap: 0,
      radius: 5,
      borderWidth: 0,
      borderColor: "#00000000",
      bg: tk.foreground,
      fg: tk.background,
      maxW: 320,
      shadow: { x: 0, y: 2, blur: 8, spread: 0, color: "#00000033" },
    };
  };
  const tooltipTextStyle = (): StyleSpec => {
    const tk = t();
    return {
      fg: tk.background,
      fontSize: 13,
      fontWeight: TypeScale.bodyWeight,
      noWrap: false,
    };
  };
  const chipStyle = (): StyleSpec => ({
    w: 20,
    h: 20,
    minW: 20,
    minH: 20,
    radius: 9999,
    bg: props.color,
    borderWidth: 1,
    borderColor: alpha(t().foreground, 0.15),
    shrink: 0,
  });
  return (
    <Column role="none" ref={anchorRef} style={{ w: "fit", minW: 0, gap: 0, align: "start", shrink: 0 }}>
      <ButtonBase
        label={props.name}
        description={props.name}
        checked={props.selected}
        style={props.style}
        onPointerEnter={() => shown.set(true)}
        onPointerLeave={() => shown.set(false)}
        onPointer={(event: EventPayload) => {
          const kind = String(event.kind || "");
          if (kind === "press" || kind === "leave") shown.set(false);
        }}
        onClick={props.onSelect}
      >
        <Box style={chipStyle} />
      </ButtonBase>
      <Overlay
        open={shown}
        onChange={(event: EventPayload) => shown.set(Boolean(event.value))}
        triggerMode="manual"
        anchor={anchorRef}
        placement="top"
        align="center"
        offset={6}
        role="tooltip"
        style={tooltipPanelStyle}
      >
        <Text style={tooltipTextStyle}>{props.name}</Text>
      </Overlay>
    </Column>
  );
}
