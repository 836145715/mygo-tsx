import { Column, Row, Text } from "@mygo-tsx/core";
import { Badge, Palette, type Appearance } from "mygoui-tsx";
import type { Signal } from "@mygo-tsx/core";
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
  const body = () => ({ fg: t().textSecondary, fontSize: 13, noWrap: false });
  const preview = page.Preview({ signals: props.signals, app });
  return (
    <Column style={() => ({ w: "fill", gap: 14, pb: 24 })}>
      <Column style={() => ({ w: "fill", gap: 4 })}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
          {() => "Headless / " + props.groupTitle + " / " + props.pageTitle}
        </Text>
        <Text
          style={() => ({ fg: t().foreground, fontSize: 26, fontWeight: 600, noWrap: true })}
        >
          {props.pageTitle}
        </Text>
        <Text style={body}>
          {meta.summary}
        </Text>
      </Column>

      <PreviewTabs code={meta.code} activeTab={activeTab} app={app} preview={preview} />

      <Column style={() => ({ w: "fill", gap: 8 })}>
        <SectionTitle text="API reference" fg={() => t().foreground} />
        <ApiTable rows={meta.api} t={t} />
      </Column>

      <Column style={() => ({ w: "fill", gap: 8 })}>
        <SectionTitle text="Keyboard interactions" fg={() => t().foreground} />
        <KeyboardTable rows={meta.keyboard} t={t} />
      </Column>

      <Column style={() => ({ w: "fill", gap: 8 })}>
        <SectionTitle text="Accessibility" fg={() => t().foreground} />
        <Text style={body}>
          {meta.accessibility}
        </Text>
      </Column>

      <Column style={() => ({ w: "fill", gap: 8 })}>
        <SectionTitle text="Related" fg={() => t().foreground} />
        <Row style={() => ({ gap: 8, align: "center" })}>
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
