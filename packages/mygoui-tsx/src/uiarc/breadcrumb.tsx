import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessBreadcrumb,
  type HeadlessBreadcrumbProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcBreadcrumbProps extends HeadlessBreadcrumbProps {}

/**
 * UIArc breadcrumb: reference trail with 14px labels, 4/2 item padding,
 * Medium current segment, subtle separators and hover underline on ancestors.
 */
export function UIArcBreadcrumb(props: UIArcBreadcrumbProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      w: "fill",
      minW: 0,
      wrap: true,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fit",
      minW: 0,
      px: 2,
      py: 4,
      radius: 6,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      cursor: "pointer",
      hover: { fg: t().foreground, underline: true },
      pressed: { fg: t().foreground },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.itemStyle
  );
  const currentStyle = mergeStyle(
    (): StyleSpec => ({
      px: 2,
      py: 4,
      radius: 6,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.currentStyle
  );
  const separatorStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().borderStrong,
      fontSize: 14,
      noWrap: true,
      shrink: 0,
    }),
    props.separatorStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      noWrap: true,
    }),
    props.labelStyle
  );
  return (
    <HeadlessBreadcrumb
      {...props}
      style={style}
      itemStyle={itemStyle}
      currentStyle={currentStyle}
      separatorStyle={separatorStyle}
      labelStyle={labelStyle}
      renderSeparator={() => (
        <UIArcIcon
          name="ChevronRight"
          size={14}
          style={(): StyleSpec => ({ fg: t().borderStrong, shrink: 0 })}
        />
      )}
    />
  );
}
