import { Box, ButtonBase, Column, Draw, For, Row, Show, Text } from "@mygo-tsx/core";
import type { DrawLayer, Reactive, StyleSpec } from "@mygo-tsx/core";
import {
  type FileUploadActions,
  type FileUploadItem,
  type HeadlessFileUploadProps,
} from "../headless/inputs/index";
import { useValueControl } from "../headless/hooks";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { mixOklab, TypeScale } from "../theme";
import { Spinner } from "../components/spinner";
import { uiarcReduce } from "./controls-helpers";
import { UIArcFileDropzone } from "./file-dropzone";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { shellIconButtonFace } from "./inputs-helpers";
import { uiarcTheme } from "./styles";

/** 4px upload progress track matching the reference 0..1 progressbar semantics. */
function UploadProgress(props: { value: () => number; label: string }): unknown {
  const { t } = uiarcTheme();
  const state = (): { ratio: number; raw: number } => {
    const raw = Number(props.value());
    if (!Number.isFinite(raw) || raw < 0) return { ratio: 0, raw: 0 };
    return { ratio: Math.max(0, Math.min(1, raw)), raw };
  };
  const layers = (): DrawLayer[] => {
    const tk = t();
    const frac = state().ratio;
    const out: DrawLayer[] = [
      { shape: "rect", x: 0, y: 0, w: 1, h: 1, radius: 2, fill: tk.surfaceMuted },
    ];
    if (frac > 0) {
      out.push({
        shape: "rect",
        x: 0,
        y: 0,
        w: Math.min(1, frac),
        h: 1,
        radius: 2,
        fill: frac >= 1 ? tk.success : tk.control.fill,
      });
    }
    out.push({
      shape: "rect",
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      radius: 2,
      fill: null,
      stroke: tk.border,
      strokeWidth: 1,
    });
    return out;
  };
  const rootStyle: StyleSpec = {
    w: "fill",
    minW: 40,
    h: 4,
    minH: 4,
    radius: 9999,
    shrink: 0,
    mt: 3,
  };
  return (
    <Column
      role="progressbar"
      label={props.label}
      orientation="horizontal"
      range={() => ({ min: 0, max: 1, now: state().raw })}
      style={rootStyle}
    >
      <Draw
        style={{ w: "fill", h: "fill", minW: 0, radius: 9999 }}
        clip={{ radius: 2 }}
        layers={layers}
      />
    </Column>
  );
}

export interface UIArcFileUploadProps extends HeadlessFileUploadProps {
  hint?: Reactive<string>;
  onAdd?: (paths: string[]) => void;
}

function baseName(path: string): string {
  const normalized = String(path).replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/");
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

function normalizeItems(raw: unknown): FileUploadItem[] {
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
      status: (item.status as FileUploadItem["status"] | undefined) || "uploading",
      size: item.size === undefined ? undefined : String(item.size),
      error: item.error === undefined ? undefined : String(item.error),
    });
  }
  return out;
}

function statusLabel(item: FileUploadItem): string {
  const status = item.status || "uploading";
  const pct = Math.round(item.progress);
  if (status === "done") return "Uploaded";
  if (status === "error") return item.error || "Upload failed";
  return "Uploading " + pct + "%";
}

function fileIcon(name: string): UIArcIconName {
  const lower = name.toLowerCase();
  const dot = lower.lastIndexOf(".");
  const ext = dot >= 0 ? lower.slice(dot) : "";
  if ([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"].includes(ext)) return "FileImage";
  if ([".zip", ".gz", ".tar", ".tgz", ".rar", ".7z"].includes(ext)) return "FileArchive";
  if (
    [".txt", ".md", ".json", ".yaml", ".yml", ".go", ".ts", ".tsx", ".csv", ".log"].includes(ext)
  ) {
    return "FileText";
  }
  return "File";
}

/** UIArc file upload: composes FileDropzone + queue rows with 4px progress, retry/remove. */
export function UIArcFileUpload(props: UIArcFileUploadProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useValueControl<FileUploadItem[]>({
    value: props.files,
    defaultValue: props.defaultValue ? props.defaultValue.slice() : [],
    onChange: props.onChange,
    normalize: normalizeItems,
  });
  const items = (): FileUploadItem[] => ctrl.read();
  const disabled = (): boolean => Boolean(readReactive(props.disabled, false));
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
  const receive = (paths: string[]) => {
    if (disabled()) return;
    const clean = paths.map(String).filter((p) => p !== "");
    if (clean.length === 0) return;
    if (props.onAdd) {
      props.onAdd(clean);
      return;
    }
    const added = clean.map((path) => ({
      name: baseName(path),
      progress: 0,
      status: "uploading" as const,
    }));
    ctrl.sync(items().concat(added));
  };
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 6 }),
    props.listStyle
  );
  const actionStyle = mergeStyle(
    (): StyleSpec =>
      shellIconButtonFace(t(), uiarcReduce(reduce), {
        w: 26,
        h: 26,
        minW: 26,
        minH: 26,
        radius: 9999,
        pressed: { scale: uiarcReduce(reduce) ? 1 : 0.92 },
      }),
    props.actionStyle
  );
  const renderFile =
    props.renderFile ||
    ((item: FileUploadItem, actions: FileUploadActions) => {
      const status = item.status || "uploading";
      return (
        <Row
          role="listitem"
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            w: "fill",
            minW: 0,
            pt: 10,
            pr: 10,
            pb: 10,
            pl: 12,
            gap: 12,
            radius: 18,
            borderWidth: 1,
            borderColor:
              status === "error"
                ? mixOklab(t().border, t().danger, 0.45)
                : t().borderSubtle,
            bg: t().surfaceMuted,
            fg: t().foreground,
            animate: {
              spring: { duration: 400, bounce: 0 },
              colors: true,
              opacity: true,
              height: true,
            },
          })}
        >
          <UIArcIcon
            name={fileIcon(item.name)}
            size={18}
            tone="secondary"
            accessHidden
          />
          <Column style={{ direction: "vertical", grow: 1, minW: 0, gap: 3 }}>
            <Text
              style={() => ({
                fg: t().foreground,
                fontSize: TypeScale.sm,
                fontWeight: TypeScale.labelWeight,
                singleLine: true,
              })}
            >
              {item.name}
            </Text>
            <Row style={{ direction: "horizontal", align: "center", gap: 6, minW: 0 }}>
              {item.size ? (
                <>
                  <Text
                    style={() => ({
                      fg: t().textMuted,
                      fontSize: TypeScale.xs,
                      fontFeatures: "tnum",
                    })}
                  >
                    {item.size}
                  </Text>
                  <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.xs })}>
                    ·
                  </Text>
                </>
              ) : null}
              <Text
                style={() => ({
                  fg: status === "error" ? t().danger : t().textMuted,
                  fontSize: TypeScale.xs,
                  fontFeatures: "tnum",
                  singleLine: true,
                })}
              >
                {statusLabel(item)}
              </Text>
            </Row>
            {status === "uploading" ? (
              <UploadProgress
                value={() => item.progress / 100}
                label={item.name + " progress"}
              />
            ) : null}
          </Column>
          <Row style={{ direction: "horizontal", align: "center", gap: 2, shrink: 0 }}>
            {status === "uploading" ? (
              <Spinner size="small" label={"Uploading " + item.name} />
            ) : null}
            {status === "done" ? (
              <Box style={{ w: 26, h: 26, align: "center", justify: "center" }}>
                <UIArcIcon name="Check" size={14} tone="success" accessHidden />
              </Box>
            ) : null}
            {status === "error" && props.onRetry ? (
              <ButtonBase
                label={"Retry " + item.name}
                disabled={props.disabled}
                style={actionStyle}
                onClick={actions.retry}
              >
                <UIArcIcon name="RotateCw" size={14} accessHidden />
              </ButtonBase>
            ) : null}
            <ButtonBase
              label={"Remove " + item.name}
              disabled={props.disabled}
              style={actionStyle}
              onClick={actions.remove}
            >
              <UIArcIcon name="X" size={14} accessHidden />
            </ButtonBase>
          </Row>
        </Row>
      );
    });
  const dropLabel = (): string => strOf(props.label) || "Upload files";
  const dropHint = (): string => strOf(props.hint) || "Drag & drop files here, or click to browse";
  return (
    <Column style={style} hidden={props.hidden} key={props.key}>
      <UIArcFileDropzone
        label={dropLabel}
        hint={dropHint}
        browseLabel={props.browseLabel || dropLabel}
        showList={false}
        zoneStyle={{ w: "fill" }}
        multiple
        disabled={props.disabled}
        onAdd={receive}
        onBrowse={props.onBrowse}
      />
      <Show when={() => items().length > 0}>
        <Column style={listStyle} role="list" label="Upload queue">
          <For each={() => items()} key={(item, index) => item.name + ":" + index}>
            {(item: FileUploadItem) => {
              const actions: FileUploadActions = {
                remove: () => remove(item.name),
                retry: () => retry(item.name),
              };
              if (props.renderFile) return props.renderFile(item, actions);
              return renderFile(item, actions);
            }}
          </For>
        </Column>
      </Show>
    </Column>
  );
}
