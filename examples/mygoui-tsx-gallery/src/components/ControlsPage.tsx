import { Column, For, Row, Text } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { Badge, themedTokens, type Appearance } from "mygoui-tsx";
import type { GallerySignals } from "../signals";
import { CONTROL_PAGES } from "../pages/controls";
import {
  findPage,
  uiarcModuleId,
  type SectionId,
} from "../catalog";
import { ApiTable } from "./ApiTable";
import { KeyboardTable } from "./KeyboardTable";
import { PreviewTabs } from "./PreviewTabs";
import { SectionTitle } from "./SectionTitle";
import { pageLayout, useViewport } from "../responsive";

export interface ControlsPageProps {
  key?: string | number;
  activeSection: Signal<SectionId>;
  activeGroup: Signal<string>;
  activePage: Signal<string>;
  app: Appearance;
  signals: GallerySignals;
  activeTab: Signal<string>;
}

export function ControlsPage(props: ControlsPageProps) {
  const { app, activeTab, signals, activeSection, activeGroup, activePage } = props;
  const t = () => themedTokens(app);
  const vp = useViewport();
  const layout = () => pageLayout(vp.width());

  const current = () => {
    const sectionId = activeSection.get();
    const groupId = activeGroup.get();
    const pageId = activePage.get();
    const found = findPage(sectionId, groupId, pageId);
    if (!found) return null;
    const moduleId = sectionId === "uiarc" ? uiarcModuleId(pageId) : pageId;
    const module = CONTROL_PAGES[moduleId];
    if (!module) return null;
    return { found, moduleId, module };
  };
  const meta = () => current()?.module.meta;
  const sectionLabel = () => current()?.found.section.label || "";
  const groupTitle = () => current()?.found.group.title || "";
  const pageTitle = () => current()?.found.page.title || "";
  const summary = () => meta()?.summary || "";
  const accessibility = () => meta()?.accessibility || "";
  const apiRows = () => meta()?.api || [];
  const keyboardRows = () => meta()?.keyboard || [];
  const relatedRows = () => meta()?.related || [];
  const moduleId = () => current()?.moduleId || "";
  const filename = () => moduleId() + ".tsx";
  const renderPreview = (id: string) => {
    const module = CONTROL_PAGES[id];
    return module ? module.Preview({ signals, app }) : null;
  };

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
            {() => sectionLabel()}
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
            {() => groupTitle()}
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
            {() => pageTitle()}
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
          {() => pageTitle()}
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
          {() => summary()}
        </Text>
      </Column>

      <PreviewTabs
        code={() => meta()?.code || ""}
        activeTab={activeTab}
        app={app}
        previewKey={moduleId}
        renderPreview={renderPreview}
        filename={filename}
      />

      <Column style={{ w: "fill", minW: 0, gap: 14 }}>
        <SectionTitle text="API reference" fg={() => t().foreground} />
        <ApiTable rows={apiRows} t={t} />
      </Column>

      <Column style={{ w: "fill", minW: 0, gap: 14 }}>
        <SectionTitle text="Keyboard interactions" fg={() => t().foreground} />
        <KeyboardTable rows={keyboardRows} t={t} />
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
            {() => accessibility()}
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
          <For each={relatedRows} key={(rel: string) => rel}>
            {(rel: string) => (
              <Badge tone="neutral" size="small" label={"related-" + rel}>
                {rel}
              </Badge>
            )}
          </For>
        </Row>
      </Column>
    </Column>
  );
}
