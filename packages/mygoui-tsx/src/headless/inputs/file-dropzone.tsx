import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessFileDropzoneProps {
  style?: StyleSpec | (() => StyleSpec);
  zoneStyle?: StyleSpec | (() => StyleSpec);
  hintStyle?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  fileStyle?: StyleSpec | (() => StyleSpec);
  fileTextStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  description?: Reactive<string>;
  browseLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  clearLabel?: Reactive<string>;
  coverLabel?: Reactive<string>;
  files?: Reactive<string[]>;
  defaultFiles?: string[];
  accept?: Reactive<string>;
  multiple?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (files: string[]) => void;
  onBrowse?: () => void;
  onRemove?: (file: string) => void;
  onClear?: () => void;
  renderFile?: (file: string, remove: () => void) => unknown;
}

function asFiles(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((f) => String(f)).filter((f) => f !== "") : [];
}

/**
 * File dropzone shell: a focusable browse zone plus the attached file list
 * with per-file remove and clear actions. Native OS drag/drop is not exposed
 * to TSX yet, so the host supplies picked/dropped names through `files` /
 * `onBrowse`; the component owns list bookkeeping and accessible actions.
 */
export function HeadlessFileDropzone(props: HeadlessFileDropzoneProps = {}): unknown {
  const ctrl = useValueControl<string[]>({
    value: props.files,
    defaultValue: props.defaultFiles ? props.defaultFiles.slice() : [],
    onChange: props.onChange,
    normalize: asFiles,
  });
  const files = () => ctrl.read();
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const remove = (file: string) => {
    if (disabled()) return;
    const index = files().indexOf(file);
    if (index < 0) return;
    const next = files().slice();
    next.splice(index, 1);
    ctrl.sync(next);
    if (props.onRemove) props.onRemove(file);
  };
  const clear = () => {
    if (disabled()) return;
    ctrl.sync([]);
    if (props.onClear) props.onClear();
  };
  const browse = () => {
    if (disabled()) return;
    if (props.onBrowse) props.onBrowse();
  };
  const describe = () => {
    const custom = strOf(props.description);
    const accept = strOf(props.accept);
    if (custom) return custom;
    return accept ? "Drop files here or browse (" + accept + ")" : "Drop files here or browse";
  };
  const browseLabel = () => strOf(props.browseLabel || "Browse files");
  const emptyLabel = () => strOf(props.emptyLabel || "No files attached");
  const clearLabel = () => strOf(props.clearLabel || "Clear files");
  return (
    <Column
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <ButtonBase
        label={browseLabel}
        disabled={props.disabled}
        style={props.zoneStyle}
        onClick={browse}
      >
        <Text style={props.hintStyle}>{describe}</Text>
      </ButtonBase>
      <Show when={() => files().length === 0}>
        <Text style={props.hintStyle}>{emptyLabel}</Text>
      </Show>
      <Column style={props.listStyle}>
        <For each={() => files()} key={(file, index) => file + ":" + index}>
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
                  <Text style={{ noWrap: true }}>×</Text>
                </ButtonBase>
              </Row>
            );
          }}
        </For>
      </Column>
      <Show when={() => files().length > 0}>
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
