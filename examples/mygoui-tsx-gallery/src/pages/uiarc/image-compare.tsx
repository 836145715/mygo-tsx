import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { Palette, TypeScale, UIArcImageCompare, themedTokens } from "mygoui-tsx";
import { defineControlPage } from "../controls/types";

export default defineControlPage({
  summary: "Interactive before/after split comparison using beta.13 ClipInset, pointer drag/seek, double-click reset, and arrow-key handle control.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { Palette, UIArcImageCompare } from "mygoui-tsx";',
    "",
    "const split = signal(54);",
    'const day = Palette(false, "Neutral");',
    'const night = Palette(true, "Neutral");',
    "",
    "<UIArcImageCompare",
    "  value={split}",
    "  height={210}",
    '  beforeLabel="Light"',
    '  afterLabel="Dark"',
    "  beforeContent={<Column style={{ bg: day.background }} />}",
    "  afterContent={<Column style={{ bg: night.background }} />}",
    "/>",
  ].join("\n"),
  api: [
    { name: "before / after", type: "Reactive<string>", defaultValue: "—", description: "SVG markup or data URLs for each side." },
    { name: "beforeContent / afterContent", type: "unknown", defaultValue: "—", description: "Custom layer content rendered in place of the image sides." },
    { name: "value / defaultValue", type: "Reactive<number> / number", defaultValue: "50", description: "Split percentage 0..100." },
    { name: "beforeLabel / afterLabel", type: "Reactive<string>", defaultValue: "Before / After", description: "Corner badges for each side." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move the split divider by 1% (hold Shift for 10%)." },
    { keys: "Home / End", description: "Reveal the full After or Before layer." },
  ],
  accessibility: "The comparison handle exposes role=slider named Before and after comparison with a percentage value.",
  related: ["Carousel", "Image", "Card & Surface"],
}, ({ app }) => {
  const split = signal(54);
  const dayTokens = Palette(false, "Neutral");
  const nightTokens = Palette(true, "Neutral");
  const t = () => themedTokens(app);
  return (
    <Column style={{ w: "fill", minW: 0, gap: 12, align: "start" }}>
      <UIArcImageCompare
        before=""
        after=""
        height={210}
        beforeLabel="Light"
        afterLabel="Dark"
        value={split}
        beforeContent={
          <Column
            style={{
              w: "fill",
              h: "fill",
              p: 24,
              justify: "center",
              gap: 8,
              bg: dayTokens.background,
            }}
          >
            <Text style={{ fg: dayTokens.foreground, fontSize: 20, fontWeight: TypeScale.headingWeight, noWrap: true }}>
              Daylight Surface
            </Text>
            <Text style={{ fg: dayTokens.textSecondary, fontSize: 13, noWrap: false }}>
              High-clarity neutrals with resting 1px shadows.
            </Text>
          </Column>
        }
        afterContent={
          <Column
            style={{
              w: "fill",
              h: "fill",
              p: 24,
              justify: "center",
              gap: 8,
              bg: nightTokens.background,
            }}
          >
            <Text style={{ fg: nightTokens.foreground, fontSize: 20, fontWeight: TypeScale.headingWeight, noWrap: true }}>
              Midnight Surface
            </Text>
            <Text style={{ fg: nightTokens.textSecondary, fontSize: 13, noWrap: false }}>
              Calibrated Oklab contrast with crisp 1px borders.
            </Text>
          </Column>
        }
      />
      <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true, minW: 0 }}>
        <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.xs, lineHeight: 1.45, noWrap: true })}>Split:</Text>
        <Text
          style={() => ({
            fg: t().foreground,
            fontSize: TypeScale.xs,
            fontWeight: TypeScale.labelWeight,
            fontFeatures: "tnum",
            noWrap: true,
          })}
        >
          {() => Math.round(split.get()) + "%"}
        </Text>
      </Row>
    </Column>
  );
});
