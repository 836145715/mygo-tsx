import { Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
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

/** Centered empty-state placeholder with icon, copy and optional action. */
export function UIArcEmptyState(props: UIArcEmptyStateProps = {}): unknown {
  const { t } = uiarcTheme();
  const title = () => strOf(props.title) || "Nothing here yet";
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      align: "center",
      justify: "center",
      gap: 8,
      px: 16,
      py: 24,
      radius: 16,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surfaceMuted,
    }),
    props.style
  );
  return (
    <Column
      role="group"
      label={props.label || props.title || (() => "Empty state")}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        style={(): StyleSpec => ({
          w: 44,
          h: 44,
          minW: 44,
          minH: 44,
          radius: 9999,
          align: "center",
          justify: "center",
          bg: t().surface,
          borderWidth: 1,
          borderColor: t().border,
        })}
      >
        <UIArcIcon name={props.icon || "Search"} size={20} tone="muted" />
      </Row>
      <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.base, fontWeight: 600, noWrap: false })}>
        {() => title()}
      </Text>
      <Show when={() => description() !== ""}>
        <Text
          style={(): StyleSpec => ({
            fg: t().textSecondary,
            fontSize: TypeScale.sm,
            lineHeight: 1.5,
            noWrap: false,
            maxW: 300,
          })}
        >
          {() => description()}
        </Text>
      </Show>
      {props.action ? <Row style={{ pt: 4 }}>{props.action}</Row> : null}
    </Column>
  );
}
