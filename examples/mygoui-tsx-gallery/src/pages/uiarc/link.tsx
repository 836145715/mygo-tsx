import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcLink } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Navigate with an inline link-styled action.",
  code: [
    'import { UIArcLink } from "mygoui-tsx";',
    "",
    "<UIArcLink",
    '  text="Read the guide"',
    '  href="https://example.com/guide"',
    "  onActivate={(href) => open(href)}",
    "/>",
  ].join("\n"),
  api: [
    { name: "text", type: "string | number | getter", defaultValue: "—", description: "Visible link copy." },
    { name: "href", type: "string", defaultValue: "—", description: "Destination reported to onActivate." },
    { name: "onActivate", type: "(href: string) => void", defaultValue: "—", description: "Runs when the link is activated." },
    { name: "disabled", type: "Reactive<boolean>", defaultValue: "false", description: "Prevents activation and dims the link." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Activate the focused link." },
  ],
  accessibility: "The element exposes role=link and its text as the accessible name; activation is keyboard reachable.",
  related: ["Button", "Breadcrumb", "Action button"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const visited = signal("(none)");
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 10, align: "start" }}>
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcLink
          text="Read the guide"
          href="https://example.com/guide"
          onActivate={(href) => visited.set(href)}
        />
        <UIArcButton
          label="Reset link"
          text="Reset link"
          variant="ghost"
          size="small"
          onClick={() => visited.set("(none)")}
        />
      </Row>
      <Text style={stateStyle}>{() => "visited: " + visited.get()}</Text>
    </Column>
  );
});
