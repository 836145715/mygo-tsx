import { Column, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcEmptyState, UIArcResult } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Guide users when content is absent or an operation completes.",
  code: [
    'import { UIArcEmptyState, UIArcResult } from "mygoui-tsx";',
    "",
    '<UIArcEmptyState icon="Search" title="No projects" description="Create one to get started." />',
    '<UIArcResult status="success" title="Deployment complete" />',
  ].join("\n"),
  api: [
    { name: "icon / title / description", type: "UIArcIconName / Reactive<string>", defaultValue: "Search", description: "Empty-state illustration and copy." },
    { name: "status", type: '"success" | "info" | "warning" | "error"', defaultValue: "info", description: "Result tone and icon." },
    { name: "action / extra", type: "unknown", defaultValue: "—", description: "Slot for follow-up actions." },
  ],
  keyboard: [{ keys: "Tab", description: "Slotted action buttons receive normal keyboard focus." }],
  accessibility: "Empty states render as named groups; results expose role=status for completion announcements.",
  related: ["Skeleton & Loading", "Alert", "Card & Surface"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const mode = signal<"empty" | "success">("empty");
  return (
    <Column style={{ w: "fill", maxW: 440, gap: 12, align: "start" }}>
      <Show when={() => mode.get() === "empty"}>
        <UIArcEmptyState
          icon="Search"
          title="No projects found"
          description="Create a project or adjust your filters to see results."
          action={<UIArcButton label="Create project" text="Create project" variant="secondary" size="small" onClick={() => mode.set("success")} />}
        />
      </Show>
      <Show when={() => mode.get() === "success"}>
        <UIArcResult
          status="success"
          title="Project created"
          description="Your workspace is ready for the first deployment."
          extra={<UIArcButton label="View empty state" text="View empty state" variant="secondary" size="small" onClick={() => mode.set("empty")} />}
        />
      </Show>
      <Text style={stateStyle}>{() => "view: " + mode.get()}</Text>
    </Column>
  );
});
