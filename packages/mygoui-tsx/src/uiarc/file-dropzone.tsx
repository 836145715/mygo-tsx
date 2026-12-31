import { Box, ButtonBase, Column, For, Row, Show, Text, host, onCleanup, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import type { HeadlessFileDropzoneProps } from "../headless/inputs/index";
import { useValueControl } from "../headless/hooks";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha, mixOklab, TypeScale } from "../theme";
import { uiarcInputMotion, uiarcReduce } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import { emptyIconBoxStyle, shellIconButtonFace } from "./inputs-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcFileDropzoneProps extends HeadlessFileDropzoneProps {
  multiple?: boolean;
  pickOptions?: Record<string, unknown>;
  hint?: Reactive<string>;
  onAdd?: (paths: string[]) => void;
  /** Keep the external attached-file list and clear row (default true). */
  showList?: boolean;
}

function baseName(path: string): string {
  const normalized = String(path).replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/");
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

function asFiles(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((f) => String(f)).filter((f) => f !== "") : [];
}

/** UIArc file dropzone: dashed r26 zone, host drop/picker bridge and file list. */
export function UIArcFileDropzone(props: UIArcFileDropzoneProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const dragOver = signal(false);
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
  const addFiles = (paths: string[]) => {
    if (disabled()) return;
    const clean = paths.map((p) => String(p)).filter((p) => p !== "");
    if (clean.length === 0) return;
    const multiple = props.multiple !== false;
    const next = multiple ? files().concat(clean) : clean.slice(0, 1);
    ctrl.sync(next);
    if (props.onAdd) props.onAdd(clean);
  };
  try {
    if (host.capabilities().fileDrop) {
      const unsubscribe = host.onFileDrop((event) => {
        addFiles(event.paths || []);
      });
      onCleanup(unsubscribe);
    }
  } catch (_) {
    // Host drop capability unavailable; browse stub remains.
  }
  const browse = () => {
    if (disabled()) return;
    let pickEnabled = false;
    try {
      pickEnabled = Boolean(host.capabilities().pickFiles);
    } catch (_) {
      pickEnabled = false;
    }
    if (pickEnabled) {
      try {
        const accept = strOf(props.accept).trim();
        const filters = accept
          ? [
              {
                name: accept,
                extensions: accept
                  .split(",")
                  .map((part) => part.trim().replace(/^\./, ""))
                  .filter((ext) => ext !== ""),
              },
            ]
          : undefined;
        const result = host.pickFiles({
          multiple: props.multiple !== false,
          ...(filters && filters[0].extensions.length > 0 ? { filters } : {}),
          ...(props.pickOptions || {}),
        });
        if (result && typeof (result as any).then === "function") {
          (result as Promise<string[]>).then(
            (paths) => addFiles(paths || []),
            () => {
              if (props.onBrowse) props.onBrowse();
            }
          );
        }
      } catch (_) {
        if (props.onBrowse) props.onBrowse();
      }
      return;
    }
    if (props.onBrowse) props.onBrowse();
  };
  const label = (): string => strOf(props.label);
  const hint = (): string => {
    const custom = strOf(props.description);
    if (custom) return custom;
    return strOf(props.hint) || "Drag & drop files here, or click to browse";
  };
  const browseLabel = (): string => strOf(props.browseLabel || props.label || "Files");
  const emptyLabel = (): string => strOf(props.emptyLabel || "No files attached");
  const clearLabel = (): string => strOf(props.clearLabel || "Clear files");
  const showList = props.showList !== false;
  const chipStyle: StyleSpec = {
    direction: "horizontal",
    align: "center",
    h: 26,
    minH: 26,
    pt: 0,
    pr: 9,
    pb: 0,
    pl: 8,
    gap: 5,
    radius: 9999,
    borderWidth: 1,
    shrink: 0,
  };
  const chipTextStyle: StyleSpec = {
    fontSize: TypeScale.xs,
    fontWeight: TypeScale.labelWeight,
    singleLine: true,
    maxW: 160,
  };
  const previewRowStyle = (): StyleSpec => ({
    position: "absolute",
    bottom: 8,
    left: 10,
    right: 10,
    zIndex: 2,
    direction: "horizontal",
    wrap: true,
    justify: "center",
    align: "center",
    gap: 6,
    pt: 5,
    pr: 8,
    pb: 5,
    pl: 8,
    radius: 18,
    borderWidth: 1,
    borderColor: t().border,
    bg: alpha(t().surfaceRaised, 0.94),
    shadow: t().shadows.raised,
  });
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8, align: "start" }),
    props.style
  );
  const zoneStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = uiarcReduce(reduce);
      const over = dragOver.get();
      return {
        direction: "vertical",
        align: "center",
        justify: "center",
        position: "relative",
        overflow: "clip",
        shrink: 0,
        minH: 96,
        py: 24,
        px: 20,
        gap: 10,
        radius: 26,
        borderWidth: 1,
        borderStyle: over ? "solid" : "dashed",
        cursor: "pointer",
        textAlign: "center",
        bg: over ? mixOklab(tk.surface, tk.accent, 0.025) : tk.surface,
        borderColor: over ? tk.focus : tk.borderStrong,
        fg: tk.foreground,
        hover: { bg: tk.surfaceMuted, borderColor: tk.textMuted },
        focused: { borderColor: tk.foreground },
        disabled: { opacity: 0.5, cursor: "default" },
        animate: uiarcInputMotion(red),
      };
    },
    props.zoneStyle
  );
  const iconBoxStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const over = dragOver.get();
      return {
        ...emptyIconBoxStyle(),
        bg: over ? tk.surface : tk.surfaceMuted,
        borderColor: over ? tk.borderStrong : tk.border,
        animate: uiarcInputMotion(uiarcReduce(reduce)),
      };
    },
    undefined
  );
  const titleStyle = (): StyleSpec => ({
    fg: t().foreground,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    textAlign: "center",
    noWrap: false,
  });
  const hintStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      textAlign: "center",
      noWrap: false,
    }),
    props.hintStyle
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 6 }),
    props.listStyle
  );
  const fileStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      py: 6,
      px: 10,
      radius: 12,
      borderWidth: 1,
      borderColor: t().borderSubtle,
      bg: t().surfaceMuted,
    }),
    props.fileStyle
  );
  const fileTextStyle = mergeStyle(
    (): StyleSpec => ({
      grow: 1,
      minW: 0,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      noWrap: true,
    }),
    props.fileTextStyle
  );
  const actionStyle = mergeStyle(
    (): StyleSpec =>
      shellIconButtonFace(t(), uiarcReduce(reduce), {
        w: 24,
        h: 24,
        minW: 24,
        minH: 24,
        radius: 9999,
      }),
    props.actionStyle
  );
  const renderFile =
    props.renderFile ||
    ((file: string, removeOne: () => void) => (
      <Row style={fileStyle}>
        <UIArcIcon name="File" size={14} tone="muted" />
        <Text style={fileTextStyle}>{file}</Text>
        <ButtonBase label={"Remove " + file} style={actionStyle} onClick={removeOne}>
          <UIArcIcon name="X" size={13} accessHidden />
        </ButtonBase>
      </Row>
    ));
  return (
    <Column style={style} hidden={props.hidden} key={props.key}>
      <ButtonBase
        label={browseLabel}
        disabled={props.disabled}
        style={zoneStyle}
        onFileDragOver={(e: EventPayload) => dragOver.set(Boolean(e.value))}
        onClick={browse}
      >
        <Column style={{ direction: "vertical", align: "center", gap: 10, minW: 0 }}>
          <Box style={iconBoxStyle} accessHidden>
            <UIArcIcon
              name="Upload"
              size={20}
              style={() => ({ fg: dragOver.get() ? t().foreground : t().textSecondary })}
              accessHidden
            />
          </Box>
          <Column style={{ direction: "vertical", align: "center", gap: 3, minW: 0 }}>
            <Text style={titleStyle}>{() => label() || "Files"}</Text>
            <Text style={hintStyle}>{hint}</Text>
          </Column>
        </Column>
        <Show when={() => showList && files().length > 0}>
          <Row style={previewRowStyle}>
            <For each={() => files().slice(0, 3)} key={(file, index) => file + ":" + index}>
              {(file: string) => (
                <Row
                  style={() => ({
                    ...chipStyle,
                    bg: t().surface,
                    borderColor: t().border,
                    fg: t().foreground,
                  })}
                >
                  <UIArcIcon name="File" size={12} tone="muted" accessHidden />
                  <Text style={chipTextStyle}>{baseName(file)}</Text>
                </Row>
              )}
            </For>
            <Show when={() => files().length > 3}>
              <Row
                style={() => ({
                  ...chipStyle,
                  bg: t().surfaceMuted,
                  borderColor: t().border,
                  fg: t().textSecondary,
                })}
              >
                <Text style={() => ({ ...chipTextStyle, fontFeatures: "tnum" })}>
                  {() => "+" + (files().length - 3) + " more"}
                </Text>
              </Row>
            </Show>
          </Row>
        </Show>
      </ButtonBase>
      {showList ? (
        <>
          <Column style={listStyle} role="list" label="Attached files">
            <For each={() => files()} key={(file, index) => file + ":" + index}>
              {(file: string) => {
                const removeOne = () => remove(file);
                if (props.renderFile) return props.renderFile(file, removeOne);
                return renderFile(file, removeOne);
              }}
            </For>
          </Column>
          <Row style={{ direction: "horizontal", align: "center", gap: 6, minW: 0 }}>
            <Text
              style={() => ({
                grow: 1,
                fg: t().textMuted,
                fontSize: TypeScale.xs,
                noWrap: true,
              })}
            >
              {() => (files().length === 0 ? emptyLabel() : "")}
            </Text>
            <ButtonBase
              label={clearLabel}
              disabled={props.disabled}
              style={actionStyle}
              onClick={clear}
              hidden={() => files().length === 0}
            >
              <UIArcIcon name="Trash2" size={13} accessHidden />
            </ButtonBase>
          </Row>
        </>
      ) : null}
    </Column>
  );
}
