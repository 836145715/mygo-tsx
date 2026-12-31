import { Column, Input, Row, Show, Text, signal } from "@mygo-tsx/core";
import { HeadlessVirtualGrid, UIArcButton, UIArcTreeView, type TreeNode } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

interface FileItem {
  id: string;
  name: string;
  kind: "Design" | "Code" | "Doc";
  size: string;
  folder: string;
}

const FILES: FileItem[] = Array.from({ length: 160 }, (_, i) => {
  const n = i + 1;
  const kind = (["Design", "Code", "Doc"] as const)[i % 3];
  const ext = kind === "Design" ? ".fig" : kind === "Code" ? ".tsx" : ".md";
  return {
    id: "f" + n,
    name: "asset-" + String(n).padStart(3, "0") + ext,
    kind,
    size: 12 + ((i * 37) % 180) + " KB",
    folder: i % 3 === 0 ? "design" : i % 3 === 1 ? "src" : "docs",
  };
});

const FOLDERS: TreeNode[] = [
  {
    id: "workspace",
    label: "Workspace",
    children: [
      { id: "design", label: "design" },
      { id: "src", label: "src" },
      { id: "docs", label: "docs" },
    ],
  },
];

export default defineControlPage({
  summary: "Workspace file grid with folder tree, shared selection, Grid/List density, F2 rename, and QuickPreview.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessVirtualGrid } from "mygoui-tsx";',
    "",
    '<HeadlessVirtualGrid items={files} columns={4} rowHeight={96} viewportHeight={288} label="Workspace files" />',
  ].join("\n"),
  api: [
    { name: "items / columns / rowHeight", type: "Reactive<any[]> / number / number", defaultValue: "— / 3 / 84", description: "Flat item array laid out row-major with fixed row geometry." },
    { name: "viewportHeight / overscan", type: "number", defaultValue: "260 / 1", description: "Visible height and extra rows. Window follows native ScrollView scrollOffset metrics, wheel, controlled offset and keys; pointer drag paints a box-selection overlay." },
    { name: "renderItem / onKeyDown", type: "functions", defaultValue: "—", description: "Custom tile renderer and extra key handling after paging keys (F2 rename, Ctrl+A)." },
    { name: "scrollOffset / onScrollOffsetChange", type: "Reactive<number>", defaultValue: "uncontrolled", description: "Controlled offset for programmatic paging." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Scroll by one row height." },
    { keys: "Page Up / Down", description: "Scroll by one viewport." },
    { keys: "F2", description: "Rename the single selected file." },
    { keys: "Ctrl / Cmd + A", description: "Select all files." },
  ],
  accessibility: "Role=grid with named cells; selection and QuickPreview stay synchronized across Grid/List density switches.",
  related: ["Virtual List", "Box Select", "Tree View"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const files = signal<FileItem[]>(FILES);
  const offset = signal(0);
  const folder = signal("workspace");
  const selected = signal<string[]>(["f1"]);
  const view = signal<"grid" | "list">("grid");
  const editing = signal(false);
  const draft = signal("");
  const visibleFiles = () => {
    const f = folder.get();
    return f === "workspace" ? files.get() : files.get().filter((item) => item.folder === f);
  };
  const commitRename = () => {
    const ids = selected.get();
    if (ids.length !== 1) {
      editing.set(false);
      return;
    }
    const nextName = draft.get().trim();
    if (nextName === "") {
      editing.set(false);
      return;
    }
    files.set(files.get().map((item) => (item.id === ids[0] ? { ...item, name: nextName } : item)));
    editing.set(false);
  };
  const toggleSelect = (item: FileItem, event: any) => {
    const mods = Array.isArray(event?.mods) ? event.mods.map(String) : [];
    const additive = mods.includes("ctrl") || mods.includes("super") || mods.includes("shift");
    const cur = selected.get();
    if (additive) {
      selected.set(cur.includes(item.id) ? cur.filter((id) => id !== item.id) : [...cur, item.id]);
    } else {
      selected.set([item.id]);
    }
  };
  const treeSelected = () => folder.get();
  const onGridKey = (e: any): boolean | void => {
    const key = String(e.key || "");
    const mods = Array.isArray(e.mods) ? e.mods.map(String) : [];
    if (key === "f2") {
      const ids = selected.get();
      const target = files.get().find((f) => f.id === ids[0]);
      if (ids.length === 1 && target && !editing.get()) {
        draft.set(target.name);
        editing.set(true);
        return true;
      }
      return false;
    }
    if (key === "a" && (mods.includes("ctrl") || mods.includes("super"))) {
      selected.set(visibleFiles().map((item) => item.id));
      return true;
    }
    return false;
  };
  const renderListRow = (item: FileItem): unknown => {
    const isSelected = (): boolean => selected.get().includes(item.id);
    return (
      <Row
        role="button"
        label={item.name}
        onClick={(e: any) => toggleSelect(item, e)}
        style={(): import("@mygo-tsx/core").StyleSpec => ({
          direction: "horizontal",
          align: "center",
          justify: "spaceBetween",
          w: "fill",
          minW: 0,
          h: "fill",
          px: 10,
          gap: 8,
          radius: 8,
          borderWidth: 1,
          borderColor: isSelected() ? t().accent : "#00000000",
          bg: isSelected() ? t().accentSubtle : "#00000000",
          cursor: "pointer",
          hover: { bg: isSelected() ? t().accentSubtle : t().surfaceMuted },
        })}
      >
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().foreground, fontSize: 13, noWrap: true })}>{item.name}</Text>
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>{item.kind + " · " + item.size}</Text>
      </Row>
    );
  };
  const renderGridTile = (item: FileItem): unknown => {
    const isSelected = (): boolean => selected.get().includes(item.id);
    return (
      <Row
        role="button"
        label={item.name}
        onClick={(e: any) => toggleSelect(item, e)}
        style={(): import("@mygo-tsx/core").StyleSpec => ({
          direction: "vertical",
          align: "start",
          justify: "center",
          w: "fill",
          minW: 0,
          h: "fill",
          minH: 0,
          p: 8,
          px: 10,
          gap: 3,
          radius: 10,
          borderWidth: 1,
          borderColor: isSelected() ? t().accent : t().border,
          bg: isSelected() ? t().accentSubtle : t().surfaceMuted,
          cursor: "pointer",
          hover: { borderColor: isSelected() ? t().accent : t().borderStrong },
        })}
      >
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>{item.kind}</Text>
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>{item.name}</Text>
        <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textSecondary, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>{item.size}</Text>
      </Row>
    );
  };
  return (
    <Column style={{ w: "fill", maxW: 820, gap: 10, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 12 }}>
        <Column style={{ w: 160, minW: 140, gap: 8, shrink: 0 }}>
          <UIArcTreeView
            label="Folders"
            items={FOLDERS}
            defaultExpanded={["workspace"]}
            selected={treeSelected}
            onSelectionChange={(id) => {
              folder.set(id);
              offset.set(0);
            }}
            style={{ w: "fill" }}
          />
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 8 }}>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, wrap: true }}>
            <UIArcButton
              label="Grid view"
              text="Grid"
              variant="secondary"
              size="small"
              onClick={() => view.set("grid")}
            />
            <UIArcButton
              label="List view"
              text="List"
              variant="secondary"
              size="small"
              onClick={() => view.set("list")}
            />
            <UIArcButton
              label="Rename selected"
              text="Rename"
              variant="secondary"
              size="small"
              disabled={() => selected.get().length !== 1}
              onClick={() => {
                const ids = selected.get();
                const target = files.get().find((f) => f.id === ids[0]);
                if (target) {
                  draft.set(target.name);
                  editing.set(true);
                }
              }}
            />
            <Text style={stateStyle}>
              {() => (view.get() === "grid" ? "grid · 3 columns" : "list · 1 column") + " · " + selected.get().length + " selected"}
            </Text>
          </Row>
          <Row
            style={(): import("@mygo-tsx/core").StyleSpec => ({
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "center",
              gap: 10,
              p: 10,
              px: 12,
              radius: 12,
              borderWidth: 1,
              borderColor: t().borderSubtle,
              bg: t().surface,
            })}
          >
            <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>QuickPreview</Text>
            <QuickPreview files={files} selected={selected} t={t} />
          </Row>
          <Show when={editing}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8 }}>
              <Input
                label="Rename file"
                value={draft}
                onChange={(e: any) => draft.set(e.value === undefined ? "" : String(e.value))}
                onSubmit={() => commitRename()}
                style={(): import("@mygo-tsx/core").StyleSpec => ({
                  w: 240,
                  h: 34,
                  minH: 34,
                  px: 10,
                  radius: 10,
                  borderWidth: 1,
                  borderColor: t().foreground,
                  bg: t().surface,
                  fg: t().foreground,
                  fontSize: 13,
                })}
              />
              <UIArcButton label="Save rename" text="Save" variant="primary" size="small" onClick={commitRename} />
            </Row>
          </Show>
          <Show
            when={() => view.get() === "grid"}
            fallback={
              <HeadlessVirtualGrid
                label="Workspace files"
                items={() => visibleFiles()}
                columns={1}
                rowHeight={44}
                viewportHeight={288}
                overscan={2}
                gap={4}
                scrollOffset={offset}
                onScrollOffsetChange={(v) => offset.set(v)}
                boxSelect
                selected={selected}
                onSelectionChange={(keys) => selected.set(keys)}
                onKeyDown={(e: any) => onGridKey(e)}
                style={{ w: "fill", minW: 0 }}
                viewportStyle={(): import("@mygo-tsx/core").StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  radius: 16,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surface,
                  p: 6,
                  overflow: "clip",
                })}
                itemStyle={(): import("@mygo-tsx/core").StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  h: "fill",
                  minH: 0,
                  bg: "#00000000",
                })}
                renderItem={(item: FileItem) => renderListRow(item)}
              />
            }
          >
            <HeadlessVirtualGrid
              label="Workspace files"
              items={() => visibleFiles()}
              columns={3}
              rowHeight={96}
              viewportHeight={288}
              overscan={1}
              gap={6}
              scrollOffset={offset}
              onScrollOffsetChange={(v) => offset.set(v)}
              boxSelect
              selected={selected}
              onSelectionChange={(keys) => selected.set(keys)}
              onKeyDown={(e: any) => onGridKey(e)}
              style={{ w: "fill", minW: 0 }}
              viewportStyle={(): import("@mygo-tsx/core").StyleSpec => ({
                w: "fill",
                minW: 0,
                radius: 16,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surface,
                p: 6,
                overflow: "clip",
              })}
              itemStyle={(): import("@mygo-tsx/core").StyleSpec => ({
                w: "fill",
                minW: 0,
                h: "fill",
                minH: 0,
                bg: "#00000000",
              })}
              renderItem={(item: FileItem) => renderGridTile(item)}
            />
          </Show>
        </Column>
      </Row>
      <Text style={stateStyle}>{() => "virtual-grid offset: " + offset.get()}</Text>
    </Column>
  );
});

function QuickPreview(props: {
  files: { get: () => FileItem[] };
  selected: { get: () => string[] };
  t: () => any;
}): unknown {
  const item = () => {
    const ids = props.selected.get();
    if (ids.length !== 1) return null;
    return props.files.get().find((f) => f.id === ids[0]) || null;
  };
  return (
    <Column style={(): import("@mygo-tsx/core").StyleSpec => ({ gap: 4, w: "fill", minW: 0 })}>
      <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: props.t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
        {() => (item() ? item()!.name : props.selected.get().length + " files selected")}
      </Text>
      <Text style={(): import("@mygo-tsx/core").StyleSpec => ({ fg: props.t().textSecondary, fontSize: 12, noWrap: true })}>
        {() => (item() ? item()!.kind + " · " + item()!.size + " · " + item()!.folder : "Select a single file to preview")}
      </Text>
    </Column>
  );
}
