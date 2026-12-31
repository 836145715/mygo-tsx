import { Box, Row, Text } from "@mygo-tsx/core";
import type { Reactive } from "@mygo-tsx/core";
import { TypeScale } from "../theme";
import { HeadlessSwitch, type HeadlessSwitchProps, type HeadlessControlState } from "../headless/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcOptionRow, uiarcSpring, uiarcSpringMs, uiarcTheme } from "./styles";

export interface UIArcSwitchProps extends HeadlessSwitchProps {
  description?: Reactive<string>;
  /** Optional label for the switch track (test hooks / labelled indicators). */
  trackLabel?: string;
}

/**
 * UIArc Switch built on HeadlessSwitch: 42x24 pill track with 18px thumb,
 * Control tokens, spring thumb translation/width and colors, hover track and
 * group-pressed thumb stretch.
 */
export function UIArcSwitch(props: UIArcSwitchProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const rowStyle = mergeStyle(
    () => uiarcOptionRow(t(), reduce(), { gap: 12 }),
    props.style
  );
  const label = () => strOf(props.label);
  const description =
    props.description !== undefined
      ? () => strOf(props.description)
      : undefined;
  const thumbMotion = (red: boolean) =>
    red
      ? { duration: -1, position: true, width: true, colors: true }
      : {
          spring: uiarcSpringMs(300),
          position: true,
          width: true,
          colors: true,
        };
  const children =
    props.children !== undefined
      ? props.children
      : (state: HeadlessControlState) => (
        <>
          <Row
            label={props.trackLabel || undefined}
            style={() => {
              const tk = t();
              const on = state.checked();
              const red = reduce();
              return {
                direction: "horizontal",
                align: "center",
                justify: on ? "end" : "start",
                w: 42,
                h: 24,
                minH: 24,
                p: 3,
                radius: 999,
                shrink: 0,
                bg: on ? tk.control.on : tk.control.track,
                groupHover: { bg: on ? tk.control.on : tk.control.trackHover },
                animate: red
                  ? { duration: -1, colors: true }
                  : { spring: uiarcSpring("snappy"), colors: true },
              };
            }}
          >
            <Box
              style={() => {
                const tk = t();
                const on = state.checked();
                return {
                  w: 18,
                  h: 18,
                  radius: 999,
                  shrink: 0,
                  bg: on ? tk.control.thumbOn : tk.control.thumb,
                  shadow: tk.control.thumbShadow,
                  groupPressed: { w: 23 },
                  animate: thumbMotion(reduce()),
                };
              }}
            />
          </Row>
          {description ? (
            <Box style={{ direction: "vertical", gap: 2, align: "start", shrink: 1 }}>
              <Text
                style={() => ({
                  fg: t().foreground,
                  fontSize: TypeScale.sm,
                  fontWeight: TypeScale.labelWeight,
                  noWrap: true,
                })}
              >
                {() => label()}
              </Text>
              <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.xs, noWrap: false })}>
                {() => description()}
              </Text>
            </Box>
          ) : (
            <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
              {() => label()}
            </Text>
          )}
        </>
      );
  return (
    <HeadlessSwitch
      {...props}
      style={rowStyle}
      children={children}
    />
  );
}
