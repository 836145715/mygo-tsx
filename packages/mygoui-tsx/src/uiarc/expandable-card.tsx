import { Column, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { HeadlessCollapsible } from "../headless/disclosure/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { cardSurfaceStyle } from "./feedback-parts";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcExpandableCardProps {
  title: Reactive<string>;
  description?: Reactive<string>;
  children?: unknown;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Card whose header expands/collapses a body via HeadlessCollapsible. */
export function UIArcExpandableCard(props: UIArcExpandableCardProps): unknown {
  const { t, reduce } = uiarcTheme();
  const description = () => strOf(props.description);
  const style = mergeStyle(
    (): StyleSpec => ({
      ...cardSurfaceStyle(t(), "surface"),
      gap: 0,
      p: 0,
    }),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "horizontal",
      align: "center",
      gap: 10,
      px: 14,
      py: 12,
      h: "fit",
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      cursor: "pointer",
      hover: { bg: t().surfaceHover },
      animate: uiarcMotion(reduce()),
    }),
    props.headerStyle
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 600,
      noWrap: false,
      grow: 1,
      minW: 0,
    })
  );
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      px: 14,
      pb: 14,
      pt: 2,
      gap: 8,
    }),
    props.bodyStyle
  );
  return (
    <Column label={props.label} style={style} hidden={props.hidden} key={props.key}>
      <HeadlessCollapsible
        label={props.title}
        open={props.open}
        defaultOpen={props.defaultOpen}
        onOpenChange={props.onOpenChange}
        disabled={props.disabled}
        style={() => ({ w: "fill", minW: 0, gap: 0 })}
        triggerStyle={triggerStyle}
        titleStyle={titleStyle}
        panelStyle={panelStyle}
        renderIndicator={(open) => (
          <UIArcIcon
            name="ChevronDown"
            size={15}
            tone="muted"
            style={() => ({
              rotate: open() ? 180 : 0,
              animate: { duration: reduce() ? -1 : 160, easing: "easeOut", pose: true },
            })}
          />
        )}
      >
        {description() !== "" ? (
          <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.45, noWrap: false })}>
            {() => description()}
          </Text>
        ) : null}
        {props.children}
      </HeadlessCollapsible>
    </Column>
  );
}
