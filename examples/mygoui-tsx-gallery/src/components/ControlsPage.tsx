import { Column, Row, Text } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge, Palette, type Appearance } from "mygoui-tsx";
import type { GallerySignals } from "../signals";
import { CONTROL_PAGES } from "../pages/controls";
import { ApiTable } from "./ApiTable";
import { KeyboardTable } from "./KeyboardTable";
import { PreviewTabs } from "./PreviewTabs";
import { SectionTitle } from "./SectionTitle";
import { pageLayout, useViewport } from "../responsive";

export interface ControlsPageProps {
  key?: string | number;
  pageId: string;
  sectionLabel: string;
  groupTitle: string;
  pageTitle: string;
  app: Appearance;
  signals: GallerySignals;
  activeTab: Signal<string>;
}

export function ControlsPage(props: ControlsPageProps) {
  const { app, activeTab, pageId } = props;
  const page = CONTROL_PAGES[pageId];
  const meta = page.meta;
  const t = () => Palette(app.dark.get(), app.accent.get());
  const vp = useViewport();
  const layout = () => pageLayout(vp.width());
  const preview = page.Preview({ signals: props.signals, app });
  return (
    <Column
      label="page-content"
      style={() => {
        const l = layout();
        return {
          w: "fill",
          minW: 0,
          maxW: 860,
          alignSelf: "center",
          pt: l.pt,
          pb: l.pb,
          px: l.px,
          gap: l.gap,
        };
      }}
    >
      <Column style={{ w: "fill", minW: 0, gap: 12 }}>
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 6,
            w: "fill",
            minW: 0,
            shrink: 0,
            wrap: true,
          })}
        >
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: 12,
              fontWeight: 400,
              noWrap: true,
            })}
          >
            {props.sectionLabel}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>/</Text>
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: 12,
              fontWeight: 400,
              noWrap: true,
            })}
          >
            {props.groupTitle}
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>/</Text>
          <Text
            style={() => ({
              fg: t().textSecondary,
              fontSize: 12,
              fontWeight: 500,
              noWrap: true,
            })}
          >
            {props.pageTitle}
          </Text>
        </Row>

        <Text
          label="page-title"
          style={() => {
            const l = layout();
            return {
              fg: t().foreground,
              fontSize: l.titleSize,
              fontWeight: 500,
              letterSpacing: l.titleTracking,
              lineHeight: 1.15,
              noWrap: false,
            };
          }}
        >
          {props.pageTitle}
        </Text>
        <Text
          style={() => {
            const l = layout();
            return {
              fg: t().textSecondary,
              fontSize: l.summarySize,
              lineHeight: 1.5,
              maxW: 680,
              noWrap: false,
            };
          }}
        >
          {meta.summary}
        </Text>
      </Column>

      <PreviewTabs
        code={meta.code}
        activeTab={activeTab}
        app={app}
        preview={preview}
        filename={pageId + ".tsx"}
      />

      <Column style={{ w: "fill", minW: 0, gap: 14 }}>
        <SectionTitle text="API reference" fg={() => t().foreground} />
        <ApiTable rows={meta.api} t={t} />
      </Column>

      <Column style={{ w: "fill", minW: 0, gap: 14 }}>
        <SectionTitle text="Keyboard interactions" fg={() => t().foreground} />
        <KeyboardTable rows={meta.keyboard} t={t} />
      </Column>

      <Column style={{ w: "fill", minW: 0, gap: 14 }}>
        <SectionTitle text="Accessibility" fg={() => t().foreground} />
        <Row
          style={() => ({
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "start",
            gap: 10,
          })}
        >
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: 14,
              lineHeight: 1.55,
              noWrap: true,
              shrink: 0,
            })}
          >
            •
          </Text>
          <Text
            style={() => ({
              grow: 1,
              minW: 0,
              fg: t().textSecondary,
              fontSize: 14,
              lineHeight: 1.55,
              noWrap: false,
            })}
          >
            {meta.accessibility}
          </Text>
        </Row>
      </Column>

      <Column style={{ w: "fill", minW: 0, gap: 14 }}>
        <SectionTitle text="Related" fg={() => t().foreground} />
        <Row
          style={() => ({
            direction: "horizontal",
            gap: 8,
            align: "center",
            w: "fill",
            minW: 0,
            wrap: true,
          })}
        >
          {meta.related.map((rel) => (
            <Badge key={rel} tone="neutral" size="small" label={"related-" + rel}>
              {rel}
            </Badge>
          ))}
        </Row>
      </Column>
    </Column>
  );
}
