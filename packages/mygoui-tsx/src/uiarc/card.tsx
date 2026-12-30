import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { cardSurfaceStyle } from "./feedback-parts";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcCardProps {
  title?: Reactive<string>;
  description?: Reactive<string>;
  header?: unknown;
  footer?: unknown;
  children?: unknown;
  variant?: "surface" | "raised" | "outline" | "muted";
  interactive?: boolean;
  onClick?: () => void;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Surface card with optional header/description/footer and interactive affordance. */
export function UIArcCard(props: UIArcCardProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const variant = props.variant || "surface";
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const interactive = () => Boolean(props.interactive) || Boolean(props.onClick);
  const style = mergeStyle(
    (): StyleSpec => ({
      ...cardSurfaceStyle(t(), variant),
      p: 16,
      gap: 10,
      cursor: interactive() ? "pointer" : "default",
      hover: interactive() ? { borderColor: t().borderStrong } : undefined,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "horizontal",
      align: "start",
      gap: 10,
    }),
    props.headerStyle
  );
  const content = (
    <>
      <Show when={() => title() !== "" || description() !== "" || props.header !== undefined}>
        <Row style={headerStyle}>
          <Column style={{ w: "fill", minW: 0, gap: 3 }}>
            <Show when={() => title() !== ""}>
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.base, fontWeight: 600, noWrap: false })}>
                {() => title()}
              </Text>
            </Show>
            <Show when={() => description() !== ""}>
              <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.45, noWrap: false })}>
                {() => description()}
              </Text>
            </Show>
          </Column>
          {props.header}
        </Row>
      </Show>
      <Column style={mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, gap: 8 }), props.bodyStyle)}>
        {props.children}
      </Column>
      <Show when={() => props.footer !== undefined}>
        <Row style={mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "end", gap: 8, pt: 4 }), props.footerStyle)}>
          {props.footer}
        </Row>
      </Show>
    </>
  );
  if (interactive()) {
    return (
      <ButtonBase
        label={props.label || props.title || (() => "Card")}
        disabled={boolOf(props.disabled)}
        hidden={props.hidden}
        key={props.key}
        style={style}
        onClick={() => (props.onClick ? props.onClick() : undefined)}
      >
        {content}
      </ButtonBase>
    );
  }
  return (
    <Column
      role="group"
      label={props.label || props.title}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      style={style}
    >
      {content}
    </Column>
  );
}
