import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcDialog, UIArcInput } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Open a modal surface with a backdrop and focus management.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcButton, UIArcDialog, UIArcInput } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    'const project = signal("Northwind");',
    "",
    '<UIArcDialog triggerLabel="Rename project" title="Rename project" open={open}>',
    '  <UIArcInput label="Project name" value={project} />',
    "</UIArcDialog>",
  ].join("\n"),
  api: [
    { name: "open / defaultOpen", type: "Reactive<boolean> / boolean", defaultValue: "false", description: "Controls dialog visibility." },
    { name: "title / description", type: "Reactive<string>", defaultValue: "—", description: "Heading and supporting copy inside the panel." },
    { name: "triggerLabel", type: "Reactive<string>", defaultValue: "—", description: "Optional button that opens the dialog." },
    { name: "showClose / closeLabel", type: "boolean / Reactive<string>", defaultValue: "true / Close", description: "Explicit close action inside the panel." },
    { name: "onOpenChange", type: "(open: boolean) => void", defaultValue: "—", description: "Reports open, Escape, backdrop and close changes." },
  ],
  keyboard: [
    { keys: "Escape", description: "Dismiss the dialog." },
    { keys: "Tab / Shift+Tab", description: "Cycle focus inside the dialog panel." },
    { keys: "Enter / Space", description: "Activate the focused action." },
  ],
  accessibility: "The Overlay modal layer exposes role=dialog named by the title, traps focus and restores focus; the SurfaceRaised w440 r24 panel uses structured header/body/footer anatomy, scrim .42/.56 and a 32px X close button.",
  related: ["Alert Dialog", "Drawer", "Popover"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(false);
  const project = signal("Northwind");
  const draft = signal("Northwind");
  return (
    <Column style={{ w: "fill", maxW: 420, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true }}>
        <Text style={{ noWrap: true, singleLine: true, maxW: 228, fontWeight: 500 }}>{project}</Text>
        <UIArcButton
          label="Rename project"
          text="Rename project"
          variant="secondary"
          size="small"
          onClick={() => {
            draft.set(project.get());
            open.set(true);
          }}
        />
      </Row>
      <UIArcDialog
        title="Rename project"
        open={open}
        onOpenChange={(next: boolean) => open.set(next)}
        actions={
          <>
            <UIArcButton
              label="Cancel"
              text="Cancel"
              variant="secondary"
              size="small"
              onClick={() => open.set(false)}
            />
            <UIArcButton
              label="Save"
              text="Save"
              variant="primary"
              size="small"
              disabled={() => draft.get().trim() === ""}
              onClick={() => {
                project.set(draft.get().trim());
                open.set(false);
              }}
            />
          </>
        }
      >
        <UIArcInput label="Project name" value={draft} />
      </UIArcDialog>
      <Text style={stateStyle}>
        {() => "dialog: " + (open.get() ? "open" : "closed") + " / project: " + project.get()}
      </Text>
    </Column>
  );
});
