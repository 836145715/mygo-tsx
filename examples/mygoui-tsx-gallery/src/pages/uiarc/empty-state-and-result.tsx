import { Column } from "@mygo-tsx/core";
import { UIArcButton, UIArcEmptyState, UIArcResult } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "Centered EmptyState placeholder and full Result card for completed, warning, or error outcomes.",
  code: [
    'import { UIArcEmptyState } from "mygoui-tsx";',
    "",
    '<UIArcEmptyState title="No deployments yet"',
    '  description="Push a commit or create your first service." />',
  ].join("\n"),
  api: [
    { name: "EmptyState", type: "func(Title, NoticeOptions)", defaultValue: "—", description: "48x48 icon container + title + description + action slot" },
    { name: "Result", type: "func(ResultOptions)", defaultValue: "—", description: "Structured outcome card with Actions and Content" },
  ],
  keyboard: [{ keys: "Tab", description: "Slotted action buttons receive normal keyboard focus." }],
  accessibility: "Empty states and results render as named groups with their title as the label.",
  related: ["Skeleton & Loading", "Alert", "Card & Surface"],
}, (_props: ControlPreviewProps): unknown => {
  return (
    <Column style={{ w: "fill", maxW: 520, gap: 16, align: "start" }}>
      <UIArcEmptyState
        title="No matching services"
        description="Clear active filters or create a new deployment target."
        action={
          <UIArcButton
            label="Clear filters"
            text="Clear filters"
            variant="secondary"
            size="small"
          />
        }
      />
      <UIArcResult
        status="success"
        title="Workspace ready"
        description="All 4 health checks passed and routing is live."
        actions={
          <UIArcButton label="Open dashboard" text="Open dashboard" size="small" />
        }
      />
    </Column>
  );
});
