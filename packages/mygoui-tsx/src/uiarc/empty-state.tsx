import { Box, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { FEEDBACK_DISPLAY_ICONS } from "./feedback-display";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcEmptyStateProps {
  icon?: UIArcIconName;
  title?: Reactive<string>;
  description?: Reactive<string>;
  action?: unknown;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Centered empty placeholder with a 48px r16 neutral icon box (no outer card). */
export function UIArcEmptyState(props: UIArcEmptyStateProps = {}): unknown {
  const { t } = uiarcTheme();
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      shrink: 0,
      align: "center",
      justify: "center",
      p: 28,
      gap: 14,
    }),
    props.style
  );
  return (
    <Column
      role="group"
      label={props.label || props.title || props.description || (() => "Empty state")}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Box
        accessHidden
        style={(): StyleSpec => ({
          w: 48,
          h: 48,
          minW: 48,
          minH: 48,
          radius: 16,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          align: "center",
          justify: "center",
          shrink: 0,
        })}
      >
        {props.icon ? (
          <UIArcIcon name={props.icon} size={20} tone="secondary" accessHidden />
        ) : (
          <UIArcIcon svg={FEEDBACK_DISPLAY_ICONS.Inbox} size={20} tone="secondary" accessHidden />
        )}
      </Box>
      <Column style={{ gap: 4, minW: 0, maxW: 288, align: "center" }}>
        <Text
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontSize: TypeScale.base,
            fontWeight: TypeScale.labelWeight,
            noWrap: false,
          })}
        >
          {() => title()}
        </Text>
        <Show when={() => description() !== ""}>
          <Text
            style={(): StyleSpec => ({
              fg: t().textSecondary,
              fontSize: TypeScale.sm,
              lineHeight: 1.4,
              noWrap: false,
            })}
          >
            {() => description()}
          </Text>
        </Show>
      </Column>
      <Show when={() => props.action !== undefined}>
        <Row
          style={{
            direction: "horizontal",
            wrap: true,
            justify: "center",
            align: "center",
            gap: 10,
            pt: 4,
          }}
        >
          {props.action}
        </Row>
      </Show>
    </Column>
  );
}
