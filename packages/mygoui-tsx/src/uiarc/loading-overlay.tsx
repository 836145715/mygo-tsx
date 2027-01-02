import { Box, Column, Presence, Text } from "@mygo-tsx/core";
import type { AnimationSpec, Reactive, StyleSpec } from "@mygo-tsx/core";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { alpha, MotionTokens, TypeScale } from "../theme";
import { UIArcSpinner } from "./spinner";
import { uiarcTheme } from "./styles";

export interface UIArcLoadingOverlayProps {
  loading?: Reactive<boolean>;
  /** Alias of `loading` matching the reference `visible` option. */
  visible?: Reactive<boolean>;
  label?: Reactive<string>;
  /** Render the raised label card around the spinner; defaults to false. */
  showLabel?: boolean;
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  overlayStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const OVERLAY_PRESENCE_MOTION: AnimationSpec = {
  duration: MotionTokens.duration.fast,
  easing: MotionTokens.ease.standard,
  nonMotion: true,
};

/** Wrap content with a Surface.Alpha(.72) scrim and centered Large spinner. */
export function UIArcLoadingOverlay(props: UIArcLoadingOverlayProps = {}): unknown {
  const { t } = uiarcTheme();
  const source = props.loading !== undefined ? props.loading : props.visible;
  const loading = () => boolOf(source === undefined ? true : source);
  const label = () => strOf(props.label) || "Loading";
  const style = mergeStyle(
    (): StyleSpec => ({
      minW: 0,
      minH: 0,
      gap: 0,
    }),
    props.style
  );
  const contentStyle: StyleSpec = {
    w: "fill",
    grow: 1,
    minW: 0,
    minH: 0,
  };
  const overlayStyle = mergeStyle(
    (): StyleSpec => ({
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      align: "center",
      justify: "center",
      bg: alpha(t().surface, 0.72),
    }),
    props.overlayStyle
  );
  const presenceStyle: StyleSpec = {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  };
  const labelCardStyle = mergeStyle(
    (): StyleSpec => ({
      align: "center",
      gap: 8,
      px: 18,
      py: 14,
      radius: 18,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surfaceRaised,
      shadow: t().shadows.raised,
    })
  );
  return (
    <Box
      busy={loading}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Column style={contentStyle} ignoreInput={loading}>
        {props.children}
      </Column>
      <Presence open={loading} motion={OVERLAY_PRESENCE_MOTION} style={presenceStyle}>
        <Box
          role="status"
          label={label}
          style={overlayStyle}
          passThrough={() => !loading()}
        >
          {props.showLabel ? (
            <Column style={labelCardStyle}>
              <UIArcSpinner size="large" label={label} />
              <Text
                style={(): StyleSpec => ({
                  fg: t().textSecondary,
                  fontSize: TypeScale.sm,
                  fontWeight: TypeScale.labelWeight,
                })}
              >
                {() => label()}
              </Text>
            </Column>
          ) : (
            <UIArcSpinner size="large" label={label} />
          )}
        </Box>
      </Presence>
    </Box>
  );
}
