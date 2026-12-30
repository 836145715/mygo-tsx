import { ButtonBase, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessFileDropzone,
  type HeadlessFileDropzoneProps,
} from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcIconButton, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcFileDropzoneProps extends HeadlessFileDropzoneProps {}

/** UIArc file dropzone: centered dashed-look browse zone plus attached files. */
export function UIArcFileDropzone(props: UIArcFileDropzoneProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 420, gap: 8, align: "start" }),
    props.style
  );
  const zoneStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      align: "center",
      justify: "center",
      w: "fill",
      minH: 96,
      p: 14,
      gap: 6,
      radius: 14,
      borderWidth: 1,
      borderColor: t().borderStrong,
      bg: t().surfaceMuted,
      cursor: "pointer",
      hover: { borderColor: t().accent, bg: t().surfaceHover },
      pressed: { bg: t().surfacePressed },
      disabled: { opacity: 0.5, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.zoneStyle
  );
  const hintStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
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
      p: 8,
      px: 10,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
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
    () => uiarcIconButton(t(), reduce(), { w: 24, h: 24, minW: 24, minH: 24 }),
    props.actionStyle
  );
  const renderFile =
    props.renderFile ||
    ((file: string, remove: () => void) => (
      <Row style={fileStyle}>
        <UIArcIcon name="Upload" size={14} tone="muted" />
        <Text style={fileTextStyle}>{file}</Text>
        <ButtonBase label={"Remove " + file} style={actionStyle} onClick={remove}>
          <UIArcIcon name="X" size={12} tone="muted" />
        </ButtonBase>
      </Row>
    ));
  return (
    <HeadlessFileDropzone
      {...props}
      style={style}
      zoneStyle={zoneStyle}
      hintStyle={hintStyle}
      listStyle={listStyle}
      fileStyle={fileStyle}
      fileTextStyle={fileTextStyle}
      actionStyle={actionStyle}
      renderFile={renderFile}
    />
  );
}
