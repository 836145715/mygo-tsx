import { Column, Text, signal } from "@mygo-tsx/core";
import { UIArcVirtualList } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS = Array.from({ length: 400 }, (_, i) => "Entry " + (i + 1) + " · styled virtual row");

export default defineControlPage({
  summary: "UIArc styled windowed list with visible scrollbars and bounded rows.",
  code: [
    'import { UIArcVirtualList } from "mygoui-tsx";',
    "",
    '<UIArcVirtualList items={entries} itemHeight={32} viewportHeight={160} />',
  ].join("\n"),
  api: [
    { name: "items", type: "Reactive<any[]>", defaultValue: "—", description: "Large data source rendered through a bounded window." },
    { name: "itemHeight / viewportHeight", type: "number", defaultValue: "32 / 240", description: "Row height and visible viewport height." },
    { name: "scrollOffset / onScrollOffsetChange", type: "Reactive<number>", defaultValue: "uncontrolled", description: "Controlled offset plus Arrow/Page/Home/End keyboard scrolling (native scroll-offset callback is a documented gap)." },
    { name: "keepScrollbars / scrollbar", type: "Reactive<boolean> / ScrollbarStyleSpec", defaultValue: "true", description: "Visible native scrollbars while content overflows." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Scroll by one row." },
    { keys: "Page Up / Down", description: "Scroll by one viewport." },
    { keys: "Home / End", description: "Jump to list boundaries." },
  ],
  accessibility: "Named role=list with themed hover rows and status empty state.",
  related: ["Virtual List", "Virtual Grid", "Scroll Area"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { stateStyle } = previewContext(app);
  const offset = signal(0);
  return (
    <Column style={{ w: "fill", maxW: 360, gap: 8, align: "start" }}>
      <UIArcVirtualList
        label="UIArc virtual list"
        items={ITEMS}
        itemHeight={32}
        viewportHeight={160}
        overscan={1}
        scrollOffset={offset}
        onScrollOffsetChange={(v) => offset.set(v)}
        style={{ w: "fill" }}
      />
      <Text style={stateStyle}>{() => "uiarc-virtual-list offset: " + offset.get()}</Text>
    </Column>
  );
});
