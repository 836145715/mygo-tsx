import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessVirtualList } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const ITEMS = Array.from({ length: 500 }, (_, i) => "Row " + (i + 1) + " · virtual item");

export default defineControlPage({
  summary: "Render only the rows inside a bounded viewport for large lists.",
  code: [
    'import { HeadlessVirtualList } from "mygoui-tsx";',
    "",
    '<HeadlessVirtualList items={rows} itemHeight={32} viewportHeight={160} label="Virtual list" />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<any[]>", defaultValue: "—", description: "Full data source; only the visible window plus overscan mounts." },
    { name: "itemHeight", type: "number | ((item, index) => number)", defaultValue: "32", description: "Fixed height or per-item height resolver." },
    { name: "viewportHeight / overscan", type: "number", defaultValue: "240 / 2", description: "Visible height and extra rows above/below." },
    { name: "scrollOffset / onScrollOffsetChange", type: "Reactive<number>", defaultValue: "uncontrolled", description: "Controlled window offset synced with native ScrollView scrollOffset metrics, wheel, Arrow/Page/Home/End and FollowEnd." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Scroll the window by one row height." },
    { keys: "Page Up / Down", description: "Scroll the window by one viewport." },
    { keys: "Home / End", description: "Jump to the start or end of the list." },
  ],
  accessibility: "The list is a named role=list with status empty state; rows stay bounded while the full extent is preserved by spacers.",
  related: ["Virtual Grid", "Scroll Area", "Virtual list (UIArc)"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const offset = signal(0);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <HeadlessVirtualList
        label="Virtual list"
        items={ITEMS}
        itemHeight={32}
        viewportHeight={160}
        overscan={1}
        scrollOffset={offset}
        onScrollOffsetChange={(v) => offset.set(v)}
        style={{ w: "fill", minW: 0 }}
        viewportStyle={() => ({
          w: "fill",
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
        })}
        rowStyle={() => ({
          px: 10,
          borderWidth: 0,
          bg: t().surface,
          hover: { bg: t().surfaceHover },
        })}
        itemStyle={() => ({ fg: t().foreground, fontSize: 13, noWrap: true })}
      />
      <Text style={stateStyle}>{() => "virtual-list offset: " + offset.get()}</Text>
    </Column>
  );
});
