import { Box, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { TypeScale, type Tokens } from "../theme";
import {
  HeadlessCheckbox,
  HeadlessTriStateCheckbox,
  HeadlessCheckboxGroup,
  type HeadlessCheckboxProps,
  type HeadlessTriStateCheckboxProps,
  type HeadlessCheckboxGroupProps,
  type HeadlessControlState,
  type HeadlessTriStateControlState,
  type HeadlessCheckboxGroupState,
  type HeadlessCheckboxOption,
} from "../headless/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcOptionRow } from "./styles";

export interface UIArcCheckboxProps extends HeadlessCheckboxProps {
  description?: Reactive<string>;
  /** Optional label for the 18px mark (test hooks / labelled indicators). */
  markLabel?: string;
}

export interface UIArcTriStateCheckboxProps extends HeadlessTriStateCheckboxProps {
  description?: Reactive<string>;
  markLabel?: string;
}

export interface UIArcCheckboxGroupProps extends HeadlessCheckboxGroupProps {}

function markGlyph(
  t: () => Tokens,
  reduce: () => boolean,
  checked: () => boolean,
  mixed: () => boolean
) {
  return (
    <>
      <Show when={() => mixed()}>
        <UIArcIcon
          name="Minus"
          size={14}
          tone="accentForeground"
          style={() => ({
            enter: { scale: 0.7, opacity: 0 },
            animate: {
              duration: reduce() ? 0 : 160,
              easing: "easeOut",
              opacity: true,
              pose: true,
            },
          })}
        />
      </Show>
      <Show when={() => checked() && !mixed()}>
        <UIArcIcon
          name="Check"
          size={14}
          tone="accentForeground"
          style={() => ({
            enter: { scale: 0.6, opacity: 0 },
            animate: {
              duration: reduce() ? 0 : 160,
              easing: "easeOut",
              opacity: true,
              pose: true,
            },
          })}
        />
      </Show>
    </>
  );
}

function checkMark(
  t: () => Tokens,
  reduce: () => boolean,
  checked: () => boolean,
  mixed: () => boolean,
  markLabel?: string
) {
  const active = () => checked() || mixed();
  return (
    <Box
      label={markLabel || undefined}
      style={() => ({
        w: 18,
        h: 18,
        radius: 5,
        align: "center",
        justify: "center",
        shrink: 0,
        borderWidth: 1,
        borderColor: active() ? t().accent : t().textMuted,
        bg: active() ? t().accent : "#00000000",
        animate: uiarcMotion(reduce()),
      })}
    >
      {markGlyph(t, reduce, checked, mixed)}
    </Box>
  );
}

function checkLabel(
  label: () => string,
  description: (() => string) | undefined,
  t: () => Tokens
) {
  if (description) {
    return (
      <Box style={{ direction: "vertical", gap: 2, align: "start", shrink: 1 }}>
        <Text style={() => ({ fg: t().foreground, fontWeight: 500, noWrap: true })}>
          {() => label()}
        </Text>
        <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.xs, noWrap: false })}>
          {() => description()}
        </Text>
      </Box>
    );
  }
  return (
    <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
      {() => label()}
    </Text>
  );
}

/** UIArc Checkbox built on HeadlessCheckbox. */
export function UIArcCheckbox(props: UIArcCheckboxProps = {}): unknown {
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
          {checkMark(t, reduce, state.checked, state.mixed, props.markLabel)}
          {checkLabel(label, description, t)}
        </>
      );
  return (
    <HeadlessCheckbox
      {...props}
      style={rowStyle}
      children={children}
    />
  );
}

/** UIArc tri-state checkbox (off / on / mixed) built on HeadlessTriStateCheckbox. */
export function UIArcTriStateCheckbox(
  props: UIArcTriStateCheckboxProps = {}
): unknown {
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
      : (state: HeadlessTriStateControlState) => (
        <>
          {checkMark(
            t,
            reduce,
            state.checked,
            state.mixed,
            props.markLabel
          )}
          {checkLabel(label, description, t)}
        </>
      );
  return (
    <HeadlessTriStateCheckbox
      {...props}
      style={rowStyle}
      children={children}
    />
  );
}

/** UIArc CheckboxGroup: mixed parent + indented checkbox items. */
export function UIArcCheckboxGroup(
  props: UIArcCheckboxGroupProps
): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const parentStyle = mergeStyle(
    () => uiarcOptionRow(t(), reduce()),
    props.parentStyle
  );
  const itemStyle = mergeStyle(
    () => {
      const row = uiarcOptionRow(t(), reduce());
      return {
        ...row,
        // Nested group items are slightly denser inside the indented column.
        p: 7,
        px: 9,
        alignSelf: "start" as const,
      };
    },
    props.itemStyle
  );
  const renderParent =
    props.renderParent ||
    ((state: HeadlessCheckboxGroupState) => (
      <>
        {checkMark(t, reduce, state.all, state.mixed)}
        <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
          {props.parentLabel || "All"}
        </Text>
      </>
    ));
  const renderItem =
    props.renderItem ||
    ((
      item: HeadlessCheckboxOption,
      state: HeadlessCheckboxGroupState & { checked: () => boolean }
    ) => (
      <>
        {checkMark(t, reduce, state.checked, () => false)}
        <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, noWrap: true })}>
          {item.label}
        </Text>
      </>
    ));
  return (
    <HeadlessCheckboxGroup
      {...props}
      style={props.style}
      parentStyle={parentStyle}
      itemStyle={itemStyle}
      renderParent={renderParent}
      renderItem={renderItem}
      indent={props.indent === undefined ? 18 : props.indent}
    />
  );
}

