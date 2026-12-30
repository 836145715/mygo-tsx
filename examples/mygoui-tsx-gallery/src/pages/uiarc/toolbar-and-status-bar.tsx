import { Column, Text, signal } from "@mygo-tsx/core";
import {
  UIArcButton,
  UIArcStatusBar,
  UIArcToolbarBar,
  type StatusBarItem,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

export default defineControlPage({
  summary: "Frame commands in a desktop toolbar above a tonal status bar with live state segments.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { UIArcToolbarBar, UIArcStatusBar, UIArcButton } from "mygoui-tsx";',
    "",
    'const status = signal("Ready");',
    "",
    '<UIArcToolbarBar leading={<UIArcButton label="Save" text="Save" onClick={save} />} />',
    '<UIArcStatusBar items={[{ id: "state", label: status.get(), tone: "accent" }]} />',
  ].join("\n"),
  api: [
    { name: "UIArcToolbarBar leading/trailing", type: "unknown", defaultValue: "—", description: "Command slots around the wrapped action area." },
    { name: "UIArcToolbarBar children", type: "unknown", defaultValue: "—", description: "Main toolbar content." },
    { name: "UIArcStatusBar items", type: "Reactive<StatusBarItem[]>", defaultValue: "[]", description: "Status segments with tone (neutral, accent, success, warning, danger)." },
    { name: "UIArcStatusBar label/leading/trailing", type: "Reactive<string> / unknown", defaultValue: '"Status bar" / —', description: "Status region name and edge slots." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across toolbar commands." },
    { keys: "Enter / Space", description: "Activate the focused toolbar button." },
  ],
  accessibility: "The toolbar is a named role=toolbar region with wrapped commands; the status bar is a named role=status strip whose segments combine a tonal dot and text label.",
  related: ["Toolbar", "Scaffold", "Blocks & Chrome"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const status = signal("Ready");
  const saves = signal(0);
  const statusItems = (): StatusBarItem[] => [
    { id: "branch", label: "main", tone: "accent" },
    { id: "state", label: status.get(), tone: "success" },
    { id: "saves", label: saves.get() + " saves", tone: "neutral" },
  ];
  return (
    <Column style={{ w: "fill", maxW: 600, gap: 10, align: "start" }}>
      <UIArcToolbarBar
        label="Workspace commands"
        leading={
          <UIArcButton
            label="Save workspace"
            text="Save"
            variant="primary"
            size="small"
            onClick={() => {
              saves.set(saves.get() + 1);
              status.set("Saved");
            }}
          />
        }
        trailing={
          <UIArcButton
            label="Refresh preview"
            text="Refresh"
            variant="ghost"
            size="small"
            onClick={() => status.set("Refreshed")}
          />
        }
      >
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
          {() => "Status: " + status.get()}
        </Text>
      </UIArcToolbarBar>
      <UIArcStatusBar label="Editor status" items={statusItems} />
      <Text style={stateStyle}>{() => "toolbar: " + status.get() + " / " + saves.get() + " saves"}</Text>
    </Column>
  );
});
