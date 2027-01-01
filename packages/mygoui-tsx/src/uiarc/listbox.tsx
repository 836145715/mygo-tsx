import { Column, For, Row, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, RefObject, StyleSpec } from "@mygo-tsx/core";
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
  const optionRefs = new Map<string, RefObject<NodeHandle>>();
  const optionRefsVersion = signal(0);
  const optionRefFor = (opt: string): RefObject<NodeHandle> => {
    let ref = optionRefs.get(opt);
    if (!ref) {
      ref = createRef<NodeHandle>();
      optionRefs.set(opt, ref);
    }
    return ref;
  };
  const activeDescendant = (): NodeHandle | null => {
    optionRefsVersion.get();
    const opts = model.options();
    const idx = model.activeIndex.get();
    if (idx < 0 || idx >= opts.length) return null;
    return optionRefs.get(opts[idx])?.current ?? null;
  };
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
      activeDescendant={activeDescendant}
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
              ref={(handle: NodeHandle | null) => {
                const ref = optionRefFor(opt);
                if (ref.current !== handle) {
                  ref.current = handle;
                  optionRefsVersion.set(optionRefsVersion.get() + 1);
                }
              }}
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
