import { ButtonBase, Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessFileUpload,
  type FileUploadActions,
  type FileUploadItem,
  type HeadlessFileUploadProps,
} from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { UIArcProgress } from "./progress";
import { uiarcIconButton, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcFileUploadProps extends HeadlessFileUploadProps {}

function statusLabel(item: FileUploadItem): string {
  const pct = Math.round(item.progress) + "%";
  const status = item.status || "uploading";
  if (status === "done") return "Done · " + pct;
  if (status === "error") return "Failed";
  return "Uploading · " + pct;
}

/** UIArc file upload: queue rows with progress bars, retry and remove actions. */
export function UIArcFileUpload(props: UIArcFileUploadProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 420, gap: 10, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8 }),
    props.listStyle
  );
  const browseStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      w: "fit",
      h: 34,
      minH: 34,
      px: 12,
      radius: 9,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
      disabled: { opacity: 0.5, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.browseStyle
  );
  const actionStyle = mergeStyle(
    () => uiarcIconButton(t(), reduce(), { w: 26, h: 26, minW: 26, minH: 26 }),
    props.actionStyle
  );
  const renderFile =
    props.renderFile ||
    ((item: FileUploadItem, actions: FileUploadActions) => {
      const status = item.status || "uploading";
      return (
        <Column
          style={() => ({
            w: "fill",
            minW: 0,
            gap: 6,
            p: 10,
            radius: 12,
            borderWidth: 1,
            borderColor: status === "error" ? t().danger : t().border,
            bg: t().surface,
          })}
        >
          <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
            <Text
              style={() => ({
                grow: 1,
                minW: 0,
                fg: t().foreground,
                fontSize: TypeScale.sm,
                fontWeight: 500,
                noWrap: true,
              })}
            >
              {item.name}
            </Text>
            <Text
              style={() => ({
                fg: status === "error" ? t().danger : t().textMuted,
                fontSize: TypeScale.xs,
                noWrap: true,
              })}
            >
              {statusLabel(item)}
            </Text>
            {status === "error" ? (
              <ButtonBase
                label={"Retry " + item.name}
                style={actionStyle}
                onClick={actions.retry}
              >
                <UIArcIcon name="RotateCcw" size={13} tone="muted" />
              </ButtonBase>
            ) : null}
            <ButtonBase
              label={"Remove " + item.name}
              style={actionStyle}
              onClick={actions.remove}
            >
              <UIArcIcon name="X" size={12} tone="muted" />
            </ButtonBase>
          </Row>
          <UIArcProgress
            value={() => item.progress / 100}
            format={(_v, ratio) => Math.round(ratio * 100) + "%"}
            style={{ w: "fill", maxW: 10000, gap: 0 }}
            labelStyle={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
            valueStyle={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
          />
        </Column>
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
