import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcAccordion, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Expand related sections using a shared selection model.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcAccordion } from "mygoui-tsx";',
    "",
    'const open = signal(["shipping"]);',
    'const items = [{ value: "shipping", title: "Shipping", content: "Ships in 2-3 business days." }];',
    "",
    '<UIArcAccordion label="Order details" items={items} open={open} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<AccordionItem[]>", defaultValue: "—", description: "Sections with value, title, description and content." },
    { name: "open", type: "Reactive<string[]>", defaultValue: "[]", description: "Expanded section values (controlled or signal)." },
    { name: "multiple", type: "boolean", defaultValue: "false", description: "Allow several expanded panels at once." },
    { name: "onChange", type: "(open: string[]) => void", defaultValue: "—", description: "Reports expansion changes." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Expand or collapse the focused section." },
    { keys: "Tab / Shift+Tab", description: "Move between section triggers." },
  ],
  accessibility: "Triggers expose aria-expanded; panels are named regions matching their section title.",
  related: ["Collapsible", "Tabs", "Accordion (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const open = signal(["shipping"]);
  const items = [
    { value: "shipping", title: "Shipping", content: "Orders leave the warehouse in 2-3 business days." },
    {
      value: "returns",
      title: "Returns",
      description: "Changed your mind?",
      content: "Send unused items back within 30 days for a full refund.",
    },
    { value: "warranty", title: "Warranty", content: "Every device includes a two-year limited warranty." },
  ];
  return (
    <Column
      style={() => ({
        w: "fill",
        ...(props.section === "uiarc" ? {} : { maxW: 320 }),
        gap: 10,
        align: "start",
      })}
    >
      <UIArcAccordion
        label="Order details"
        items={items}
        open={open}
        style={{ w: "fill" }}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset accordion"
          text="Reset accordion"
          variant="ghost"
          size="small"
          onClick={() => open.set(["shipping"])}
        />
        <Text style={stateStyle}>{() => "open: " + open.get().join(",")}</Text>
      </Row>
    </Column>
  );
});
