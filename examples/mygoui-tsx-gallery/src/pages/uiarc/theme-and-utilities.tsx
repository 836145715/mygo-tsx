import { Box, Column, Row, Text } from "@mygo-tsx/core";
import { Accents, Palette, UIArcSurface } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "KitProvider, ThemeScope, ThemeSwitch, Oklab Tokens/Palette/NeutralScale, MotionTokens, Resource, Debounce, BindShortcut, and BackDrag.",
  code: [
    'import { Palette, ThemeProvider, createAppearance } from "mygoui-tsx";',
    "",
    "const localDark = createAppearance({ dark: true, accent: \"Blue\" });",
    "const day = Palette(false, \"Neutral\");",
    "",
    "<ThemeProvider appearance={localDark}>",
    '  <Text style={{ fg: day.foreground }}>Scoped dark ThemeScope</Text>',
    "</ThemeProvider>",
  ].join("\n"),
  api: [
    { name: "Palette / Accents", type: "token helpers", defaultValue: "—", description: "Resolve Oklab surface, border, text, accent, and shadow tokens." },
    { name: "ThemeProvider / appearance", type: "component / Appearance", defaultValue: "current appearance", description: "Window-wide and subtree-scoped reactive themes." },
    { name: "MotionTokens / spacing", type: "token helpers", defaultValue: "—", description: "Shared motion, radius and spacing scales." },
  ],
  keyboard: [{ keys: "Tab", description: "Static swatches and the scoped card are read-only previews." }],
  accessibility: "The accent row is a visible palette legend; the scoped dark card shows a resolved token value independent of the outer window theme.",
  related: ["ThemeProvider", "Foundations", "Toolbar & Status bar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const localDark = Palette(true, "Blue");
  return (
    <Column style={{ w: "fill", gap: 16, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 6, align: "center", wrap: true }}>
        {Accents.map((accent) => {
          const color = Palette(false, accent).accent;
          return (
            <Row
              style={(): any => ({
                direction: "horizontal",
                align: "center",
                gap: 6,
                px: 10,
                py: 4,
                radius: 999,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surface,
              })}
            >
              <Box style={{ w: 12, h: 12, radius: 999, bg: color, shrink: 0 }} />
              <Text style={() => ({ fg: t().foreground, fontSize: 12, noWrap: true })}>{accent}</Text>
            </Row>
          );
        })}
      </Row>
      <UIArcSurface variant="surface" padding={20} style={{ w: "fill", bg: localDark.background, borderColor: localDark.border }}>
        <Column style={{ gap: 8, align: "start" }}>
          <Text style={{ fg: localDark.foreground, fontSize: 16, fontWeight: 600, noWrap: false }}>Scoped dark ThemeScope</Text>
          <Text style={{ fg: localDark.textSecondary, fontSize: 13, noWrap: false }}>Subtree renders independently of the outer window theme.</Text>
          <Text style={{ fg: localDark.textMuted, fontSize: 12, fontWeight: 500, noWrap: true }}>Resolved: mygoui</Text>
        </Column>
      </UIArcSurface>
    </Column>
  );
});
