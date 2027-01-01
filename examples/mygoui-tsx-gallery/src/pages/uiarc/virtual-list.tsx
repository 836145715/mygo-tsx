import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { UIArcBadge, UIArcButton, UIArcVirtualList } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const ITEMS = Array.from({ length: 10000 }, (_, i) => i + 1);
const BADGES = ["Ready", "Synced", "Active"];

export default defineControlPage({
  summary: "Bordered 10,000-row virtualized list with subtle dividers, smooth selection, and programmatic scroll-to.",
  code: [
    'import { UIArcVirtualList } from "mygoui-tsx";',
    "",
    "<UIArcVirtualList",
    "  items={items}",
    '  label="Virtual rows"',
    "  viewportHeight={248}",
    "  scrollOffset={offset}",
    "  onScrollOffsetChange={(v) => offset.set(v)}",
    '  rowLabel={(idx) => "Deployment #" + String(idx).padStart(5, "0")}',
    "/>",
  ].join("\n"),
  api: [
    { name: "items / itemHeight", type: "Reactive<any[]> / number", defaultValue: "— / 32", description: "Fixed virtual row height in DIPs (40px reference rows)." },
    { name: "viewportHeight / overscan", type: "number", defaultValue: "240 / 2", description: "Visible height and extra rows. Window follows native ScrollView scrollOffset metrics, wheel, controlled offset and keys." },
    { name: "scrollOffset / onScrollOffsetChange", type: "Reactive<number> / (offset) => void", defaultValue: "uncontrolled", description: "Controlled offset enabling programmatic scroll-to-row and scroll-to-end." },
    { name: "selected / onSelectionChange", type: "Reactive<any> / (item, index) => void", defaultValue: "uncontrolled", description: "Selected row identity and selection callback; rows expose selected/focusable accessibility state." },
    { name: "rowLabel / onRowClick", type: "function", defaultValue: "—", description: "Accessible row name and row activation callback." },
  ],
  keyboard: [
    { keys: "Arrow Up / Down", description: "Move row selection and scroll into view." },
    { keys: "Page Up / Down", description: "Scroll by one viewport." },
    { keys: "Home / End", description: "Jump to list boundaries." },
  ],
  accessibility: "Named role=list with focusable labelled listitem rows exposing aria-selected; only rows intersecting the viewport are mounted.",
  related: ["Virtual Grid", "Data Table", "Scroll Area"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  const offset = signal(0);
  const selected = signal(1);
  return (
    <Column style={{ w: "fill", gap: 10, align: "start" }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, wrap: true }}>
        <UIArcButton label="Jump to top" text="Jump to top" variant="secondary" size="small" onClick={() => offset.set(0)} />
        <UIArcButton label="Jump to #5000" text="Jump to #5000" variant="secondary" size="small" onClick={() => offset.set(4999 * 40)} />
        <UIArcButton label="Jump to end" text="Jump to end" variant="secondary" size="small" onClick={() => offset.set(9999 * 40)} />
      </Row>
      <UIArcVirtualList
        label="Virtual rows"
        items={ITEMS}
        itemHeight={40}
        viewportHeight={260}
        overscan={2}
        scrollOffset={offset}
        onScrollOffsetChange={(v) => offset.set(v)}
        selected={selected}
        onSelectionChange={(idx: number) => selected.set(idx)}
        rowLabel={(idx: number) => "Deployment #" + String(idx).padStart(5, "0")}
        rowStyle={(idx: number) => (): import("@mygo-tsx/core").StyleSpec => ({
          bg: selected.get() === idx ? t().surfaceMuted : "#00000000",
          hover: { bg: t().surfaceMuted },
        })}
        renderItem={(idx: number) => (
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
            <Text
              style={(): import("@mygo-tsx/core").StyleSpec => ({
                fg: t().foreground,
                fontSize: 14,
                fontFeatures: "tnum",
                noWrap: true,
              })}
            >
              {"Deployment #" + String(idx).padStart(5, "0")}
            </Text>
            <UIArcBadge text={BADGES[idx % 3]} tone="neutral" size="small" />
          </Row>
        )}
        style={{ w: "fill" }}
      />
    </Column>
  );
});
