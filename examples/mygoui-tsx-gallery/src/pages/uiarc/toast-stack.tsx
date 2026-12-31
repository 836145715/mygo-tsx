import { Column, For, Row, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcToast } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "3-card stacked toast deck with hover expansion, swipe dismissal, semantic icons, and inline actions.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcButton, UIArcToast } from "mygoui-tsx";',
    "",
    "const open = signal(false);",
    "",
    '<UIArcButton label="Show stack" text="Show stack" onClick={() => { open.set(false); open.set(true); }} />',
    '<UIArcToast open={open} title="Changes saved" type="success" />',
    '<UIArcToast open={open} title="Sync paused" description="Waiting for a connection." type="warning" />',
    '<UIArcToast open={open} title="Link copied" type="info" />',
  ].join("\n"),
  api: [
    { name: "position", type: "ToastPosition", defaultValue: "ToastBottomRight", description: "Align left, center or right along the top or bottom edge." },
    { name: "items", type: "Reactive<UIArcToastItem[]>", defaultValue: "[]", description: "Controlled toast queue; items accept action, type, description and tone." },
    { name: "visibleCount", type: "number", defaultValue: "3", description: "Maximum number of toasts shown in the window stack." },
    { name: "maxWidth", type: "number", defaultValue: "380", description: "Maximum stack width in DIP." },
  ],
  keyboard: [{ keys: "F6 / Escape", description: "Focus the toast deck or dismiss the active toast." }],
  accessibility: "Toasts render in MyGo's native window layer at the bottom-right; the stack keeps three newest cards, announces title/description as status with a semantic icon, and exposes action and dismiss buttons.",
  related: ["Toast", "Alert", "Notification center"],
}, (_props: ControlPreviewProps): unknown => {
  const stackOpen = signal(false);
  const successOpen = signal(false);
  const successCount = signal(0);
  const errorOpen = signal(false);
  const undoOpen = signal(false);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Show stack"
          text="Show stack"
          variant="primary"
          onClick={() => {
            stackOpen.set(false);
            stackOpen.set(true);
          }}
        />
        <UIArcButton
          label="Show success toast"
          text="Show success toast"
          variant="secondary"
          onClick={() => {
            successCount.set(successCount.get() + 1);
            successOpen.set(true);
          }}
        />
        <UIArcButton
          label="Toast with Undo"
          text="Toast with Undo"
          variant="secondary"
          onClick={() => {
            undoOpen.set(false);
            undoOpen.set(true);
          }}
        />
        <UIArcButton
          label="Error toast"
          text="Error toast"
          variant="danger"
          onClick={() => {
            errorOpen.set(false);
            errorOpen.set(true);
          }}
        />
      </Row>
      <UIArcToast
        open={stackOpen}
        id="changes-saved"
        title="Changes saved"
        type="success"
        timeout={-1}
      />
      <UIArcToast
        open={stackOpen}
        id="sync-paused"
        title="Sync paused"
        description="Waiting for a connection."
        type="warning"
        timeout={-1}
      />
      <UIArcToast
        open={stackOpen}
        id="link-copied"
        title="Link copied"
        type="info"
        timeout={-1}
      />
      <For each={() => (successOpen.get() ? [successCount.get()] : [])} key={(n: number) => String(n)}>
        {(n: number) => (
          <UIArcToast
            open
            id={"deployment-success-" + n}
            title={"Deployment #" + n + " succeeded"}
            type="success"
            timeout={-1}
          />
        )}
      </For>
      <UIArcToast
        open={undoOpen}
        id="archived-branches"
        title="Archived 3 branches"
        type="info"
        timeout={-1}
      />
      <UIArcToast
        open={errorOpen}
        id="connection-timeout"
        title="Connection timed out"
        type="error"
        timeout={-1}
      />
    </Column>
  );
});
