import { Column, Row } from "@mygo-tsx/core";
import { UIArcCopyButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

export default defineControlPage({
  summary: "One-click clipboard trigger that morphs smoothly into a confirmation checkmark and optionally raises a Toast.",
  code: [
    'import { UIArcCopyButton } from "mygoui-tsx";',
    "",
    '<UIArcCopyButton label="Copy install command" text="go get github.com/Cyenoch/mygoui" />',
    '<UIArcCopyButton label="" text="sk_live_mygoui_token" />',
  ].join("\n"),
  api: [
    { name: "label", type: "Reactive<string>", defaultValue: '"Copy"', description: "Idle button text (empty string renders compact icon-only button)." },
    { name: "text", type: "Reactive<string>", defaultValue: "—", description: "Lazy clipboard text evaluated at click time." },
    { name: "success / failure", type: "Reactive<string>", defaultValue: '"Copied" / "Copy failed"', description: "Confirmation and failure copy." },
    { name: "onCopy / onSuccess / onError", type: "callbacks", defaultValue: "—", description: "Observes copy attempts and clipboard result." },
    { name: "resetAfter", type: "number", defaultValue: "2000", description: "Duration before reverting from Copied state." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Write text to clipboard and show confirmation." },
  ],
  accessibility: "The button announces its current label (Copy or Copied) and supports native keyboard activation.",
  related: ["Button", "Action button", "Code block"],
}, (_props: ControlPreviewProps): unknown => {
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcCopyButton
          label="Copy install command"
          text="go get github.com/Cyenoch/mygoui"
        />
        <UIArcCopyButton label="" text="sk_live_mygoui_token" />
      </Row>
    </Column>
  );
});
