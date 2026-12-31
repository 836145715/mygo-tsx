import { Box, ButtonBase, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import {
  HeadlessVirtualGrid,
  HeadlessVirtualList,
  UIArcIcon,
  UIArcTreeView,
  alpha,
  type TreeNode,
} from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

interface Entry {
  id: string;
  parent: string;
  name: string;
  folder: boolean;
  text?: string;
}

const ENTRIES: Entry[] = [
  { id: "studio", parent: "", name: "Studio", folder: true },
  { id: "notes", parent: "studio", name: "Notes", folder: true },
  { id: "design", parent: "studio", name: "Design", folder: true },
  { id: "brief", parent: "studio", name: "Brief.txt", folder: false, text: "Build a travel journal." },
  { id: "route", parent: "studio", name: "Route.txt", folder: false, text: "Follow the coast to the lighthouse." },
  { id: "plan", parent: "notes", name: "Plan.txt", folder: false, text: "Sketch the map first." },
  { id: "ideas", parent: "notes", name: "Ideas.txt", folder: false, text: "Collect field recordings." },
  { id: "colors", parent: "design", name: "Colors.txt", folder: false, text: "Indigo, clay and sand." },
  { id: "type", parent: "design", name: "Type.txt", folder: false, text: "Use a serif for headings." },
];

const TREE: TreeNode[] = [
  {
    id: "studio",
    label: "Studio",
    children: [
      { id: "notes", label: "Notes" },
      { id: "design", label: "Design" },
    ],
  },
];

export default defineControlPage({
  summary: "Switch between grid and list views, rename a file or drag it into a folder.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessNavigationSplitView, HeadlessVirtualGrid } from "mygoui-tsx";',
    "",
    "const folder = signal(root);",
    "const grid = signal(true);",
    "",
    "<HeadlessVirtualGrid items={items} getKey={(f) => f.id} renderItem={render} label=\"Workspace files\" />",
  ].join("\n"),
  api: [
    { name: "items", type: "ui.ListValue[T]", defaultValue: "—", description: "Supply the current folder contents." },
    { name: "key", type: "func(T) K", defaultValue: "—", description: "Use a stable identity that survives renaming and moving. This example uses entry pointers." },
    { name: "cell", type: "func(T, ui.ListRow)", defaultValue: "—", description: "Render each visible item." },
    { name: "options", type: "headless.CollectionOptions[T, K]", defaultValue: "—", description: "Provide Label, ItemLabel and an optional Multiple model." },
    { name: "CellSize", type: "(minWidth, height float32)", defaultValue: "120, 120", description: "Fit as many columns as the viewport allows." },
  ],
  keyboard: [
    { keys: "Arrow keys", description: "Move between files and folders." },
    { keys: "Enter", description: "Activate the selected item." },
    { keys: "Space", description: "Preview a file." },
    { keys: "F2", description: "Rename the selection." },
  ],
  accessibility: "ItemLabel gives each file an accessible name. Select binds its key and OnActivate handles Enter and double-click.",
  related: ["Virtual list (UIArc)", "Tree view (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const folder = signal("studio");
  const selected = signal<string[]>([]);
  const view = signal<"grid" | "list">("grid");
  const entries = (): Entry[] => ENTRIES.filter((e) => e.parent === folder.get());
  const selectedEntry = (): Entry | undefined => {
    const ids = selected.get();
    return ids.length === 1 ? ENTRIES.find((e) => e.id === ids[0]) : undefined;
  };
  const toggle = (entry: Entry) => {
    const ids = selected.get();
    selected.set(ids.includes(entry.id) ? ids.filter((id) => id !== entry.id) : [entry.id]);
  };
  const open = () => {
    const entry = selectedEntry();
    if (!entry) return;
    if (entry.folder) {
      folder.set(entry.id);
      selected.set([]);
    }
  };
  const toolStyle = (active: boolean) => (): import("@mygo-tsx/core").StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: 32,
    h: 32,
    minW: 32,
    minH: 32,
    px: 0,
    py: 0,
    radius: 8,
    bg: active ? alpha(t().accent, 0.22) : "#00000000",
    fg: active ? t().foreground : t().textSecondary,
    cursor: "pointer",
    hover: { bg: t().surfaceHover },
  });
  const footerButton = (): import("@mygo-tsx/core").StyleSpec => ({
    direction: "horizontal",
    align: "center",
    justify: "center",
    px: 12,
    py: 7,
    radius: 8,
    bg: t().surface,
    fg: t().foreground,
    fontSize: 13,
    cursor: "pointer",
    hover: { bg: t().surfaceHover },
    disabled: { opacity: 0.4 },
  });
  const renderTile = (entry: Entry): unknown => {
    const isSelected = (): boolean => selected.get().includes(entry.id);
    return (
      <Column
        role="button"
        label={entry.name}
        onClick={() => toggle(entry)}
        style={() => ({
          w: "fill",
          h: "fill",
          minW: 0,
          minH: 0,
          px: 8,
          gap: 6,
          radius: 9,
          align: "center",
          justify: "center",
          bg: isSelected() ? alpha(t().accent, 0.16) : "#00000000",
          cursor: "pointer",
          hover: { bg: isSelected() ? alpha(t().accent, 0.16) : t().surfaceHover },
        })}
      >
        <UIArcIcon
          name={entry.folder ? "Folder" : "FileText"}
          size={26}
          tone={entry.folder ? "accent" : "muted"}
          accessHidden
        />
        <Text style={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}>{entry.name}</Text>
      </Column>
    );
  };
  const renderRow = (entry: Entry): unknown => {
    const isSelected = (): boolean => selected.get().includes(entry.id);
    return (
      <Row
        role="button"
        label={entry.name}
        onClick={() => toggle(entry)}
        style={() => ({
          direction: "horizontal",
          align: "center",
          gap: 6,
          w: "fill",
          minW: 0,
          h: "fill",
          minH: 0,
          px: 8,
          radius: 9,
          bg: isSelected() ? alpha(t().accent, 0.16) : "#00000000",
          cursor: "pointer",
          hover: { bg: isSelected() ? alpha(t().accent, 0.16) : t().surfaceHover },
        })}
      >
        <UIArcIcon
          name={entry.folder ? "Folder" : "FileText"}
          size={18}
          tone={entry.folder ? "accent" : "muted"}
          accessHidden
        />
        <Text style={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}>{entry.name}</Text>
      </Row>
    );
  };
  return (
    <Column style={{ w: "fill", gap: 0, align: "start" }}>
      <Row style={{ w: "fill", maxW: 730, h: 236, minH: 236, direction: "horizontal", align: "stretch", gap: 0 }}>
        <Column style={{ w: 150, minW: 150, shrink: 0, h: "fill", p: 6, gap: 0 }}>
          <UIArcTreeView
            label="Folders"
            items={TREE}
            defaultExpanded={["studio"]}
            selected={folder}
            onSelectionChange={(id) => {
              folder.set(id);
              selected.set([]);
            }}
            style={{ w: "fill" }}
          />
        </Column>
        <Box style={() => ({ w: 1, minW: 1, h: "fill", bg: t().borderSubtle, mx: 6 })} />
        <Column style={{ grow: 1, minW: 0, h: "fill", gap: 8, px: 4 }}>
          <Row style={{ direction: "horizontal", align: "center", gap: 4, w: "fill", h: 32, minH: 32 }}>
            <ButtonBase
              label="Up"
              disabled={() => folder.get() === "studio"}
              style={() => ({
                ...toolStyle(false)() as object,
                disabled: { fg: t().textMuted, opacity: 0.5 },
              })}
              onClick={() => {
                if (folder.get() === "studio") return;
                folder.set("studio");
                selected.set([]);
              }}
            >
              <UIArcIcon name="ArrowUp" size={17} tone="inherit" accessHidden />
            </ButtonBase>
            <Text style={() => ({ grow: 1, minW: 0, fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
              {() => ENTRIES.find((e) => e.id === folder.get())?.name || "Studio"}
            </Text>
            <ButtonBase
              label="Grid"
              role="button"
              checked={() => view.get() === "grid"}
              style={toolStyle(view.get() === "grid")}
              onClick={() => view.set("grid")}
            >
              <UIArcIcon name="LayoutGrid" size={17} tone="inherit" accessHidden />
            </ButtonBase>
            <ButtonBase
              label="List"
              role="button"
              checked={() => view.get() === "list"}
              style={toolStyle(view.get() === "list")}
              onClick={() => view.set("list")}
            >
              <UIArcIcon name="List" size={17} tone="inherit" accessHidden />
            </ButtonBase>
          </Row>
          <Show
            when={() => view.get() === "grid"}
            fallback={
              <HeadlessVirtualList
                label="Workspace files"
                items={() => entries()}
                itemHeight={38}
                viewportHeight={152}
                getKey={(item: Entry) => item.id}
                renderItem={(item: Entry) => renderRow(item)}
                style={() => ({ w: "fill", h: 152, minH: 152 })}
                contentStyle={{ gap: 4 }}
              />
            }
          >
            <HeadlessVirtualGrid
              label="Workspace files"
              items={() => entries()}
              columns={4}
              rowHeight={72}
              viewportHeight={152}
              viewportWidth={572}
              gap={4}
              getKey={(item: Entry) => item.id}
              renderItem={(item: Entry) => renderTile(item)}
              style={() => ({ w: "fill", h: 152, minH: 152 })}
              rowStyle={() => ({ w: "fill" })}
            />
          </Show>
          <Row style={{ direction: "horizontal", align: "center", justify: "end", gap: 6, w: "fill", h: 32, minH: 32 }}>
            <ButtonBase
              label="Rename"
              disabled={() => selectedEntry() === undefined}
              style={footerButton}
            >
              <Text style={{ noWrap: true, fontSize: 13 }}>Rename</Text>
            </ButtonBase>
            <ButtonBase
              label="Open"
              disabled={() => selectedEntry() === undefined}
              style={footerButton}
              onClick={open}
            >
              <Text style={{ noWrap: true, fontSize: 13 }}>Open</Text>
            </ButtonBase>
          </Row>
        </Column>
      </Row>
    </Column>
  );
});
