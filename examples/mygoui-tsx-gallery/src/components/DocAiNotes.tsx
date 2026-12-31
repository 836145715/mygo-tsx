import { ButtonBase, Column, Row, Show, Text, host, signal } from "@mygo-tsx/core";
import { themedTokens, UIArcIcon, type Appearance } from "mygoui-tsx";
import { DocBulletList } from "./DocBulletList";

export interface DocAiNotesProps {
  app: Appearance;
  notes: () => string[];
  markdownPath: () => string;
  markdown: () => string;
}

/**
 * Reference "Notes for AI" section: bullet notes plus the Markdown reference
 * path and a copy action for coding assistants.
 */
export function DocAiNotes(props: DocAiNotesProps) {
  const { app, notes, markdownPath, markdown } = props;
  const t = () => themedTokens(app);
  const copied = signal(false);

  const copy = () => {
    const md = markdown();
    if (!md) return;
    try {
      const task = host.clipboard.writeText(md);
      if (task && typeof task.catch === "function") task.catch(() => undefined);
    } catch {
      // Clipboard is an optional host capability; headless hosts may deny it.
    }
    setTimeout(() => copied.set(false), 1800);
    copied.set(true);
  };

  return (
    <Column style={{ w: "fill", minW: 0, gap: 14 }}>
      <Text
        style={() => ({
          fg: t().textSecondary,
          fontSize: 14,
          lineHeight: 1.5,
          noWrap: false,
        })}
      >
        Give your coding assistant the Markdown reference instead of screenshots.
      </Text>
      <DocBulletList app={app} items={notes} />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          direction: "horizontal",
          align: "center",
          justify: "spaceBetween",
          gap: 12,
          wrap: true,
          p: 10,
          pl: 16,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
      >
        <Row
          style={{
            direction: "horizontal",
            align: "center",
            gap: 10,
            grow: 1,
            minW: 0,
          }}
        >
          <UIArcIcon name="FileText" size={15} tone="muted" />
          <Text
            style={() => ({
              grow: 1,
              minW: 0,
              fg: t().textSecondary,
              fontSize: 12.5,
              fontFamily: "monospace",
              noWrap: true,
            })}
          >
            {() => markdownPath()}
          </Text>
        </Row>
        <ButtonBase
          label="Copy Markdown"
          onClick={copy}
          style={() => ({
            direction: "horizontal",
            align: "center",
            justify: "center",
            gap: 6,
            h: 32,
            minH: 32,
            px: 10,
            py: 0,
            radius: 10,
            borderWidth: 0,
            shrink: 0,
            bg: "#00000000",
            cursor: "pointer",
            fg: t().textSecondary,
            hover: { bg: t().surfaceMuted, fg: t().foreground },
            animate: { colors: true },
          })}
        >
          <Show
            when={() => copied.get()}
            fallback={<UIArcIcon name="Copy" size={14} tone="secondary" />}
          >
            <UIArcIcon name="Check" size={14} tone="secondary" />
          </Show>
          <Text style={{ fontSize: 13, fontWeight: 500, noWrap: true }}>
            {() => (copied.get() ? "Copied" : "Copy Markdown")}
          </Text>
        </ButtonBase>
      </Row>
      <Text
        style={() => ({
          fg: t().textMuted,
          fontSize: 12,
          lineHeight: 1.45,
          noWrap: false,
        })}
      >
        Each component, block, and screen provides a complete Markdown reference for coding assistants.
      </Text>
    </Column>
  );
}
