import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export type FileUploadStatus = "uploading" | "done" | "error";

export interface FileUploadItem {
  name: string;
  progress: number;
  status?: FileUploadStatus;
  size?: string;
  error?: string;
}

export interface FileUploadActions {
  remove: () => void;
  retry: () => void;
}

export interface HeadlessFileUploadProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  rowStyle?: StyleSpec | (() => StyleSpec);
  nameStyle?: StyleSpec | (() => StyleSpec);
  statusStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  browseStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  files?: Reactive<FileUploadItem[]>;
  defaultValue?: FileUploadItem[];
  browseLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  clearLabel?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (items: FileUploadItem[]) => void;
  onBrowse?: () => void;
  onRemove?: (name: string) => void;
  onRetry?: (name: string) => void;
  renderFile?: (item: FileUploadItem, actions: FileUploadActions) => unknown;
}

function asItems(raw: unknown): FileUploadItem[] {
  if (!Array.isArray(raw)) return [];
  const out: FileUploadItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const name = String(item.name ?? "");
    if (name === "") continue;
    const progressRaw = Number(item.progress);
    out.push({
      name,
      progress: Number.isFinite(progressRaw) ? Math.max(0, Math.min(100, progressRaw)) : 0,
      status: (item.status as FileUploadStatus | undefined) || "uploading",
      size: item.size === undefined ? undefined : String(item.size),
      error: item.error === undefined ? undefined : String(item.error),
    });
  }
  return out;
}

/**
 * Upload queue with progress/status rows and retry/remove actions. The host
 * owns upload progress by writing `files` (or passing `onChange`); removing an
 * item updates the list immediately and retry notifies `onRetry` for that file.
 */
export function HeadlessFileUpload(props: HeadlessFileUploadProps = {}): unknown {
  const ctrl = useValueControl<FileUploadItem[]>({
    value: props.files,
    defaultValue: props.defaultValue ? props.defaultValue.slice() : [],
    onChange: props.onChange,
    normalize: (raw) => asItems(raw),
  });
  const items = () => ctrl.read();
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const remove = (name: string) => {
    if (disabled()) return;
    const next = items().filter((item) => item.name !== name);
    if (next.length === items().length) return;
    ctrl.sync(next);
    if (props.onRemove) props.onRemove(name);
  };
  const retry = (name: string) => {
    if (disabled()) return;
    if (props.onRetry) props.onRetry(name);
  };
  const browse = () => {
    if (disabled()) return;
    if (props.onBrowse) props.onBrowse();
  };
  const clear = () => {
    if (disabled()) return;
    ctrl.sync([]);
  };
  const browseLabel = () => strOf(props.browseLabel || "Browse files");
  const emptyLabel = () => strOf(props.emptyLabel || "No uploads");
  const clearLabel = () => strOf(props.clearLabel || "Clear uploads");
  const statusText = (item: FileUploadItem): string => {
    const pct = Math.round(item.progress) + "%";
    const status = item.status || "uploading";
    if (status === "done") return "Uploaded";
    if (status === "error") return item.error || "Upload failed";
    return "Uploading " + pct + "%";
  };
  return (
    <Column
      {...ariaProps(props as Record<string, unknown>)}
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
    >
      <Show when={props.onBrowse !== undefined}>
        <ButtonBase
          label={browseLabel}
          disabled={props.disabled}
          style={props.browseStyle}
          onClick={browse}
        >
          <Text style={{ noWrap: true }}>{browseLabel}</Text>
        </ButtonBase>
      </Show>
      <Show when={() => items().length === 0}>
        <Text style={props.statusStyle}>{emptyLabel}</Text>
      </Show>
      <Column style={props.listStyle}>
        <For each={() => items()} key={(item, index) => item.name + ":" + index}>
          {(item: FileUploadItem) => {
            const actions: FileUploadActions = {
              remove: () => remove(item.name),
              retry: () => retry(item.name),
            };
            if (props.renderFile) return props.renderFile(item, actions);
            const status = item.status || "uploading";
            return (
              <Row style={props.rowStyle}>
                <Text style={props.nameStyle}>{item.name}</Text>
                <Text style={props.statusStyle}>{statusText(item)}</Text>
                {status === "error" ? (
                  <ButtonBase
                    label={"Retry " + item.name}
                    disabled={props.disabled}
                    style={props.actionStyle}
                    onClick={actions.retry}
                  >
                    <Text style={{ noWrap: true }}>Retry</Text>
                  </ButtonBase>
                ) : null}
                <ButtonBase
                  label={"Remove " + item.name}
                  disabled={props.disabled}
                  style={props.actionStyle}
                  onClick={actions.remove}
                >
                  <Text style={{ noWrap: true }}>×</Text>
                </ButtonBase>
              </Row>
            );
          }}
        </For>
      </Column>
      <Show when={() => items().length > 0}>
        <ButtonBase
          label={clearLabel}
          disabled={props.disabled}
          style={props.actionStyle}
          onClick={clear}
        >
          <Text style={{ noWrap: true }}>Clear</Text>
        </ButtonBase>
      </Show>
    </Column>
  );
}
