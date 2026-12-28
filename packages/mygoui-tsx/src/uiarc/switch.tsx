import { Box, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { TypeScale } from "../theme";
import { HeadlessSwitch, type HeadlessSwitchProps, type HeadlessControlState } from "../headless/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { uiarcIndicatorMotion, uiarcOptionRow } from "./styles";

export interface UIArcSwitchProps extends HeadlessSwitchProps {
  description?: Reactive<string>;
  /** Optional label for the switch track (test hooks / labelled indicators). */
  trackLabel?: string;
}

/** UIArc Switch built on HeadlessSwitch: 38x22 pill track with 16px thumb. */
export function UIArcSwitch(props: UIArcSwitchProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const rowStyle = mergeStyle(
    () => uiarcOptionRow(t(), reduce()),
    props.style
  );
  const label = () => strOf(props.label);
  const description =
    props.description !== undefined
      ? () => strOf(props.description)
      : undefined;
  const children =
    props.children !== undefined
      ? props.children
      : (state: HeadlessControlState) => (
        <>
          <Row
            label={props.trackLabel || undefined}
            style={() => ({
              direction: "horizontal",
              align: "center",
              justify: state.checked() ? "end" : "start",
              w: 38,
              h: 22,
              p: 3,
              radius: 11,
              shrink: 0,
              bg: state.checked() ? t().accent : t().textMuted,
              animate: uiarcIndicatorMotion(reduce()),
            })}
          >
            <Box
              style={() => ({
                w: 16,
                h: 16,
                radius: 8,
                shrink: 0,
                bg: state.checked() ? t().accentForeground : t().background,
                animate: uiarcIndicatorMotion(reduce()),
              })}
            />
          </Row>
          {description ? (
            <Box style={{ direction: "vertical", gap: 2, align: "start", shrink: 1 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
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

