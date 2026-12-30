import { Box, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Kbd } from "../components/kbd";
import { UIArcButton } from "../uiarc/button";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  type MonoLine,
  MonoBlock,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";
import {
  BarRow,
  LabelValue,
} from "./shared";

export interface DesktopShellInspectorBlockProps extends CompositionBaseProps {}

const CONSOLE_LINES: MonoLine[] = [
  { text: "12:04:11 · render  sidebar · 248px", tone: "muted" },
  { text: "12:04:12 · resize  viewport 920×700", tone: "accent" },
  { text: "12:04:14 · inspect KpiTile · selected", tone: "normal" },
];

export function DesktopShellInspectorBlock(props: DesktopShellInspectorBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const tab = signal("Inspector");
  const inspectorOpen = signal(true);

  return (
    <Surface label={props.label} style={props.style} padding={0} gap={0}>
      <Column style={{ w: "fill", minW: 0, gap: 0 }}>
        <Row
          style={() => ({
            w: "fill",
            minW: 0,
            h: 34,
            minH: 34,
            px: 12,
            gap: 8,
            align: "center",
            bg: t().surfaceMuted,
            radius: 16,
          })}
        >
          <Row style={{ gap: 5, align: "center", shrink: 0 }}>
            <Box style={() => ({ w: 9, h: 9, radius: 5, bg: t().tones.rose })} />
            <Box style={() => ({ w: 9, h: 9, radius: 5, bg: t().tones.amber })} />
            <Box style={() => ({ w: 9, h: 9, radius: 5, bg: t().tones.green })} />
          </Row>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true, grow: 1, minW: 0 })}>
            Acme Studio — Dashboard
          </Text>
          <Badge tone="neutral" size="small">Desktop</Badge>
        </Row>
        <Box style={() => ({ w: "fill", h: 1, shrink: 0, bg: t().borderSubtle })} />
        <Column style={{ w: "fill", minW: 0, gap: 12, p: 14 }}>
          <SectionHeader
            title="Desktop shell & inspector"
            subtitle="Window chrome, toolbar tabs and contextual property inspector"
            trailing={
              <UIArcButton
                label={() => (inspectorOpen.get() ? "Hide inspector" : "Show inspector")}
                text={() => (inspectorOpen.get() ? "Hide inspector" : "Show inspector")}
                variant="secondary"
                size="small"
                onClick={() => inspectorOpen.set(!inspectorOpen.get())}
              />
            }
          />
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <UIArcToggleGroup
              label="Shell tabs"
              items={[
                { value: "Canvas", label: "Canvas" },
                { value: "Inspector", label: "Inspector" },
                { value: "Console", label: "Console" },
              ]}
              value={tab}
              style={{ w: "fit" }}
            />
            <Row style={{ gap: 4, align: "center", wrap: true }}>
              <Kbd subtle>Ctrl K</Kbd>
              <Kbd subtle>⌘ P</Kbd>
            </Row>
          </Row>
          <Row
            style={() => ({
              w: "fill",
              minW: 0,
              gap: 10,
              align: "start",
              direction: compact() ? "vertical" : "horizontal",
            })}
          >
            <Column
              style={() => ({
                grow: 1,
                minW: 0,
                w: "fill",
                p: 12,
                gap: 10,
                radius: 12,
                borderWidth: 1,
                borderColor: t().borderSubtle,
                bg: t().background,
              })}
            >
              <Show when={() => tab.get() === "Canvas"}>
                <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
                    Preview canvas
                  </Text>
                  <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
                    <BarRow label="Traffic" value={72} max={100} />
                    <BarRow label="Conversions" value={38} max={100} tone="success" />
                  </Row>
                  <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
                    Switch to Inspector or Console to inspect the surface.
                  </Text>
                </Column>
              </Show>
              <Show when={() => tab.get() !== "Canvas"}>
                <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
                    {() => (tab.get() === "Console" ? "Renderer console" : "Surface preview")}
                  </Text>
                  <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
                    <Badge tone="success" size="small">60 fps</Badge>
                    <Badge tone="info" size="small">1,472 nodes</Badge>
                    <Badge tone="neutral" size="small">Light / Violet</Badge>
                  </Row>
                  <Column
                    style={() => ({
                      w: "fill",
                      minW: 0,
                      p: 10,
                      gap: 4,
                      radius: 10,
                      borderWidth: 1,
                      borderColor: t().borderSubtle,
                      bg: t().surfaceMuted,
                    })}
                  >
                    <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>
                      KpiTile · selected element
                    </Text>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
                      Responsive tile in a 3-column grid; uses accent and surface tokens.
                    </Text>
                  </Column>
                </Column>
              </Show>
            </Column>
            <Show when={() => inspectorOpen.get()}>
              <Column
                style={() => ({
                  w: compact() ? "fill" : 210,
                  minW: 0,
                  shrink: 0,
                  p: 12,
                  gap: 8,
                  radius: 12,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surfaceMuted,
                })}
              >
                <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
                  {() => (tab.get() === "Console" ? "CONSOLE" : "INSPECTOR")}
                </Text>
                <Show when={() => tab.get() === "Console"}>
                  <MonoBlock lines={() => CONSOLE_LINES} maxH={130} />
                </Show>
                <Show when={() => tab.get() !== "Console"}>
                  <Column style={{ w: "fill", minW: 0, gap: 6 }}>
                    <LabelValue label="Element" value="KpiTile" />
                    <LabelValue label="Width" value="fill" />
                    <LabelValue label="Height" value="auto" />
                    <LabelValue label="Radius" value="14" />
                    <LabelValue label="Background" value={() => (t().dark ? "surface / dark" : "surface / light")} />
                  </Column>
                </Show>
              </Column>
            </Show>
          </Row>
        </Column>
      </Column>
    </Surface>
  );
}
