import { Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, StyleSpec } from "@mygo-tsx/core";
import type { HeadlessListboxProps } from "../headless/pickers/index";
import { useListboxModel } from "../headless/pickers/listbox-model";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ArcCheckGlyph } from "./overlay-parts";
import { arcListboxFace, arcOptionFace } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcListboxProps extends HeadlessListboxProps {}

/** UIArc listbox: persistent Surface+Border r20 p6 surface with check rows. */
export function UIArcListbox(props: UIArcListboxProps): unknown {
  const { t, reduce } = uiarcTheme();
  const model = useListboxModel(props);
  const orientation = model.orientation();
  let listHandle: NodeHandle | null = null;
  const activate = (opt: string) => {
    listHandle?.focus({ preventScroll: true });
    model.choose(opt);
  };
  const style = mergeStyle(
    (): StyleSpec =>
      arcListboxFace(t(), {
        w: "fill",
        maxW: 280,
        alignSelf: "start",
      }),
    props.style
  );
  return (
    <Column
      ref={(handle: NodeHandle | null) => {
        listHandle = handle;
      }}
      role="listbox"
      label={props.label}
      orientation={orientation}
      focusable={true}
      group={true}
      style={style}
      hidden={props.hidden}
      key={props.key}
      onFocusChange={(e: EventPayload) => model.setListFocused(Boolean(e.value))}
      onKeyDown={model.onKeyDown}
    >
      <For each={() => model.options()} key={(opt: string) => opt}>
        {(opt: string, index: number) => {
          const optionStyle = mergeStyle(
            (): StyleSpec => {
              const active = model.activeIndex.get() === index;
              return arcOptionFace(t(), {
                checked: { bg: "#00000000" },
                bg: "#00000000",
                ...(active ? { groupFocusWithin: { bg: t().surfaceMuted } } : {}),
              });
            },
            props.optionStyle
          );
          return (
            <Row
              role="option"
              label={opt}
              accessSelected={() => model.isSelected(opt)}
              disabled={props.disabled}
              style={optionStyle}
              onClick={() => activate(opt)}
            >
              <Text style={{ noWrap: true, grow: 1, minW: 0, fontSize: TypeScale.sm }}>{opt}</Text>
              <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
                <Show when={() => model.isSelected(opt)}>
                  <ArcCheckGlyph reduce={reduce()} />
                </Show>
              </Row>
            </Row>
          );
        }}
      </For>
    </Column>
  );
}
