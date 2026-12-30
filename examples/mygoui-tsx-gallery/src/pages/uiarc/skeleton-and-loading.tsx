import { Column, Row, signal } from "@mygo-tsx/core";
import { UIArcCard, UIArcLoadingOverlay, UIArcSkeleton, UIArcSwitch } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Animated placeholder blocks (Skeleton) and interaction-blocking LoadingOverlay scrim.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcLoadingOverlay } from "mygoui-tsx";',
    "",
    "const busy = signal(false);",
    "",
    '<UIArcLoadingOverlay loading={busy} label="Refreshing" showLabel>',
    "  {content}",
    "</UIArcLoadingOverlay>",
  ].join("\n"),
  api: [
    { name: "Skeleton", type: "func(...attrs)", defaultValue: "—", description: "Neutral rounded placeholder block" },
    { name: "LoadingOverlay", type: "visible, options, content", defaultValue: "—", description: "Centers spinner and blocks input while visible" },
  ],
  keyboard: [{ keys: "Tab", description: "Loading states are not focusable; the overlay blocks interaction while visible." }],
  accessibility: "The overlay exposes role=status with its label while visible; skeletons are hidden from assistive technology.",
  related: ["Progress circle & Spinner", "Empty state & Result", "Card & Surface"],
}, (_props: ControlPreviewProps): unknown => {
  const busy = signal(false);
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 12, align: "start" }}>
      <UIArcSwitch
        label="Toggle LoadingOverlay"
        checked={busy}
        onChange={(next: boolean) => busy.set(next)}
      />
      <UIArcLoadingOverlay loading={busy} label="Syncing records" showLabel>
        <UIArcCard title="Profile summary">
          <Row style={{ direction: "horizontal", gap: 12, align: "center" }}>
            <UIArcSkeleton width={42} height={42} radius={999} />
            <Column style={{ grow: 1, gap: 8 }}>
              <UIArcSkeleton width={180} height={14} />
              <UIArcSkeleton width={260} height={12} />
            </Column>
          </Row>
        </UIArcCard>
      </UIArcLoadingOverlay>
    </Column>
  );
});
