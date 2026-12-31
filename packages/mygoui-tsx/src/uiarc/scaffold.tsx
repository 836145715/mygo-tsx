import { Column, Show } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessWorkspace,
  type HeadlessWorkspaceProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcScaffoldProps {
  label?: Reactive<string>;
  titleBar?: unknown;
  toolbar?: unknown;
  sidebar?: unknown;
  inspector?: unknown;
  statusBar?: unknown;
  fullWidthTitleBar?: boolean;
  embedded?: boolean;
  sidebarWidth?: number;
  inspectorWidth?: number;
  sidebarOpen?: Reactive<boolean>;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  inspectorOpen?: Reactive<boolean>;
  defaultInspectorOpen?: boolean;
  onInspectorOpenChange?: (open: boolean) => void;
  compactBelow?: number;
  style?: StyleSpec | (() => StyleSpec);
  titleBarStyle?: StyleSpec | (() => StyleSpec);
  toolbarStyle?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  workspaceStyle?: StyleSpec | (() => StyleSpec);
  sidebarStyle?: StyleSpec | (() => StyleSpec);
  mainStyle?: StyleSpec | (() => StyleSpec);
  inspectorStyle?: StyleSpec | (() => StyleSpec);
  statusBarStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

/**
 * UIArc scaffold: full application frame combining optional title bar,
 * toolbar, sidebar + main + inspector workspace body and status bar. Uses
 * token surfaces and the native `windowSize()` breakpoint to stack panes on
 * narrow windows.
 */
export function UIArcScaffold(props: UIArcScaffoldProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        w: "fill",
        h: "fill",
        minW: 0,
        minH: 0,
        gap: 0,
        radius: 0,
        borderWidth: 0,
        bg: tk.background,
        fg: tk.foreground,
        overflow: "clip",
        animate: uiarcMotion(reduce()),
      };
    },
    props.style
  );
  const titleBarStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 0,
      borderWidth: 0,
    }),
    props.titleBarStyle
  );
  const toolbarStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      p: 6,
      gap: 6,
      borderWidth: 0,
    }),
    props.toolbarStyle
  );
  const workspaceStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      h: "fill",
      gap: 0,
      align: "stretch",
    }),
    props.workspaceStyle
  );
  const sidebarStyle = mergeStyle(
    (): StyleSpec => ({
      w: props.sidebarWidth ?? 224,
      minW: 0,
      align: "stretch",
      gap: 0,
      p: 0,
      bg: "#00000000",
      borderWidth: 0,
    }),
    props.sidebarStyle
  );
  const mainStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      minH: 0,
      gap: 0,
      p: 0,
      bg: "#00000000",
    }),
    props.mainStyle
  );
  const inspectorStyle = mergeStyle(
    (): StyleSpec => ({
      w: props.inspectorWidth ?? 260,
      minW: 0,
      align: "stretch",
      gap: 0,
      p: 0,
      bg: "#00000000",
      borderWidth: 0,
    }),
    props.inspectorStyle
  );
  const statusBarStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      p: 0,
      gap: 0,
      borderWidth: 0,
    }),
    props.statusBarStyle
  );
  const workspaceProps: HeadlessWorkspaceProps = {
    label: props.label ?? "Application",
    sidebar: props.sidebar,
    sidebarWidth: props.sidebarWidth ?? 224,
    sidebarOpen: props.sidebarOpen,
    defaultSidebarOpen: props.defaultSidebarOpen,
    onSidebarOpenChange: props.onSidebarOpenChange,
    sidebarStyle,
    inspector: props.inspector,
    inspectorWidth: props.inspectorWidth ?? 260,
    inspectorOpen: props.inspectorOpen,
    defaultInspectorOpen: props.defaultInspectorOpen,
    onInspectorOpenChange: props.onInspectorOpenChange,
    compactBelow: props.compactBelow ?? 760,
    style: workspaceStyle,
    mainStyle,
    inspectorStyle,
    disabled: props.disabled,
    children: props.children,
  };
  return (
    <Column
      role="region"
      label={props.label ?? "Application scaffold"}
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => props.titleBar !== undefined && props.titleBar !== null}>
        <Column style={titleBarStyle}>{props.titleBar}</Column>
      </Show>
      <Show when={() => props.toolbar !== undefined && props.toolbar !== null}>
        <Column style={toolbarStyle}>{props.toolbar}</Column>
      </Show>
      <HeadlessWorkspace {...workspaceProps} />
      <Show when={() => props.statusBar !== undefined && props.statusBar !== null}>
        <Column style={statusBarStyle}>{props.statusBar}</Column>
      </Show>
    </Column>
  );
}
