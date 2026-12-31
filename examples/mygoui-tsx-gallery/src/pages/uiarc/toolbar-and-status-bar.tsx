import { Box, Column, Row, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcBadge, UIArcButton, UIArcStatusBar, UIArcToolbarBar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Keyboard FocusGroup Toolbar that preserves button borders, paired with bottom StatusBar, Separator, and ZStack.",
  code: [
    'import { UIArcButton, UIArcToolbarBar, UIArcStatusBar } from "mygoui-tsx";',
    "",
    '<UIArcToolbarBar label="Actions">',
    '  <UIArcButton label="New file" text="New file" size="small" />',
    '  <UIArcButton label="Format" text="Format" variant="secondary" size="small" />',
    "</UIArcToolbarBar>",
    '<UIArcStatusBar label="Demo status">',
    '  <Text>main*</Text><Text>UTF-8</Text><Text>Ln 42, Col 8</Text>',
    "</UIArcStatusBar>",
  ].join("\n"),
  api: [
    { name: "Toolbar label / children / leading / trailing", type: "string / slots", defaultValue: "—", description: "48px min-height bar, 8/12 padding, bottom border and Background token." },
    { name: "StatusBar label / children / items", type: "string / slots / StatusBarItem[]", defaultValue: "—", description: "Tabular-nums RoleStatus footer strip with top hairline, 6/12 padding and 10px gap." },
    { name: "Separator / ZStack", type: "layout helpers", defaultValue: "—", description: "1px hairline divider and layered box container." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across toolbar commands." },
    { keys: "Enter / Space", description: "Activate the focused toolbar button." },
  ],
  accessibility: "The toolbar is a named role=toolbar region preserving button borders; the status bar is a named role=status strip consuming muted text tokens.",
  related: ["Scaffold", "Blocks & Chrome", "Theme & Utilities"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const status = signal("Ready");
  const saves = signal(0);
  return (
    <Column style={{ w: "fill", maxW: 680, gap: 10, align: "start" }}>
      <Column
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
          gap: 0,
        })}
      >
        <UIArcToolbarBar
          label="Demo toolbar"
          style={(): StyleSpec => ({ bg: t().surface })}
          trailing={
            <UIArcBadge label="Toolbar state" tone="neutral">
              Ready
            </UIArcBadge>
          }
        >
          <UIArcButton
            label="New file"
            text="New file"
            variant="primary"
            size="small"
            onClick={() => {
              saves.set(saves.get() + 1);
              status.set("Created");
            }}
          />
          <UIArcButton
            label="Format"
            text="Format"
            variant="secondary"
            size="small"
            onClick={() => status.set("Formatted")}
          />
        </UIArcToolbarBar>
        <Box style={{ p: 20, w: "fill", minW: 0 }}>
          <Row
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              p: 16,
              px: 20,
              radius: 12,
              borderWidth: 1,
              borderColor: t().borderSubtle,
              bg: t().surfaceMuted,
            })}
          >
            <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}>
              ZStack base layer
            </Text>
          </Row>
        </Box>
        <UIArcStatusBar label="Demo status">
          <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
            main*
          </Text>
          <Box style={(): StyleSpec => ({ w: 1, h: 14, minH: 14, bg: t().border, shrink: 0 })} />
          <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>UTF-8</Text>
          <Box style={{ grow: 1, minW: 0, h: 1 }} />
          <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
            Ln 42, Col 8
          </Text>
        </UIArcStatusBar>
      </Column>
      <Text style={stateStyle}>{() => "toolbar: " + status.get() + " / " + saves.get() + " saves"}</Text>
    </Column>
  );
});
