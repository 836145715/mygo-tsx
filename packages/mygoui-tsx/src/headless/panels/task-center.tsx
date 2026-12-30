import { Box, ButtonBase, Column, For, Row, Show, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { consumeKey } from "../commands/keyboard";

export interface TaskItem {
  id?: string;
  title: string;
  description?: string;
  status?: string;
  progress?: number;
}

export interface HeadlessTaskCenterProps {
  tasks: Reactive<TaskItem[]>;
  label?: Reactive<string>;
  title?: Reactive<string>;
  triggerLabel?: Reactive<string>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  placement?: "bottom" | "top";
  align?: "start" | "end";
  offset?: number;
  emptyText?: Reactive<string>;
  showClose?: boolean;
  closeLabel?: Reactive<string>;
  renderTask?: (task: TaskItem) => unknown;
  onOpenChange?: (open: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  itemTitleStyle?: StyleSpec | (() => StyleSpec);
  itemDescriptionStyle?: StyleSpec | (() => StyleSpec);
  itemStatusStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

function asTasks(raw: unknown): TaskItem[] {
  return Array.isArray(raw) ? (raw as TaskItem[]) : [];
}

/**
 * Anchored task/activity center: trigger button with a count hint opens an
 * absolute popover-style panel listing tasks (title/description/status/
 * progress). Escape (consumable G25 key) and outside-press dismissal work
 * through refs and a transparent backdrop; positions use absolute styles.
 */
export function HeadlessTaskCenter(props: HeadlessTaskCenterProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const triggerRef = createRef<NodeHandle>();
  const tasks = (): TaskItem[] => asTasks(readReactive<TaskItem[]>(props.tasks, []));
  const close = () => ctrl.sync(false);
  const onKeyDown = (event: EventPayload): boolean | void => {
    if (String(event.key || "") === "escape" && ctrl.read()) {
      consumeKey(event);
      close();
      triggerRef.current?.focus({ preventScroll: true });
      return true;
    }
    return false;
  };
  const rootStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    return { position: "relative", w: "fit", zIndex: 30, ...(raw as any) };
  };
  const panelStyle = (): StyleSpec => {
    const raw =
      typeof props.panelStyle === "function" ? props.panelStyle() : props.panelStyle || {};
    const gap = props.offset ?? 8;
    const base: StyleSpec = {
      position: "absolute",
      zIndex: 20,
      p: 12,
      gap: 8,
      minW: 260,
      radius: 12,
    };
    if (props.placement === "top") base.bottom = 38 + gap;
    else base.top = 38 + gap;
    if (props.align === "end") base.right = 0;
    else base.left = 0;
    return { ...base, ...(raw as any) };
  };
  const backdropStyle = (): StyleSpec => ({
    position: "absolute",
    top: -1200,
    left: -1200,
    w: 2400,
    h: 2400,
    zIndex: 19,
    bg: "#00000000",
  });
  const triggerLabel = () => {
    if (props.triggerLabel !== undefined) return strOf(props.triggerLabel);
    return "Tasks";
  };
  const panelLabel = () => {
    if (props.title !== undefined) return strOf(props.title);
    if (props.label !== undefined) return strOf(props.label);
    return triggerLabel();
  };
  const closeLabel = () => {
    const s = strOf(props.closeLabel || "");
    return s === "" ? "Close tasks" : s;
  };
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      <Box
        ref={triggerRef}
        label={triggerLabel}
        role="button"
        focusable
        accessExpanded={ctrl.read}
        disabled={props.disabled}
        style={props.triggerStyle}
        onClick={() => {
          if (props.disabled !== undefined && Boolean(readReactive(props.disabled))) return;
          ctrl.sync(!ctrl.read());
        }}
        onKeyDown={(event: EventPayload) => {
          if (String(event.key || "") === "escape" && ctrl.read()) {
            consumeKey(event);
            close();
            return true;
          }
          if (String(event.key || "") === "enter" || String(event.key || "") === "space") {
            consumeKey(event);
            ctrl.sync(!ctrl.read());
            return true;
          }
          return false;
        }}
      >
        <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill" }}>
          <Text style={{ noWrap: true }}>{triggerLabel}</Text>
          <Text style={{ noWrap: true }}>{() => String(tasks().length)}</Text>
        </Row>
      </Box>
      <Show when={ctrl.read}>
        <Box
          label="task-center-backdrop"
          accessHidden
          style={backdropStyle}
          onClick={close}
        />
        <Column
          role="dialog"
          label={panelLabel}
          focusable
          style={panelStyle}
          onKeyDown={onKeyDown}
        >
          <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
            {props.title !== undefined ? (
              <Text style={props.titleStyle}>{() => strOf(props.title)}</Text>
            ) : null}
            {props.showClose ? (
              <ButtonBase
                label={closeLabel}
                role="button"
                style={props.closeStyle}
                onKeyDown={onKeyDown}
                onClick={close}
              >
                <Text style={{ noWrap: true }}>{closeLabel}</Text>
              </ButtonBase>
            ) : null}
          </Row>
          <Show when={() => tasks().length > 0}>
            <Column role="list" label={panelLabel} style={props.listStyle}>
              <For
                each={tasks}
                key={(task: TaskItem, index: number) => task.id ?? task.title + "-" + index}
              >
                {(task: TaskItem) =>
                  props.renderTask ? (
                    <Box role="listitem" label={task.title} style={props.itemStyle}>
                      {props.renderTask(task)}
                    </Box>
                  ) : (
                    <Column role="listitem" label={task.title} style={props.itemStyle}>
                      <Text style={props.itemTitleStyle}>{task.title}</Text>
                      {task.description ? (
                        <Text style={props.itemDescriptionStyle}>{task.description}</Text>
                      ) : null}
                      <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill" }}>
                        {task.status ? (
                          <Text style={props.itemStatusStyle}>{task.status}</Text>
                        ) : null}
                        {task.progress !== undefined ? (
                          <Text style={props.itemStatusStyle}>
                            {String(Math.round(Number(task.progress)) || 0) + "%"}
                          </Text>
                        ) : null}
                      </Row>
                    </Column>
                  )
                }
              </For>
            </Column>
          </Show>
          <Show when={() => tasks().length === 0}>
            <Text style={props.emptyStyle}>
              {() => (props.emptyText === undefined ? "No tasks" : strOf(props.emptyText))}
            </Text>
          </Show>
          {props.children}
        </Column>
      </Show>
    </Column>
  );
}
