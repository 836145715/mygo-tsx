import { ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface NavigationStackLink {
  id: string;
  label: string;
}

export interface NavigationStackPage {
  id: string;
  title?: string;
  content?: string;
  links?: NavigationStackLink[];
  render?: () => unknown;
}

export interface HeadlessNavigationStackProps {
  label?: Reactive<string>;
  pages: Reactive<NavigationStackPage[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (id: string) => void;
  onNavigate?: (id: string, page: NavigationStackPage) => void;
  onBack?: (id: string) => void;
  backLabel?: Reactive<string>;
  linksLabel?: Reactive<string>;
  emptyLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  backButtonStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  linksStyle?: StyleSpec | (() => StyleSpec);
  linkStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asPages(raw: unknown): NavigationStackPage[] {
  return Array.isArray(raw) ? (raw as NavigationStackPage[]) : [];
}

/**
 * Stack navigation controller: renders the current page, follows page links
 * by pushing onto an internal history stack, and exposes a Back action that
 * pops to the previous page. `value` can control the current page id.
 */
export function HeadlessNavigationStack(
  props: HeadlessNavigationStackProps = { pages: [] }
): unknown {
  const pages = (): NavigationStackPage[] => asPages(readReactive(props.pages, []));
  const initialId = (): string => {
    if (props.defaultValue !== undefined) return props.defaultValue;
    if (props.value !== undefined) return strOf(props.value);
    return pages()[0]?.id ?? "";
  };
  const history = signal<string[]>(initialId() ? [initialId()] : []);
  const controlled = (): boolean => props.value !== undefined;
  const currentId = (): string => {
    if (controlled()) return strOf(props.value);
    const stack = history.get();
    if (stack.length > 0) return stack[stack.length - 1];
    return pages()[0]?.id ?? "";
  };
  const currentPage = (): NavigationStackPage | undefined => {
    const id = currentId();
    return pages().find((page) => page.id === id) ?? pages()[0];
  };
  const canGoBack = (): boolean => {
    const stack = history.get();
    return stack.length > 1;
  };
  const commitValue = (id: string) => {
    if (controlled()) {
      if (isSignalLike<string>(props.value)) props.value.set(id);
    } else {
      history.update((stack) => [...stack, id]);
    }
    if (props.onChange) props.onChange(id);
  };
  const navigate = (id: string) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const target = pages().find((page) => page.id === id);
    if (!target) return;
    if (controlled()) {
      history.update((stack) => [...stack, id]);
    }
    commitValue(id);
    if (props.onNavigate) props.onNavigate(id, target);
  };
  const goBack = () => {
    if (Boolean(readReactive(props.disabled, false)) || !canGoBack()) return;
    const stack = history.get();
    const previous = stack[stack.length - 2];
    history.set(stack.slice(0, stack.length - 1));
    if (controlled()) {
      if (isSignalLike<string>(props.value)) props.value.set(previous);
      if (props.onChange) props.onChange(previous);
    }
    if (props.onBack) props.onBack(previous);
  };

  const label = () => (props.label !== undefined ? strOf(props.label) : "Navigation stack");
  const backLabel = () => (props.backLabel !== undefined ? strOf(props.backLabel) : "Back");
  const linksLabel = () => (props.linksLabel !== undefined ? strOf(props.linksLabel) : "Links");
  const emptyLabel = () => (props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No page selected");

  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8, align: "start" }),
    props.style
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
    }),
    props.headerStyle
  );
  const bodyStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8, align: "start" }),
    props.bodyStyle
  );
  const linksStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 6, align: "start" }),
    props.linksStyle
  );

  return (
    <Column
      role="navigation"
      label={label}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={headerStyle}>
        <Show when={canGoBack}>
          <ButtonBase
            label={backLabel}
            role="button"
            disabled={props.disabled}
            style={props.backButtonStyle}
            onClick={goBack}
          >
            <Text style={{ noWrap: true }}>‹</Text>
          </ButtonBase>
        </Show>
        <Text style={props.titleStyle}>{() => currentPage()?.title || currentPage()?.id || emptyLabel()}</Text>
      </Row>
      <Column style={bodyStyle}>
        <For
          each={() => {
            const page = currentPage();
            return page ? [page] : [];
          }}
          key={(page: NavigationStackPage) => page.id}
        >
          {(page: NavigationStackPage) => (
            <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
              {page.render ? (
                page.render()
              ) : (
                <Text style={props.contentStyle}>{page.content || ""}</Text>
              )}
              <Show when={() => (page.links || []).length > 0}>
                <Column role="group" label={linksLabel} style={linksStyle}>
                  <For each={() => page.links || []} key={(link: NavigationStackLink) => link.id}>
                    {(link: NavigationStackLink) => (
                      <ButtonBase
                        label={link.label}
                        role="button"
                        disabled={props.disabled}
                        style={props.linkStyle}
                        onClick={() => navigate(link.id)}
                      >
                        <Text style={{ noWrap: true }}>{link.label}</Text>
                      </ButtonBase>
                    )}
                  </For>
                </Column>
              </Show>
            </Column>
          )}
        </For>
        <Show when={() => currentPage() === undefined}>
          <Text style={props.emptyStyle}>{emptyLabel}</Text>
        </Show>
      </Column>
    </Column>
  );
}
