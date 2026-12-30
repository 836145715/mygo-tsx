import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import type { HeadlessListboxProps } from "../headless/pickers/index";
import { useStringControl, useValueControl } from "../headless/hooks";
import { boolOf, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ArcCheckGlyph } from "./overlay-parts";
import { arcListboxFace, arcOptionFace } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcListboxProps extends HeadlessListboxProps {}

function asList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

/** UIArc listbox: persistent Surface+Border r20 p6 surface with check rows. */
export function UIArcListbox(props: UIArcListboxProps): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "vertical";
  const single = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const multi = useValueControl<string[]>({
    value: props.selected,
    defaultValue: props.defaultSelected ?? [],
    onChange: props.onSelectionChange,
  });
  const multiple = () => Boolean(props.multiple);
  const options = () => asList(readReactive<string[]>(props.options, []));
  const selectedValues = (): string[] =>
    multiple() ? asList(multi.read()) : single.read() === "" ? [] : [single.read()];
  const isSelected = (opt: string) => selectedValues().includes(opt);
  const choose = (opt: string) => {
    if (boolOf(props.disabled)) return;
    if (!multiple()) {
      single.sync(opt);
      return;
    }
    const cur = asList(multi.read());
    const next = cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt];
    multi.sync(next);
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
  const optionStyle = mergeStyle(() => arcOptionFace(t()), props.optionStyle);
  return (
    <Column
      role="listbox"
      label={props.label}
      orientation={orientation}
      focusGroup={orientation}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={options} key={(opt: string) => opt}>
        {(opt: string) => (
          <ButtonBase
            label={opt}
            role="option"
            checked={() => isSelected(opt)}
            accessSelected={() => isSelected(opt)}
            disabled={props.disabled}
            style={optionStyle}
            onClick={() => choose(opt)}
          >
            <Row style={{ direction: "horizontal", align: "center", gap: 12, w: "fill", minW: 0 }}>
              <Text style={{ noWrap: true, grow: 1, minW: 0, fontSize: TypeScale.sm }}>{opt}</Text>
              <Show when={() => isSelected(opt)}>
                <ArcCheckGlyph reduce={reduce()} />
              </Show>
            </Row>
          </ButtonBase>
        )}
      </For>
    </Column>
  );
}
