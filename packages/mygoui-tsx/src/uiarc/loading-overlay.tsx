import { Box, Column, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha, TypeScale } from "../theme";
import { UIArcSpinner } from "./spinner";
import { uiarcTheme } from "./styles";

export interface UIArcLoadingOverlayProps {
  loading?: Reactive<boolean>;
  label?: Reactive<string>;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  overlayStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Wrap content with an overlaid loading scrim and centered spinner. */
export function UIArcLoadingOverlay(props: UIArcLoadingOverlayProps = {}): unknown {
  const { t } = uiarcTheme();
  const loading = () => boolOf(props.loading === undefined ? true : props.loading);
  const label = () => strOf(props.label) || "Loading";
  const style = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: "fill",
      minW: 0,
      gap: 0,
      overflow: "clip",
      radius: 14,
    }),
    props.style
  );
  const overlayStyle = mergeStyle(
    (): StyleSpec => ({
      position: "absolute",
      top: 0,
      left: 0,
      w: "fill",
      h: "fill",
      zIndex: 5,
      direction: "horizontal",
      align: "center",
      justify: "center",
      gap: 8,
      bg: alpha(t().background, 0.72),
      radius: 14,
    }),
    props.overlayStyle
  );
  return (
    <Box label={props.label} style={style} hidden={props.hidden} key={props.key}>
      {props.children}
      <Show when={loading}>
        <Column role="status" label={props.label || "Loading"} style={overlayStyle}>
          <UIArcSpinner size="medium" label={props.label || "Loading"} />
          <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: TypeScale.xs, fontWeight: 500, noWrap: true })}>
            {() => label()}
          </Text>
        </Column>
      </Show>
    </Box>
  );
}
