import {
  Box,
  Button,
  ButtonBase,
  Column,
  For,
  Row,
  Show,
  Text,
  Input,
  signal,
  windowSize,
} from "@mygo-tsx/core";
import type { EventPayload, StyleSpec } from "@mygo-tsx/core";
import { alpha, HeadlessFloatingPanel, HeadlessInspector, UIArcIcon } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";

const SWATCHES = [
  { name: "Iris", hex: "#6856d9" },
  { name: "Ocean", hex: "#2674cd" },
  { name: "Pine", hex: "#108273" },
  { name: "Coral", hex: "#d54c58" },
  { name: "Slate", hex: "#425069" },
];

function parseHex6(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(s) ? s : null;
}

export default defineControlPage({
  summary: "Pan and zoom the canvas, pick a fill and drag the radius control. Hide and reopen Properties to resume editing.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessInspector } from "mygoui-tsx";',
    "",
    "const hidden = signal(false);",
    "",
    "<HeadlessInspector",
    '  pane={{ collapsed: hidden, reset: 216, limits: { firstMin: 216, secondMin: 196, secondMax: 280 } }}',
    '  content={<Canvas />}',
    '  inspector={<IconProperties />}',
    "  style={() => ({ h: 208, grow: 0 })}",
    "/>",
  ].join("\n"),
  api: [
    { name: "pane.Width", type: "*ui.Signal[float32]", defaultValue: "nil", description: "Control the trailing width in DIPs." },
    { name: "pane.Collapsed", type: "*ui.Signal[bool]", defaultValue: "nil", description: "Hide the inspector while retaining its contents." },
    { name: "pane.Reset", type: "float32", defaultValue: "220", description: "Initial width without a signal and double-click target." },
    { name: "pane.Limits", type: "ui.SplitLimits", defaultValue: "{}", description: "Apply first limits to content and second limits to the inspector." },
    { name: "content, inspector", type: "func()", defaultValue: "—", description: "Build the main view and trailing panel." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move the focused divider by 10 DIPs." },
    { keys: "Enter / Space", description: "Activate the focused button or checkbox." },
  ],
  accessibility: "Hiding the panel moves focus out of its controls.",
  related: ["Scaffold", "SplitPane"],
}, (_props: ControlPreviewProps): unknown => {
  const vp = windowSize();
  const hidden = signal(false);
  const zoom = signal(1);
  const panX = signal(0);
  const panY = signal(0);
  const fill = signal("#6856d9");
  const fillText = signal("#6856d9");
  const radius = signal(26);
  const radiusText = signal("26");
  const scrubbing = signal(false);
  const toolsOpen = signal(false);
  const toolsBounds = signal({ x: 80, y: 130, width: 216, height: 132 });
  let dragStartX = 0;
  let dragStartRadius = 26;

  const compact = (): boolean => {
    const w = vp.get().width;
    return w > 0 && w < 440;
  };

  const setZoom = (next: number) => {
    zoom.set(Math.max(0.5, Math.min(4, next)));
  };
  const resetZoom = () => {
    zoom.set(1);
    panX.set(0);
    panY.set(0);
  };
  const onCanvasKey = (event: EventPayload): boolean | void => {
    const mods = event.mods;
    if ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "number" && mods !== 0)) return false;
    const key = String(event.key || "").toLowerCase();
    if (key === "equal" || key === "plus" || key === "+" || key === "=") {
      setZoom(zoom.get() * 1.25);
      return true;
    }
    if (key === "minus" || key === "-") {
      setZoom(zoom.get() / 1.25);
      return true;
    }
    if (key === "0") {
      resetZoom();
      return true;
    }
    if (key === "left") panX.set(panX.get() + 32);
    else if (key === "right") panX.set(panX.get() - 32);
    else if (key === "up") panY.set(panY.get() + 32);
    else if (key === "down") panY.set(panY.get() - 32);
    else return false;
    return true;
  };
  const onCanvasPointer = (event: EventPayload) => {
    const kind = String(event.kind || "");
    if (kind === "press" && Number(event.clicks) >= 2) {
      setZoom(zoom.get() * 1.25);
    }
  };

  const setRadius = (value: number) => {
    const clamped = Math.max(0, Math.min(56, Math.round(value)));
    radius.set(clamped);
    radiusText.set(String(clamped));
  };
  const onRadiusPointer = (event: EventPayload) => {
    const kind = String(event.kind || "");
    const wx = Number.isFinite(Number(event.windowX)) ? Number(event.windowX) : Number(event.x) || 0;
    if (kind === "press") {
      if (event.button !== undefined && Number(event.button) !== 0) return;
      dragStartX = wx;
      dragStartRadius = radius.get();
      scrubbing.set(true);
      return;
    }
    if (kind === "move" && scrubbing.get()) {
      const steps = Math.round((wx - dragStartX) / 6);
      setRadius(dragStartRadius + steps);
      return;
    }
    if (kind === "release" || kind === "cancel") scrubbing.set(false);
  };
  const onRadiusKeyDown = (event: EventPayload): boolean | void => {
    const mods = event.mods;
    if ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "number" && mods !== 0)) return false;
    const key = String(event.key || "").toLowerCase();
    if (key === "right" || key === "up") {
      setRadius(radius.get() + 1);
      return true;
    }
    if (key === "left" || key === "down") {
      setRadius(radius.get() - 1);
      return true;
    }
    if (key === "home") {
      setRadius(0);
      return true;
    }
    if (key === "end") {
      setRadius(56);
      return true;
    }
    return false;
  };

  const canvas = (
    <Box
      role="group"
      label="Icon canvas"
      focusable
      valueText={() => Math.round(zoom.get() * 100) + "%"}
      style={() => ({
        w: "fill",
        h: "fill",
        minW: 0,
        minH: 0,
        overflow: "clip",
        bg: "surfaceHover",
        focused: { bg: "selection" },
        radius: 10,
        align: "center",
        justify: "center",
      })}
      onPointer={onCanvasPointer}
      onKeyDown={onCanvasKey}
    >
      <Box
        style={() => ({
          w: 112,
          h: 112,
          shrink: 0,
          bg: fill.get(),
          radius: radius.get(),
          align: "center",
          justify: "center",
          x: panX.get(),
          y: panY.get(),
          scale: zoom.get(),
        })}
      >
        <UIArcIcon name="Layers" size={60} style={{ fg: "#ffffff", w: 60, h: 60 }} />
      </Box>
    </Box>
  );

  const properties = (
    <Column
      style={{
        w: "fill",
        maxW: 280,
        h: "fill",
        alignSelf: "center",
        justify: "center",
        px: 14,
        gap: 14,
      }}
    >
      <Column style={{ gap: 10 }}>
        <Row style={{ align: "center", justify: "spaceBetween" }}>
          <Text style={{ fontWeight: 500 }}>Fill</Text>
          <Input
            label="Hex"
            value={fillText}
            style={{
              w: 108,
              h: 32,
              minH: 32,
              px: 8,
              py: 0,
              radius: 7,
              bg: "background",
              borderWidth: 0,
              focused: { bg: "selection" },
            }}
            onChange={(event: EventPayload) => {
              const raw = String(event.value === undefined ? "" : event.value);
              fillText.set(raw);
              const hex = parseHex6(raw);
              if (hex) fill.set(hex);
            }}
          />
        </Row>
        <Row style={{ justify: "spaceBetween" }}>
          <For each={() => SWATCHES} key={(swatch: { name: string; hex: string }) => swatch.name}>
            {(swatch: { name: string; hex: string }) => (
              <ButtonBase
                label={swatch.name}
                role="button"
                checked={() => fill.get() === swatch.hex}
                style={() => ({
                  w: 28,
                  h: 28,
                  minW: 28,
                  minH: 28,
                  px: 0,
                  py: 0,
                  radius: 14,
                  bg: swatch.hex,
                  borderWidth: 2,
                  borderColor: "#00000000",
                  checked: { borderColor: "text" },
                  focused: { borderColor: "accent" },
                })}
                onClick={() => {
                  fill.set(swatch.hex);
                  fillText.set(swatch.hex);
                }}
              />
            )}
          </For>
        </Row>
      </Column>
      <Row
        role="group"
        style={() => ({
          direction: "horizontal",
          align: "center",
          h: 36,
          minH: 36,
          px: 8,
          gap: 6,
          radius: 8,
          bg: "background",
          focusWithin: { bg: "selection" },
        })}
      >
        <Box
          role="slider"
          label="Adjust Corner radius"
          orientation="horizontal"
          focusable
          range={() => ({ min: 0, max: 56, now: radius.get() })}
          valueText={() => String(radius.get())}
          step={1}
          style={() =>
            ({
              py: 6,
              hover: { fg: "accent" },
              ...(scrubbing.get() ? { fg: "accent" } : {}),
            } as StyleSpec)
          }
          onPointer={onRadiusPointer}
          onKeyDown={onRadiusKeyDown}
        >
          <Text style={{ noWrap: true }}>↔ Radius</Text>
        </Box>
        <Input
          label="Corner radius"
          value={radiusText}
          style={{
            grow: 1,
            basis: 0,
            minW: 0,
            minH: 0,
            h: 36,
            px: 0,
            py: 0,
            borderWidth: 0,
            radius: 0,
            bg: "#00000000",
            textAlign: "end",
          }}
          onChange={(event: EventPayload) => {
            const raw = String(event.value === undefined ? "" : event.value);
            radiusText.set(raw);
            const trimmed = raw.trim();
            if (trimmed === "") return;
            const n = Number(trimmed);
            if (Number.isFinite(n)) radius.set(Math.max(0, Math.min(56, Math.round(n))));
          }}
        />
        <Text style={{ fg: "textMuted", shrink: 0, noWrap: true }}>px</Text>
      </Row>
    </Column>
  );

  const header = (
    <Row style={{ align: "center", justify: "spaceBetween" }}>
      <ButtonBase
        label="Reset zoom"
        role="button"
        style={{
          py: 7,
          px: 10,
          radius: 8,
          hover: { bg: "surfaceHover" },
          focused: { bg: "selection" },
        }}
        onClick={resetZoom}
      >
        <Text style={{ noWrap: true }}>{() => "↺ " + Math.round(zoom.get() * 100) + "%"}</Text>
      </ButtonBase>
      <HeadlessFloatingPanel
        open={toolsOpen}
        bounds={toolsBounds}
        defaultBounds={{ x: 80, y: 130, width: 216, height: 132 }}
        minimum={{ width: 190, height: 120 }}
        triggerLabel="Zoom tools"
        triggerContent={<UIArcIcon name="Maximize" size={16} />}
        triggerStyle={() => ({ p: 6, radius: 6, hover: { bg: "surfaceHover" } })}
        title="Zoom"
        titleStyle={{ fontWeight: 600, noWrap: true }}
        panelStyle={() => ({
          p: 12,
          gap: 8,
          radius: 12,
          bg: "surface",
          shadow: { y: 6, blur: 22, color: alpha("#000000", 0.25) },
        })}
        moveStyle={{ h: 26, justify: "center" }}
        closeLabel="Done"
        showClose
        closeStyle={{ alignSelf: "start", py: 4, px: 8 }}
        resizeStyle={{
          position: "absolute",
          right: 6,
          bottom: 6,
          w: 24,
          h: 24,
          align: "center",
          justify: "center",
        }}
        resizeContent={<Text style={{ fg: "textMuted", noWrap: true }}>↘</Text>}
      >
        <Row style={{ gap: 6 }}>
          <For each={() => [0.5, 1, 2]} key={(scale: number) => String(scale)}>
            {(scale: number) => (
              <Button label={() => Math.round(scale * 100) + "%"} onClick={() => setZoom(scale)}>
                {() => Math.round(scale * 100) + "%"}
              </Button>
            )}
          </For>
        </Row>
      </HeadlessFloatingPanel>
      <Button
        label="Properties"
        accessExpanded={() => !hidden.get()}
        onClick={() => hidden.set(!hidden.get())}
      >
        Properties
      </Button>
    </Row>
  );

  return (
    <Column style={{ w: "fill", gap: 10 }}>
      {header}
      <Show
        when={() => !compact()}
        fallback={
          <Column style={{ w: "fill", h: 348, gap: 10 }}>
            <Box style={{ w: "fill", h: 164, minH: 164 }}>{canvas}</Box>
            <Show when={() => !hidden.get()}>
              <Box style={{ w: "fill", h: 174, minH: 174 }}>{properties}</Box>
            </Show>
          </Column>
        }
      >
        <HeadlessInspector
          pane={{
            collapsed: hidden,
            reset: 216,
            limits: { firstMin: 216, secondMin: 196, secondMax: 280 },
          }}
          content={canvas}
          inspector={properties}
          style={() => ({ h: 208, grow: 0 })}
        />
      </Show>
    </Column>
  );
});
