import { ButtonBase, Column, For, Row, Text } from "@mygo-tsx/core";
import { themedTokens, UIArcIcon, type Appearance } from "mygoui-tsx";
import type { SectionId } from "../catalog";
import { resolveRelatedTargets, type RelatedTarget } from "./page-meta";

export interface DocRelatedProps {
  app: Appearance;
  rels: () => string[];
  section: () => string;
  onNavigate?: (sectionId: SectionId, groupId: string, pageId: string) => void;
}

/** Reference Related section: navigable cards with title, kind, summary. */
export function DocRelated(props: DocRelatedProps) {
  const { app, rels, section, onNavigate } = props;
  const t = () => themedTokens(app);

  const targetOf = (rel: string): RelatedTarget | null => {
    const found = resolveRelatedTargets([rel], section())[0];
    return found || null;
  };

  const open = (target: RelatedTarget | null) => {
    if (!target || !onNavigate) return;
    onNavigate(target.sectionId, target.groupId, target.page.id);
  };

  const cardBody = (target: RelatedTarget) => (
    <>
      <Column style={{ w: "fill", minW: 0, gap: 6 }}>
        <Row
          style={{
            w: "fill",
            minW: 0,
            direction: "horizontal",
            align: "center",
            justify: "spaceBetween",
            gap: 8,
          }}
        >
          <Text
            style={() => ({
              grow: 1,
              minW: 0,
              fg: t().foreground,
              fontSize: 14,
              fontWeight: 500,
              noWrap: true,
            })}
          >
            {target.page.title}
          </Text>
          <Text
            style={() => ({
              fg: t().textMuted,
              fontSize: 12,
              noWrap: true,
              shrink: 0,
            })}
          >
            {target.kindLabel}
          </Text>
        </Row>
        <Text
          style={() => ({
            fg: t().textSecondary,
            fontSize: 13,
            lineHeight: 1.45,
            maxLines: 2,
            noWrap: false,
          })}
        >
          {target.rel}
        </Text>
      </Column>
      <Row style={{ w: "fill", direction: "horizontal", justify: "end" }}>
        <UIArcIcon name="ArrowRight" size={14} tone="muted" />
      </Row>
    </>
  );

  return (
    <Column
      label="doc-related"
      style={{
        w: "fill",
        minW: 0,
        gap: 12,
        columns: "repeat(auto-fit, minmax(220px, 1fr))",
      }}
    >
      <For
        each={() =>
          rels().map((rel, i) => {
            const target = targetOf(rel);
            const key =
              i +
              ":" +
              rel +
              ":" +
              (target ? target.sectionId + "/" + target.page.id : "unresolved");
            return { key, rel, target };
          })
        }
        key={(item: { key: string; rel: string; target: RelatedTarget | null }) => item.key}
      >
        {(item: { key: string; rel: string; target: RelatedTarget | null }) =>
          item.target ? (
            <ButtonBase
              label={"Open " + item.target.page.title + " " + item.target.kindLabel}
              onClick={() => open(item.target)}
              style={() => ({
                direction: "vertical",
                align: "stretch",
                justify: "spaceBetween",
                w: "fill",
                minW: 0,
                minH: 124,
                p: 18,
                gap: 10,
                radius: 16,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surface,
                cursor: "pointer",
                hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
                animate: { colors: true },
              })}
            >
              {cardBody(item.target)}
            </ButtonBase>
          ) : (
            <Column
              label={"related-" + item.rel}
              style={() => ({
                w: "fill",
                minW: 0,
                minH: 124,
                p: 18,
                gap: 10,
                radius: 16,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surface,
              })}
            >
              <Text
                style={() => ({
                  fg: t().foreground,
                  fontSize: 14,
                  fontWeight: 500,
                  noWrap: true,
                })}
              >
                {item.rel}
              </Text>
            </Column>
          )
        }
      </For>
    </Column>
  );
}
