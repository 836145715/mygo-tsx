import { Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { themedTokens, UIArcIcon, type Appearance } from "mygoui-tsx";
import type { GallerySignals } from "../signals";
import { resolveGalleryPage } from "../pages/registry";
import { type SectionId } from "../catalog";
import { ApiTable } from "./ApiTable";
import { CodeBlock } from "./CodeBlock";
import { KeyboardTable } from "./KeyboardTable";
import { PreviewTabs } from "./PreviewTabs";
import { SectionTitle } from "./SectionTitle";
import { DocAiNotes } from "./DocAiNotes";
import { DocBulletList } from "./DocBulletList";
import { DocExamples } from "./DocExamples";
import { DocRelated } from "./DocRelated";
import { DocVariants } from "./DocVariants";
import { DocWhenToUse } from "./DocWhenToUse";
import { resolveGalleryModule } from "./page-meta";
import {
  buildDocMarkdown,
  docBullets,
  docCodeFilename,
  docCodeLanguage,
  docMarkdownPath,
  docSectionPresence,
} from "./doc-section-meta";
import { pageLayout, useViewport } from "../responsive";

export interface ControlsPageProps {
  key?: string | number;
  activeSection: Signal<SectionId>;
  activeGroup: Signal<string>;
  activePage: Signal<string>;
  app: Appearance;
  signals: GallerySignals;
  activeTab: Signal<string>;
  onNavigate?: (sectionId: SectionId, groupId: string, pageId: string) => void;
}

export function ControlsPage(props: ControlsPageProps) {
  const { app, activeTab, signals, activeSection, activeGroup, activePage } = props;
  const t = () => themedTokens(app);
  const vp = useViewport();
  const layout = () => pageLayout(vp.width(), activeSection.get());

  const current = () =>
    resolveGalleryModule(activeSection.get(), activeGroup.get(), activePage.get());
  const meta = () => current()?.module.meta;
  const presence = () => docSectionPresence(meta(), activeSection.get());
  const sectionLabel = () => current()?.section.label || "";
  const groupTitle = () => current()?.groupTitle || "";
  const pageTitle = () => current()?.page.title || "";
  const summary = () => meta()?.summary || "";
  const apiRows = () => meta()?.api || [];
  const keyboardRows = () => meta()?.keyboard || [];
  const relatedRows = () => meta()?.related || [];
  const moduleId = () => current()?.moduleId || "";
  const usageLanguage = () => docCodeLanguage(meta(), activeSection.get());
  const usageFilename = () => docCodeFilename(meta(), moduleId(), activeSection.get());
  const usageKey = () =>
    moduleId() +
    "|" +
    activeSection.get() +
    "|" +
    usageLanguage() +
    "|" +
    usageFilename() +
    "|" +
    (meta()?.code || "");
  const renderPreview = (id: string) => {
    const module = resolveGalleryPage(activeSection.get(), id);
    return module ? module.Preview({ signals, app, section: activeSection.get() }) : null;
  };
  const metaSection = (title: string, children: unknown, subtitle?: string) => (
    <Column label={"doc-section-" + title} style={{ w: "fill", minW: 0, gap: 14 }}>
      <SectionTitle text={title} fg={() => t().foreground} />
      {subtitle ? (
        <Text
          style={() => ({
            fg: t().textSecondary,
            fontSize: 14,
            lineHeight: 1.5,
            noWrap: false,
          })}
        >
          {subtitle}
        </Text>
      ) : null}
      {children}
    </Column>
  );
  const crumb = (text: () => string) => (
    <Text
      style={() => ({
        fg: t().textSecondary,
        fontSize: 12,
        fontWeight: 500,
        noWrap: true,
      })}
    >
      {text}
    </Text>
  );
  const crumbSep = () => <UIArcIcon name="ChevronRight" size={13} tone="muted" />;

  return (
    <Column
      label="page-content"
      style={() => {
        const l = layout();
        return {
          w: "fill",
          minW: 0,
          maxW: l.maxWidth,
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
            py: 3,
            shrink: 0,
            wrap: true,
          })}
        >
          {crumb(sectionLabel)}
          {crumbSep()}
          {crumb(groupTitle)}
          {crumbSep()}
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: 12,
              fontWeight: 600,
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
        filename={usageFilename}
        section={() => activeSection.get()}
      />

      <Show when={() => presence().usage}>
        {metaSection(
          "Usage",
          <For each={() => [usageKey()]} key={(raw: string) => raw}>
            {(_raw: string) => (
              <CodeBlock
                app={app}
                code={meta()?.code || ""}
                filename={usageFilename()}
                language={usageLanguage()}
              />
            )}
          </For>
        )}
      </Show>

      <Show when={() => presence().examples}>
        {metaSection(
          "Examples",
          <DocExamples
            app={app}
            signals={signals}
            moduleId={moduleId}
            section={() => activeSection.get()}
            examples={() => meta()?.examples || []}
          />
        )}
      </Show>

      <Show when={() => presence().variants}>
        {metaSection(
          "Variants & States",
          <DocVariants
            app={app}
            signals={signals}
            moduleId={moduleId}
            variants={() => meta()?.variants}
          />
        )}
      </Show>

      <Show when={() => presence()["when-to-use"]}>
        {metaSection(
          "When to use",
          <DocWhenToUse
            app={app}
            whenToUse={() => docBullets(meta()?.whenToUse)}
            whenNotToUse={() => docBullets(meta()?.whenNotToUse)}
          />
        )}
      </Show>

      <Show when={() => presence().api}>
        {metaSection(
          "API reference",
          <Column style={{ w: "fill", minW: 0, gap: 14 }}>
            <Show when={() => activeSection.get() !== "headless"}>
              <Column style={{ w: "fill", minW: 0, gap: 4 }}>
                <Text
                  style={() => ({
                    fg: t().foreground,
                    fontSize: 15,
                    fontWeight: 600,
                    noWrap: false,
                  })}
                >
                  {() => pageTitle()}
                </Text>
                <Text
                  style={() => ({
                    fg: t().textSecondary,
                    fontSize: 14,
                    lineHeight: 1.45,
                    noWrap: false,
                  })}
                >
                  {() => summary()}
                </Text>
              </Column>
            </Show>
            <ApiTable rows={apiRows} t={t} />
          </Column>
        )}
      </Show>

      <Show when={() => presence().keyboard}>
        {metaSection("Keyboard interactions", <KeyboardTable rows={keyboardRows} t={t} />)}
      </Show>

      <Show when={() => presence().accessibility}>
        {metaSection(
          "Accessibility",
          <DocBulletList app={app} items={() => docBullets(meta()?.accessibility)} />
        )}
      </Show>

      <Show when={() => presence().motion}>
        {metaSection("Motion", <DocBulletList app={app} items={() => docBullets(meta()?.motion)} />)}
      </Show>

      <Show when={() => presence().responsive}>
        {metaSection(
          "Responsive behavior",
          <DocBulletList app={app} items={() => docBullets(meta()?.responsive)} />
        )}
      </Show>

      <Show when={() => presence().performance}>
        {metaSection(
          "Performance",
          <DocBulletList app={app} items={() => docBullets(meta()?.performance)} />
        )}
      </Show>

      <Show when={() => presence()["ai-notes"]}>
        {metaSection(
          "Notes for AI",
          <DocAiNotes
            app={app}
            notes={() => docBullets(meta()?.aiNotes)}
            markdownPath={() => docMarkdownPath(activeSection.get(), moduleId())}
            markdown={() => buildDocMarkdown(pageTitle(), meta(), activeSection.get(), moduleId())}
          />
        )}
      </Show>

      <Show when={() => presence().related}>
        {metaSection(
          "Related",
          <DocRelated
            app={app}
            rels={relatedRows}
            section={() => activeSection.get()}
            onNavigate={props.onNavigate}
          />
        )}
      </Show>
    </Column>
  );
}
