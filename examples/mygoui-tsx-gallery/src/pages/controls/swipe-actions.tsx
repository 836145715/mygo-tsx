import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessSwipeActions, UIArcButton } from "mygoui-tsx";
import type { SwipeActionDef } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const ITEMS = [
  {
    id: "invoice",
    label: "Invoice #1042",
    description: "Due Friday",
    actions: [
      { id: "archive", label: "Archive", tone: "neutral" as const },
      { id: "delete", label: "Delete", tone: "danger" as const },
    ],
  },
  {
    id: "notes",
    label: "Standup notes",
    description: "3 action items",
    actions: [
      { id: "pin", label: "Pin", tone: "accent" as const },
      { id: "archive", label: "Archive", tone: "neutral" as const },
    ],
  },
];

export default defineControlPage({
  summary: "Swipe an action row or use its action button and keyboard shortcuts to reveal actions.",
  code: [
    'import { HeadlessSwipeActions } from "mygoui-tsx";',
    "",
    '<HeadlessSwipeActions',
    '  label="Inbox actions"',
    "  items={items}",
    "  threshold={44}",
    "  onAction={(action, id) => handle(action, id)}",
    "/>",
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<SwipeActionItem[]>", defaultValue: "—", description: "Rows with labels and per-row actions." },
    { name: "openId / defaultOpenId", type: "Reactive<string | null>", defaultValue: "null", description: "Currently revealed row id." },
    { name: "threshold / actionWidth", type: "number", defaultValue: "44 / 88", description: "Open distance threshold and per-action width." },
    { name: "onOpenChange / onAction", type: "callbacks", defaultValue: "—", description: "Reports reveal changes and chosen actions." },
  ],
  keyboard: [
    { keys: "Arrow Left / Right", description: "Reveal or close actions on the focused row." },
    { keys: "Enter / Space", description: "Toggle actions on the focused row." },
    { keys: "Escape", description: "Close revealed actions." },
    { keys: "Tab", description: "Reach the Show/Hide actions fallback button." },
  ],
  accessibility: "Rows form a named list; each row is a labelled group with a Show/Hide actions button and action buttons hidden from assistive tech while closed.",
  related: ["Context actions", "Bottom sheet", "Action button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, reduce, stateStyle } = previewContext(app);
  const open = signal<string | null>(null);
  const last = signal("(none)");
  const actionLabel = (action: string, id: string) => action + ":" + id;
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <HeadlessSwipeActions
        label="Inbox actions"
        items={ITEMS}
        openId={open}
        onOpenChange={(id) => open.set(id)}
        onAction={(actionId, itemId) => {
          last.set(actionLabel(actionId, itemId));
          open.set(null);
        }}
        threshold={44}
        actionWidth={78}
        style={{ w: "fill", gap: 8 }}
        rowStyle={(): any => ({
          h: 64,
          minH: 64,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        contentStyle={(): any => ({
          direction: "horizontal",
          align: "center",
          gap: 8,
          px: 12,
          h: "fill",
          bg: t().surface,
          animate: { duration: reduce() ? 0 : 140, easing: "easeOut", pose: true, colors: true },
        })}
        actionsStyle={{ gap: 0 }}
        actionStyle={(): any => ({
          h: "fill",
          radius: 0,
          borderWidth: 0,
          bg: t().surfaceMuted,
          fg: t().foreground,
          fontSize: 12,
          fontWeight: 500,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
          disabled: { opacity: 0.5 },
        })}
        actionStyleFor={(action: SwipeActionDef): any => ({
          bg: t().surfaceMuted,
          fg: action.tone === "danger" ? t().danger : action.tone === "accent" ? t().accent : t().textSecondary,
        })}
        labelStyle={(): any => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}
        descriptionStyle={(): any => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
        toggleStyle={(): any => ({
          w: "fit",
          h: 26,
          minH: 26,
          px: 8,
          radius: 8,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          fg: t().textSecondary,
          fontSize: 11,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Close actions"
          text="Close actions"
          variant="ghost"
          size="small"
          onClick={() => open.set(null)}
        />
        <Text style={stateStyle}>
          {() => "swipe: " + (open.get() || "closed") + " / last: " + last.get()}
        </Text>
      </Row>
    </Column>
  );
});
