import { signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessTabs, type HeadlessTabsProps, type TabItem } from "../headless/disclosure/index";
import { isSignalLike, readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { raisedTabStyle, trayStyle, underlineTabStyle } from "./choices-helpers";
import { createSlidingIndicator } from "./sliding-indicator";
import { createTabGeometry } from "./tab-geometry";
import { uiarcTheme } from "./styles";

export interface UIArcTabsProps extends HeadlessTabsProps {}

function tabItems(props: UIArcTabsProps): () => TabItem[] {
  return () => {
    const raw = readReactive<TabItem[]>(props.tabs, []);
    return Array.isArray(raw) ? raw : [];
  };
}

function activeTabValue(props: UIArcTabsProps, local: { get: () => string; set: (v: string) => void }): () => string {
  return () => {
    if (props.value !== undefined) return String(readReactive(props.value, ""));
    return local.get();
  };
}

/** UIArc tabs: 18px tray, p4, measured raised Surface+Border+Resting indicator. */
export function UIArcTabs(props: UIArcTabsProps): unknown {
  const { t, reduce } = uiarcTheme();
  const local = signal(props.defaultValue ?? "");
  const items = tabItems(props);
  const valueNow = activeTabValue(props, local);
  const activeIndex = (): number => {
    const list = items();
    if (list.length === 0) return -1;
    const current = valueNow();
    const idx = list.findIndex((tab) => tab.value === current);
    return idx >= 0 ? idx : 0;
  };
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec =>
      trayStyle(t(), reduce(), 4, 4, t().surfaceMuted, {
        alignSelf: "start",
        position: "relative",
      }),
    props.listStyle
  );
  const tabStyle = mergeStyle(
    (): StyleSpec => raisedTabStyle(t(), reduce(), t().accentStrong, 14, true),
    props.tabStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
      zIndex: 1,
    }),
    props.labelStyle
  );
  const geometry = createTabGeometry({
    items,
    activeIndex,
    listStyle,
    tabStyle,
    activeTabStyle: props.activeTabStyle,
    labelStyle,
  });
  const indicator = createSlidingIndicator({
    kind: "raised",
    activeIndex,
    count: () => items().length,
    radius: 14,
    measure: () => geometry(activeIndex()),
  });
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
    }),
    props.panelStyle
  );
  const contentStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.contentStyle
  );
  return (
    <HeadlessTabs
      {...props}
      style={style}
      listStyle={listStyle}
      listLeading={indicator.node}
      listRef={indicator.listRef}
      tabRef={(_tab, index) => indicator.itemRef(index)}
      value={props.value !== undefined ? props.value : local}
      tabStyle={tabStyle}
      activeTabStyle={props.activeTabStyle ?? {}}
      labelStyle={labelStyle}
      panelStyle={panelStyle}
      contentStyle={contentStyle}
      onChange={(value) => {
        if (props.value === undefined) {
          local.set(value);
          if (props.onChange) props.onChange(value);
          return;
        }
        if (props.onChange) {
          props.onChange(value);
          return;
        }
        if (isSignalLike<string>(props.value)) (props.value as any).set(value);
      }}
    />
  );
}

/** UIArc underline tabs: 2px Foreground measured sliding bar, neutral text colors. */
export function UIArcTabsUnderline(props: UIArcTabsProps): unknown {
  const { t, reduce } = uiarcTheme();
  const local = signal(props.defaultValue ?? "");
  const items = tabItems(props);
  const valueNow = activeTabValue(props, local);
  const activeIndex = (): number => {
    const list = items();
    if (list.length === 0) return -1;
    const current = valueNow();
    const idx = list.findIndex((tab) => tab.value === current);
    return idx >= 0 ? idx : 0;
  };
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      alignSelf: "start",
      position: "relative",
      gap: 4,
      borderWidth: 0,
      borderBottomWidth: 1,
      borderColor: t().borderSubtle,
      w: "fit",
    }),
    props.listStyle
  );
  const tabStyle = mergeStyle(
    (): StyleSpec => underlineTabStyle(t(), reduce()),
    props.tabStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
      zIndex: 1,
    }),
    props.labelStyle
  );
  const geometry = createTabGeometry({
    items,
    activeIndex,
    listStyle,
    tabStyle,
    activeTabStyle: props.activeTabStyle,
    labelStyle,
  });
  const indicator = createSlidingIndicator({
    kind: "underline",
    activeIndex,
    count: () => items().length,
    radius: 0,
    measure: () => geometry(activeIndex()),
  });
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
    }),
    props.panelStyle
  );
  const contentStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.contentStyle
  );
  return (
    <HeadlessTabs
      {...props}
      style={style}
      listStyle={listStyle}
      listLeading={indicator.node}
      listRef={indicator.listRef}
      tabRef={(_tab, index) => indicator.itemRef(index)}
      value={props.value !== undefined ? props.value : local}
      tabStyle={tabStyle}
      activeTabStyle={props.activeTabStyle ?? {}}
      labelStyle={labelStyle}
      panelStyle={panelStyle}
      contentStyle={contentStyle}
      onChange={(value) => {
        if (props.value === undefined) {
          local.set(value);
          if (props.onChange) props.onChange(value);
          return;
        }
        if (props.onChange) {
          props.onChange(value);
          return;
        }
        if (isSignalLike<string>(props.value)) (props.value as any).set(value);
      }}
    />
  );
}
