import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcButton, UIArcTabs } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Pill-tray Tabs and minimal TabsUnderline variants following uiarc spacing and focus rules.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcTabs } from "mygoui-tsx";',
    "",
    'const tab = signal("general");',
    'const tabs = [{ value: "general", label: "General", content: "General workspace preferences" }];',
    "",
    '<UIArcTabs label="Settings tabs" tabs={tabs} value={tab} />',
  ].join("\n"),
  api: [
    { name: "tabs", type: "Reactive<TabItem[]>", defaultValue: "—", description: "Tabs with value, label and panel content." },
    { name: "value", type: "Reactive<string>", defaultValue: "first tab", description: "Selected tab value." },
    { name: "onChange", type: "(value: string) => void", defaultValue: "—", description: "Reports tab selection." },
    { name: "renderPanel", type: "(item) => unknown", defaultValue: "text content", description: "Custom panel content per tab." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move between tabs." },
  ],
  accessibility: "Tabs have role=tab with selected state; panels have role=tabpanel named by the active tab.",
  related: ["Accordion", "Document tabs", "Segmented control"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);

  if (props.section === "uiarc") {
    const tab = signal("general");
    const tabs = [
      {
        value: "general",
        label: "General",
        content: "General workspace preferences",
      },
      {
        value: "security",
        label: "Security",
        content: "Two-factor & API access keys",
      },
      {
        value: "billing",
        label: "Billing",
        content: "Invoices and usage billing",
      },
    ];
    return (
      <Column style={{ w: "fill", gap: 12, align: "start" }}>
        <UIArcTabs
          label="Settings tabs"
          tabs={tabs}
          value={tab}
          style={{ w: "fill" }}
          panelStyle={() => ({
            w: "fill",
            minW: 0,
            p: 16,
            radius: 18,
            borderWidth: 1,
            borderColor: t().border,
            bg: t().surface,
          })}
        />
      </Column>
    );
  }

  const tab = signal("account");
  const tabs = [
    { value: "account", label: "Account", content: "Manage profile and email." },
    { value: "billing", label: "Billing", content: "Invoices and payment methods." },
    { value: "security", label: "Security", content: "Passwords and active sessions." },
  ];
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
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
});
