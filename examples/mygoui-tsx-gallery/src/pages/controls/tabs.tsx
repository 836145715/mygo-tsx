import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTabs } from "mygoui-tsx";
import type { ControlMeta, ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export const tabsMeta: ControlMeta = {
  summary: "Switch panels while preserving their local state.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTabs } from "mygoui-tsx";',
    "",
    'const tab = signal("account");',
    'const tabs = [{ value: "account", label: "Account", content: "Manage profile and email." }];',
    "",
    '<UIArcTabs label="Settings sections" tabs={tabs} value={tab} />',
  ].join("\n"),
  api: [
    { name: "tabs", type: "Reactive<TabItem[]>", defaultValue: "—", description: "Tabs with value, label and panel content." },
    { name: "value", type: "Reactive<string>", defaultValue: "first tab", description: "Selected tab value." },
    { name: "onChange", type: "(value: string) => void", defaultValue: "—", description: "Reports tab selection." },
    { name: "renderPanel", type: "(item) => unknown", defaultValue: "text content", description: "Custom panel content per tab." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move focus between tabs." },
    { keys: "Enter / Space", description: "Select the focused tab." },
  ],
  accessibility: "Tabs have role=tab with selected state; panels have role=tabpanel named by the active tab. Arrow focus does not auto-activate yet (G25).",
  related: ["Accordion", "Document tabs (UIArc)", "Tabs (UIArc)"],
};

export function TabsPreview(props: ControlPreviewProps): unknown {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const tab = signal("account");
  const tabs = [
    { value: "account", label: "Account", content: "Manage profile and email." },
    { value: "billing", label: "Billing", content: "Invoices and payment methods." },
    { value: "security", label: "Security", content: "Passwords and active sessions." },
  ];
  return (
    <Column style={{ w: "fill", maxW: 380, gap: 10, align: "start" }}>
      <UIArcTabs label="Settings sections" tabs={tabs} value={tab} style={{ w: "fill" }} />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset tabs"
          text="Reset tabs"
          variant="ghost"
          size="small"
          onClick={() => tab.set("account")}
        />
        <Text style={stateStyle}>{() => "tab: " + tab.get()}</Text>
      </Row>
    </Column>
  );
}
