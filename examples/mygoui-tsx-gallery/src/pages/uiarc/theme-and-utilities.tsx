import { Column, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { ThemeScope, UIArcAccentSwatches, useTokens } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

function ScopedDarkCard(): unknown {
  const t = useTokens();
  return (
    <Column
      style={(): StyleSpec => ({
        w: "fill",
        minW: 0,
        p: 20,
        gap: 16,
        radius: 26,
        borderWidth: 1,
        borderColor: t.border,
        bg: t.surface,
        fg: t.foreground,
        shadow: t.shadows.resting,
      })}
    >
      <Column style={{ gap: 4, minW: 0 }}>
        <Text style={(): StyleSpec => ({ fg: t.foreground, fontSize: 18, fontWeight: 500, noWrap: true })}>
          Scoped dark ThemeScope
        </Text>
        <Text style={(): StyleSpec => ({ fg: t.textSecondary, fontSize: 12, lineHeight: 1.4, noWrap: false })}>
          Subtree renders independently of the outer window theme.
        </Text>
      </Column>
      <Text style={(): StyleSpec => ({ fg: t.textSecondary, fontSize: 12, noWrap: true })}>
        Resolved: mygoui
      </Text>
    </Column>
  );
}

export default defineControlPage({
  summary: "KitProvider, ThemeScope, ThemeSwitch, Oklab Tokens/Palette/NeutralScale, MotionTokens, Resource, Debounce, BindShortcut, and BackDrag.",
  code: [
    'import { ThemeScope, UIArcAccentSwatches } from "mygoui-tsx";',
    "",
    "<UIArcAccentSwatches appearance={appearance} />",
    '<ThemeScope theme="dark" accent="Blue">',
    '  <Text>Scoped dark ThemeScope</Text>',
    "</ThemeScope>",
  ].join("\n"),
  api: [
    { name: "ThemeProvider / ThemeScope", type: "provider components", defaultValue: "—", description: "Window-wide and subtree-scoped reactive Tokens." },
    { name: "Palette / themedTokens / NeutralScale", type: "token helpers", defaultValue: "—", description: "Resolve Oklab surface, border, text, and shadow tokens." },
    { name: "Resource / Debounce", type: "async helpers", defaultValue: "—", description: "Cancellable async fetch and reactive debouncer (host integration)." },
    { name: "BindShortcut / BackDrag", type: "interaction helpers", defaultValue: "—", description: "Dynamic shortcut binding and router back-swipe." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across accent palette pills." },
    { keys: "Enter / Space", description: "Select the focused accent palette." },
  ],
  accessibility: "Accent swatches form a named group of checked buttons with 12px Control.On dots; the scoped dark card uses its own dark Blue tokens.",
  related: ["Foundations", "Toolbar & Status bar", "Title bar & Window"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  return (
    <Column style={{ w: "fill", gap: 14, align: "start" }}>
      <UIArcAccentSwatches appearance={app} interactive />
      <ThemeScope theme="dark" accent="Blue" style={{ w: "fill", minW: 0 }}>
        <ScopedDarkCard />
      </ThemeScope>
    </Column>
  );
});
