import { ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { resolveStyleSpec } from "../../shared/style";

export type DropZoneStatus = "idle" | "accepted" | "rejected";

export interface HeadlessDropZoneState {
  dragOver: () => boolean;
  hovered: () => boolean;
  files: () => string[];
  rejected: () => string[];
  status: () => DropZoneStatus;
  drop: (names: string[]) => void;
  browse: () => void;
  clear: () => void;
}

export interface HeadlessDropZoneProps {
  label?: Reactive<string>;
  description?: Reactive<string>;
  activeLabel?: Reactive<string>;
  browseLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  clearLabel?: Reactive<string>;
  acceptedLabel?: Reactive<string>;
  rejectedLabel?: Reactive<string>;
  accept?: Reactive<string>;
  files?: Reactive<string[]>;
  defaultFiles?: string[];
  dragOver?: Reactive<boolean>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (files: string[]) => void;
  onBrowse?: () => void;
  onDrop?: (accepted: string[]) => void;
  onReject?: (rejected: string[]) => void;
  onRemove?: (file: string) => void;
  onClear?: () => void;
  style?: StyleSpec | (() => StyleSpec);
  zoneStyle?: StyleSpec | (() => StyleSpec);
  activeStyle?: StyleSpec | (() => StyleSpec);
  hintStyle?: StyleSpec | (() => StyleSpec);
  statusStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  fileStyle?: StyleSpec | (() => StyleSpec);
  fileTextStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  renderFile?: (file: string, remove: () => void) => unknown;
  renderFooter?: (state: HeadlessDropZoneState) => unknown;
}

function asFiles(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw.map((f) => String(f)).filter((f) => f !== "")
    : [];
}

function normalizeNames(raw: string[]): string[] {
  const out: string[] = [];
  for (const entry of raw) {
    const name = String(entry || "").trim();
    if (name !== "") out.push(name);
  }
  return out;
}

function acceptsName(name: string, accept: string): boolean {
  const tokens = accept
    .split(/[,\s]+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t !== "");
  if (tokens.length === 0) return true;
  const lower = name.toLowerCase();
  for (const token of tokens) {
    if (token === "*" || token === "*/*") return true;
    if (token.includes("/")) {
      const [kind] = token.split("/");
      const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".") + 1) : "";
      if (kind === "image" && ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return true;
      continue;
    }
    const suffix = token.startsWith(".") ? token : "." + token;
    if (lower.endsWith(suffix)) return true;
  }
  return false;
}

/**
 * Drop zone shell with hover/drag-over state, accept/reject filtering and
 * browse/clear/remove actions. The adapter does not expose OS file-drop events
 * to TSX yet, so a host bridge (or the gallery footer) supplies dropped names
 * through the `drop` function on the render state; accepted files enter the
 * list while rejected files surface a rejection status and `onReject`.
 */
export function HeadlessDropZone(props: HeadlessDropZoneProps = {}): unknown {
  const ctrl = useValueControl<string[]>({
    value: props.files,
    defaultValue: props.defaultFiles ? props.defaultFiles.slice() : [],
    onChange: props.onChange,
    normalize: asFiles,
  });
  const hovered = signal(false);
  const rejected = signal<string[]>([]);
  const status = signal<DropZoneStatus>("idle");
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const files = () => ctrl.read();
  const accept = () => strOf(props.accept);
  const dragOver = () => Boolean(readReactive(props.dragOver, false)) || hovered.get();
  const label = () => strOf(props.label || "Drop zone");
  const browseLabel = () => strOf(props.browseLabel || "Browse files");
  const emptyLabel = () => strOf(props.emptyLabel || "No files attached");
  const clearLabel = () => strOf(props.clearLabel || "Clear files");
  const acceptedLabel = () => strOf(props.acceptedLabel || "Files added");
  const rejectedLabel = () => strOf(props.rejectedLabel || "Rejected files");
  const describe = () => {
    if (dragOver()) return strOf(props.activeLabel || "Release to drop files");
    const custom = strOf(props.description);
    if (custom) return custom;
    const acceptText = accept();
    return acceptText ? "Drop files here or browse (" + acceptText + ")" : "Drop files here or browse";
  };
  const statusText = () => {
    const bad = rejected.get();
    if (status.get() === "rejected" && bad.length > 0) return rejectedLabel() + ": " + bad.join(", ");
    if (status.get() === "accepted") return acceptedLabel();
    return "";
  };
  const browse = () => {
    if (disabled()) return;
    if (props.onBrowse) props.onBrowse();
  };
  const clear = () => {
    if (disabled()) return;
    ctrl.sync([]);
    rejected.set([]);
    status.set("idle");
    if (props.onClear) props.onClear();
  };
  const remove = (file: string) => {
    if (disabled()) return;
    const current = files();
    const index = current.indexOf(file);
    if (index < 0) return;
    const next = current.slice();
    next.splice(index, 1);
    ctrl.sync(next);
    if (props.onRemove) props.onRemove(file);
  };
  const drop = (names: string[]) => {
    if (disabled()) return;
    const incoming = normalizeNames(names);
    if (incoming.length === 0) return;
    const accepted: string[] = [];
    const rejectedNames: string[] = [];
    const rule = accept();
    for (const name of incoming) {
      if (acceptsName(name, rule)) accepted.push(name);
      else rejectedNames.push(name);
    }
    if (rejectedNames.length > 0) {
      rejected.set(rejectedNames);
      if (props.onReject) props.onReject(rejectedNames);
    }
    if (accepted.length > 0) {
      const next = files().slice();
      for (const name of accepted) {
        if (!next.includes(name)) next.push(name);
      }
      ctrl.sync(next);
      if (props.onDrop) props.onDrop(accepted);
    }
    if (rejectedNames.length > 0) status.set("rejected");
    else if (accepted.length > 0) status.set("accepted");
    else status.set("idle");
  };
  const state: HeadlessDropZoneState = {
    dragOver,
    hovered: () => hovered.get(),
    files,
    rejected: () => rejected.get(),
    status: () => status.get(),
    drop,
    browse,
    clear,
  };
  return (
    <Column
      role="group"
      label={label}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <ButtonBase
        label={browseLabel}
        disabled={props.disabled}
        onClick={browse}
        onPointerEnter={() => {
          if (!disabled()) hovered.set(true);
        }}
        onPointerLeave={() => hovered.set(false)}
        style={(): StyleSpec => ({
          ...resolveStyleSpec(props.zoneStyle),
          ...(dragOver() ? resolveStyleSpec(props.activeStyle) : {}),
        })}
      >
        <Text style={props.hintStyle}>{() => describe()}</Text>
      </ButtonBase>
      <Show when={() => statusText() !== ""}>
        <Text style={props.statusStyle}>{() => statusText()}</Text>
      </Show>
      <Show when={() => files().length === 0}>
        <Text style={props.hintStyle}>{() => emptyLabel()}</Text>
      </Show>
      <Column style={props.listStyle}>
        <For each={() => files()} key={(file: string, index: number) => file + ":" + index}>
          {(file: string) => {
            const removeOne = () => remove(file);
            if (props.renderFile) return props.renderFile(file, removeOne);
            return (
              <Row style={props.fileStyle}>
                <Text style={props.fileTextStyle}>{file}</Text>
                <ButtonBase
                  label={"Remove " + file}
                  disabled={props.disabled}
                  style={props.actionStyle}
                  onClick={removeOne}
                >
                  <Text style={{ noWrap: true }}>x</Text>
                </ButtonBase>
              </Row>
            );
          }}
        </For>
      </Column>
      <Show when={() => files().length > 0}>
        <ButtonBase
          label={clearLabel()}
          disabled={props.disabled}
          style={props.actionStyle}
          onClick={clear}
        >
          <Text style={{ noWrap: true }}>Clear</Text>
        </ButtonBase>
      </Show>
      {props.renderFooter ? props.renderFooter(state) : null}
    </Column>
  );
}
