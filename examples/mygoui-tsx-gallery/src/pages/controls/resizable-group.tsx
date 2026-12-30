import { Column, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessResizableGroup, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const ITEMS = [
  { id: "files", label: "Files", content: "3 items" },
  { id: "editor", label: "Editor", content: "App.tsx" },
  { id: "preview", label: "Preview", content: "Live view" },
];

export default defineControlPage({
  summary: "Resize three adjacent panes with draggable, keyboard-accessible separators.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessResizableGroup } from "mygoui-tsx";',
    "",
    "const sizes = signal([160, 160, 160]);",
    "",
    '<HeadlessResizableGroup items={items} sizes={sizes} defaultSizes={[160, 160, 160]} minSize={80} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<ResizableGroupItem[]>", defaultValue: "—", description: "Ordered panes with id, label, content or render hook." },
    { name: "sizes / defaultSizes", type: "Reactive<number[]> / number[]", defaultValue: "160 each", description: "Pane sizes in DIPs; adjusted pairwise by each divider." },
    { name: "minSize / step", type: "number", defaultValue: "80 / 16", description: "Minimum pane size and keyboard resize step." },
    { name: "onSizesChange", type: "(sizes: number[]) => void", defaultValue: "—", description: "Reports resized pane arrays." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Resize the focused separator's adjacent panes (consumed via G25)." },
    { keys: "Home", description: "Restore defaultSizes." },
  ],
  accessibility: "Every boundary is a focusable role=separator named Resize panes; each pane keeps its title text and the group exposes role=group.",
  related: ["Split Pane", "Split pane (UIArc)", "Workspace"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const sizes = signal([160, 160, 160]);
  const paneStyle = (): StyleSpec => ({
    w: "fill",
    minW: 0,
    gap: 4,
    p: 8,
    radius: 10,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surface,
    overflow: "clip",
  });
  const handleStyle = (): StyleSpec => ({
    w: 10,
    minW: 10,
    h: "fill",
    shrink: 0,
    radius: 5,
    bg: t().surfaceHover,
    hover: { bg: t().accentSubtle },
    focused: { bg: t().accentSubtle },
    cursor: "ew-resize",
    align: "center",
    justify: "center",
  });
  return (
    <Column style={{ w: "fill", maxW: 620, gap: 10, align: "start" }}>
      <HeadlessResizableGroup
        items={ITEMS}
        sizes={sizes}
        defaultSizes={[160, 160, 160]}
        minSize={80}
        step={12}
        style={{ w: "fill", h: 170, minH: 170, gap: 4 }}
        paneStyle={paneStyle}
        handleStyle={handleStyle}
        titleStyle={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}
        contentStyle={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}
      />
      <UIArcButton
        label="Reset group widths"
        text="Reset widths"
        variant="ghost"
        size="small"
        onClick={() => sizes.set([160, 160, 160])}
      />
      <Text style={stateStyle}>
        {() => "widths: " + sizes.get().map((n) => Math.round(n)).join("/")}
      </Text>
    </Column>
  );
});
