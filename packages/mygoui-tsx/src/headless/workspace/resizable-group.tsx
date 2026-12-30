import { Box, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { consumeKey } from "../commands/keyboard";

export interface ResizableGroupItem {
  id: string;
  label?: string;
  content?: string;
  render?: () => unknown;
  minSize?: number;
}

export interface HeadlessResizableGroupProps {
  items: Reactive<ResizableGroupItem[]>;
  sizes?: Reactive<number[]>;
  defaultSizes?: number[];
  minSize?: number;
  step?: number;
  orientation?: "horizontal" | "vertical";
  onSizesChange?: (sizes: number[]) => void;
  separatorLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  paneStyle?: StyleSpec | (() => StyleSpec);
  handleStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asItems(raw: unknown): ResizableGroupItem[] {
  return Array.isArray(raw) ? (raw as ResizableGroupItem[]) : [];
}

function normalizeSizes(raw: unknown, count: number, fallback: number[] | undefined, minSize: number): number[] {
  const source = Array.isArray(raw) ? (raw as number[]) : [];
  const result: number[] = [];
  for (let i = 0; i < count; i++) {
    const candidate = Number(source[i] ?? (fallback ? fallback[i] : undefined) ?? 160);
    result.push(Math.max(minSize, Number.isFinite(candidate) ? candidate : 160));
  }
  return result;
}

/**
 * Resizable multi-pane group. Each boundary between adjacent panes is a
 * focusable separator supporting G25 pointer drag (press/move/release) and
 * arrow-key resizing; Home resets the sizes to `defaultSizes`.
 */
export function HeadlessResizableGroup(props: HeadlessResizableGroupProps = {
  items: [],
}): unknown {
  const orientation = props.orientation || "horizontal";
  const minSize = props.minSize ?? 80;
  const step = props.step ?? 16;
  const items = (): ResizableGroupItem[] => asItems(readReactive(props.items, []));
  const initialCount = Math.max(1, items().length);
  const internal = signal<number[]>(
    normalizeSizes(props.defaultSizes, initialCount, props.defaultSizes, minSize)
  );
  const readSizes = (): number[] => {
    const list = items();
    const count = list.length;
    if (props.sizes !== undefined) {
      return normalizeSizes(readReactive(props.sizes, []), count, props.defaultSizes, minSize);
    }
    return normalizeSizes(internal.get(), count, props.defaultSizes, minSize);
  };
  const writeSizes = (next: number[]) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const list = items();
    const normalized = normalizeSizes(next, list.length, props.defaultSizes, minSize);
    if (props.sizes === undefined) {
      internal.set(normalized);
    } else if (isSignalLike<number[]>(props.sizes)) {
      props.sizes.set(normalized);
    }
    if (props.onSizesChange) props.onSizesChange(normalized);
  };

  let draggingIndex = -1;
  let startX = 0;
  let startY = 0;
  let startSizes: number[] = [];

  const pointOf = (event: EventPayload): [number, number] => {
    const wx = Number(event.windowX);
    const wy = Number(event.windowY);
    if (Number.isFinite(wx) && Number.isFinite(wy)) return [wx, wy];
    return [Number(event.x) || 0, Number(event.y) || 0];
  };

  const resizePair = (base: number[], index: number, delta: number): number[] => {
    const list = items();
    const next = [...base];
    if (index < 0 || index >= next.length - 1) return next;
    const leftMin = Math.max(minSize, list[index]?.minSize ?? minSize);
    const rightMin = Math.max(minSize, list[index + 1]?.minSize ?? minSize);
    const total = next[index] + next[index + 1];
    const left = Math.max(leftMin, Math.min(total - rightMin, next[index] + delta));
    next[index] = left;
    next[index + 1] = total - left;
    return next;
  };

  const onHandlePointer = (index: number) => (event: EventPayload) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const kind = String(event.kind || "");
    if (kind === "press") {
      if (event.button !== undefined && Number(event.button) !== 0) return;
      const [px, py] = pointOf(event);
      draggingIndex = index;
      startX = px;
      startY = py;
      startSizes = readSizes();
      return;
    }
    if (kind === "move") {
      if (draggingIndex !== index) return;
      const [px, py] = pointOf(event);
      const delta = orientation === "horizontal" ? px - startX : py - startY;
      writeSizes(resizePair(startSizes, index, delta));
      return;
    }
    if (kind === "release" || kind === "cancel") {
      if (draggingIndex === index) draggingIndex = -1;
    }
  };

  const onHandleKeyDown = (index: number) => (event: EventPayload): boolean | void => {
    if (Boolean(readReactive(props.disabled, false))) return false;
    const key = String(event.key || "").toLowerCase();
    const dec = orientation === "horizontal" ? "left" : "up";
    const inc = orientation === "horizontal" ? "right" : "down";
    if (key === dec || key === inc) {
      consumeKey(event);
      const delta = key === dec ? -step : step;
      writeSizes(resizePair(readSizes(), index, delta));
      return true;
    }
    if (key === "home") {
      consumeKey(event);
      writeSizes(normalizeSizes(props.defaultSizes, items().length, props.defaultSizes, minSize));
      return true;
    }
    return false;
  };

  type Cell = { kind: "pane" | "handle"; id: string; item: ResizableGroupItem; index: number };
  const cells = (): Cell[] => {
    const list = items();
    const result: Cell[] = [];
    list.forEach((item, index) => {
      result.push({ kind: "pane", id: "pane:" + item.id, item, index });
      if (index < list.length - 1) {
        result.push({ kind: "handle", id: "handle:" + item.id, item, index });
      }
    });
    return result;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: orientation === "horizontal" ? "horizontal" : "vertical",
      w: "fill",
      minW: 0,
      minH: 0,
      align: "stretch",
    }),
    props.style
  );
  const paneStyle = (index: number) =>
    mergeStyle(
      (): StyleSpec => {
        const sizes = readSizes();
        const size = sizes[index] ?? 160;
        return orientation === "horizontal"
          ? { w: size, minW: 0, shrink: 0, gap: 4, align: "start" }
          : { h: size, minH: 0, shrink: 0, w: "fill", gap: 4, align: "start" };
      },
      props.paneStyle
    );
  const handleStyle = mergeStyle(
    (): StyleSpec => ({
      w: orientation === "horizontal" ? 6 : "fill",
      minW: orientation === "horizontal" ? 6 : 0,
      h: orientation === "horizontal" ? "fill" : 6,
      minH: orientation === "horizontal" ? 0 : 6,
      shrink: 0,
      radius: 3,
      cursor: orientation === "horizontal" ? "ew-resize" : "ns-resize",
      align: "center",
      justify: "center",
    }),
    props.handleStyle
  );

  const separatorLabel = () =>
    props.separatorLabel !== undefined ? strOf(props.separatorLabel) : "Resize panes";
  return (
    <Row
      role="group"
      label="Resizable group"
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={() => cells()} key={(cell: Cell) => cell.id}>
        {(cell: Cell) =>
          cell.kind === "pane" ? (
            <Column style={paneStyle(cell.index)}>
              <Show when={() => !!cell.item.label}>
                <Text style={props.titleStyle}>{cell.item.label || ""}</Text>
              </Show>
              {cell.item.render ? (
                cell.item.render()
              ) : (
                <Text style={props.contentStyle}>{cell.item.content || ""}</Text>
              )}
            </Column>
          ) : (
            <Box
              role="separator"
              label={separatorLabel}
              orientation={orientation}
              focusable
              style={handleStyle}
              onPointer={onHandlePointer(cell.index)}
              onKeyDown={onHandleKeyDown(cell.index)}
            >
              <Box
                style={{
                  w: orientation === "horizontal" ? 2 : 18,
                  h: orientation === "horizontal" ? 18 : 2,
                  radius: 1,
                }}
              />
            </Box>
          )
        }
      </For>
    </Row>
  );
}
