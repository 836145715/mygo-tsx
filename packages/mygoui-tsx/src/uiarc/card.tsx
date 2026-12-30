import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { boolOf, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, Radii, TypeScale } from "../theme";
import { uiarcTheme } from "./styles";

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

/** Structured card: p20 gap16 r26 resting shadow, 18px Medium heading, 14px description. */
export function UIArcCard(props: UIArcCardProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const variant = props.variant || "surface";
  const title = () => strOf(props.title);
  const description = () => strOf(props.description);
  const interactive = () => Boolean(props.interactive) || Boolean(props.onClick);
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      let bg = tk.surface;
      let borderColor = tk.border;
      let shadow: StyleSpec["shadow"] = tk.shadows.resting;
      if (variant === "raised") {
        bg = tk.surfaceRaised;
        shadow = tk.shadows.raised;
      } else if (variant === "outline") {
        bg = "#00000000";
        borderColor = tk.borderStrong;
      } else if (variant === "muted") {
        bg = tk.surfaceMuted;
        borderColor = tk.borderSubtle;
      }
      return {
        direction: "vertical",
        w: "fill",
        minW: 0,
        p: 20,
        gap: 16,
        radius: Radii.panel,
        borderWidth: 1,
        borderColor,
        bg,
        fg: tk.foreground,
        shadow,
        shrink: 0,
        cursor: interactive() ? "pointer" : undefined,
        hover: interactive() ? { borderColor: tk.borderStrong } : undefined,
        animate: {
          duration: reduce() ? 0 : MotionTokens.duration.fast,
          easing: MotionTokens.ease.standard,
          colors: true,
          shadow: true,
        },
      };
    },
    props.style
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "vertical",
      align: "start",
      gap: 4,
    }),
    props.headerStyle
  );
  const headingStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      gap: 10,
    })
  );
  const content = (
    <>
      <Show when={() => title() !== "" || description() !== "" || props.header !== undefined}>
        <Column style={headerStyle}>
          <Show when={() => title() !== "" || props.header !== undefined}>
            <Row style={headingStyle}>
              <Show when={() => title() !== ""}>
                <Text
                  style={(): StyleSpec => ({
                    fg: t().foreground,
                    fontSize: TypeScale.lg,
                    fontWeight: TypeScale.headingWeight,
                    noWrap: false,
                  })}
                >
                  {() => title()}
                </Text>
              </Show>
              {props.header}
            </Row>
          </Show>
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
      </Show>
      {props.bodyStyle !== undefined ? (
        <Column style={mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, gap: 0 }), props.bodyStyle)}>
          {props.children}
        </Column>
      ) : (
        props.children
      )}
      <Show when={() => props.footer !== undefined}>
        <Row
          style={mergeStyle(
            (): StyleSpec => ({
              w: "fill",
              minW: 0,
              direction: "horizontal",
              align: "center",
              justify: "end",
              gap: 8,
            }),
            props.footerStyle
          )}
        >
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
