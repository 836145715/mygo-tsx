import { Column, Row, Text } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge, Palette, type Appearance } from "mygoui-tsx";
import type { GallerySignals } from "../signals";
import { CONTROL_PAGES } from "../pages/controls";
import { ApiTable } from "./ApiTable";
import { KeyboardTable } from "./KeyboardTable";
import { PreviewTabs } from "./PreviewTabs";
import { SectionTitle } from "./SectionTitle";

export interface ControlsPageProps {
  key?: string | number;
  pageId: string;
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
  const body = () => ({
    fg: t().textSecondary,
    fontSize: 14,
    lineHeight: 1.5,
    noWrap: false,
  });
  const preview = page.Preview({ signals: props.signals, app });
  return (
    <Column
      style={() => ({
        w: "fill",
        maxW: 860,
        alignSelf: "center",
        pt: 28,
        pb: 56,
        px: 28,
        gap: 28,
      })}
    >
      <Column style={{ w: "fill", gap: 12 }}>
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 6,
            w: "fill",
            shrink: 0,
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
            Headless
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
          style={() => ({
            fg: t().foreground,
            fontSize: 32,
            fontWeight: 500,
            letterSpacing: -0.9,
            lineHeight: 1.15,
            noWrap: true,
          })}
        >
          {props.pageTitle}
        </Text>
        <Text
          style={() => ({
            fg: t().textSecondary,
            fontSize: 15,
            lineHeight: 1.5,
            maxW: 680,
            noWrap: false,
          })}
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

      <Column style={{ w: "fill", gap: 14 }}>
        <SectionTitle text="API reference" fg={() => t().foreground} />
        <ApiTable rows={meta.api} t={t} />
      </Column>

      <Column style={{ w: "fill", gap: 14 }}>
        <SectionTitle text="Keyboard interactions" fg={() => t().foreground} />
        <KeyboardTable rows={meta.keyboard} t={t} />
      </Column>

      <Column style={{ w: "fill", gap: 14 }}>
        <SectionTitle text="Accessibility" fg={() => t().foreground} />
        <Row
          style={() => ({
            w: "fill",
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

      <Column style={{ w: "fill", gap: 14 }}>
        <SectionTitle text="Related" fg={() => t().foreground} />
        <Row
          style={() => ({
            direction: "horizontal",
            gap: 8,
            align: "center",
            w: "fill",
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
