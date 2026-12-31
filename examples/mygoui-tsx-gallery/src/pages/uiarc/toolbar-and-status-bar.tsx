import { Box, Column, Row, Text, signal } from "@mygo-tsx/core";
import {
  UIArcBadge,
  UIArcButton,
  UIArcStatusBar,
  UIArcToolbarBar,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Keyboard FocusGroup Toolbar that preserves button borders, paired with bottom StatusBar, Separator, and ZStack.",
  code: [
    'import { UIArcToolbarBar, UIArcStatusBar, UIArcButton, UIArcBadge } from "mygoui-tsx";',
    "",
    '<UIArcToolbarBar label="Demo toolbar">',
    '  <UIArcButton label="New file" text="New file" size="small" variant="primary" />',
    '  <UIArcButton label="Format" text="Format" size="small" variant="secondary" />',
    '  <UIArcBadge text="Ready" />',
    "</UIArcToolbarBar>",
    '<UIArcStatusBar label="Demo status">',
    '  <Text>main*</Text><Text>UTF-8</Text><Text>Ln 42, Col 8</Text>',
    "</UIArcStatusBar>",
  ].join("\n"),
  api: [
    { name: "UIArcToolbarBar", type: "Toolbar", defaultValue: "—", description: "Keyboard FocusGroup toolbar with border-preserving buttons." },
    { name: "UIArcStatusBar", type: "StatusBar", defaultValue: "—", description: "Tabular-nums role=status footer strip." },
    { name: "label / children", type: "Reactive<string> / unknown", defaultValue: "—", description: "Accessible region name and arbitrary toolbar/status content." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move focus between toolbar buttons." },
    { keys: "Enter / Space", description: "Activate the focused toolbar button." },
  ],
  accessibility: "Toolbar and status bar are named role=toolbar and role=status regions; content is keyboard reachable.",
  related: ["Toolbar", "Scaffold", "Blocks & Chrome"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const ready = signal("Ready");
  return (
    <Column style={{ w: "fill", gap: 0, align: "stretch" }}>
      <Column
        style={() => ({
          w: "fill",
          radius: 14,
          borderWidth: 1,
          overflow: "clip",
          borderColor: t().border,
          bg: t().surface,
        })}
      >
        <UIArcToolbarBar label="Demo toolbar">
          <UIArcButton
            label="New file"
            text="New file"
            size="small"
            variant="primary"
          />
          <UIArcButton
            label="Format"
            text="Format"
            size="small"
            variant="secondary"
          />
          <Box style={{ grow: 1, minW: 0 }} />
          <UIArcBadge text={() => ready.get()} />
        </UIArcToolbarBar>
        <Box style={{ p: 20 }}>
          <Box
            style={() => ({
              p: 16,
              px: 20,
              radius: 12,
              bg: t().surfaceMuted,
            })}
          >
            <Text style={() => ({ fontSize: 12, fg: t().foreground })}>
              ZStack base layer
            </Text>
          </Box>
        </Box>
        <UIArcStatusBar label="Demo status">
          <Row
            style={{
              direction: "horizontal",
              align: "center",
              gap: 8,
              w: "fill",
              minW: 0,
            }}
          >
            <Text style={() => ({ fontSize: 12, fontWeight: 500, fg: t().foreground })}>
              main*
            </Text>
            <Box
              style={() => ({
                w: 1,
                h: 12,
                minW: 1,
                shrink: 0,
                bg: t().border,
              })}
            />
            <Text style={() => ({ fontSize: 12, fg: t().textMuted })}>UTF-8</Text>
            <Box style={{ grow: 1 }} />
            <Text style={() => ({ fontSize: 12, fg: t().textMuted })}>
              Ln 42, Col 8
            </Text>
          </Row>
        </UIArcStatusBar>
      </Column>
    </Column>
  );
});
