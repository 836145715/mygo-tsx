import { Box, ButtonBase, Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessFileUpload,
  type FileUploadActions,
  type FileUploadItem,
  type HeadlessFileUploadProps,
} from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { Spinner } from "../components/spinner";
import { uiarcReduce } from "./controls-helpers";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { shellIconButtonFace } from "./inputs-helpers";
import { UIArcProgress } from "./progress";
import { uiarcTheme } from "./styles";

export interface UIArcFileUploadProps extends HeadlessFileUploadProps {}

function statusLabel(item: FileUploadItem): string {
  const status = item.status || "uploading";
  const pct = Math.round(item.progress);
  if (status === "done") return "Uploaded";
  if (status === "error") return "Upload failed";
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

/** UIArc file upload: dropzone + queue rows with 4px progress, retry/remove. */
export function UIArcFileUpload(props: UIArcFileUploadProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 6 }),
    props.listStyle
  );
  const browseStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      w: "fit",
      h: 36,
      minH: 36,
      px: 12,
      radius: 18,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
      disabled: { opacity: 0.5, cursor: "default" },
    }),
    props.browseStyle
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
              status === "error" ? t().danger : t().borderSubtle,
            bg: t().surfaceMuted,
            fg: t().foreground,
            animate: {
              spring: { duration: 400, bounce: 0 },
              colors: true,
              opacity: true,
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
              <UIArcProgress
                value={() => item.progress / 100}
                format={(_v, ratio) => Math.round(ratio * 100) + "%"}
                style={{ w: "fill", maxW: 10000, gap: 0, mt: 3, h: 4 }}
                labelStyle={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
                valueStyle={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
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
            {status === "error" ? (
              <ButtonBase
                label={"Retry " + item.name}
                style={actionStyle}
                onClick={actions.retry}
              >
                <UIArcIcon name="RotateCw" size={14} accessHidden />
              </ButtonBase>
            ) : null}
            <ButtonBase
              label={"Remove " + item.name}
              style={actionStyle}
              onClick={actions.remove}
            >
              <UIArcIcon name="X" size={14} accessHidden />
            </ButtonBase>
          </Row>
        </Row>
      );
    });
  return (
    <HeadlessFileUpload
      {...props}
      style={style}
      listStyle={listStyle}
      browseStyle={browseStyle}
      actionStyle={actionStyle}
      renderFile={renderFile}
    />
  );
}
