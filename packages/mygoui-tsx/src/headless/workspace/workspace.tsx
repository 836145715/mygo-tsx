import { Column, Row, Show, windowSize } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { boolOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface HeadlessWorkspaceProps {
  label?: Reactive<string>;
  sidebar?: unknown;
  sidebarWidth?: number;
  sidebarOpen?: Reactive<boolean>;
  defaultSidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  inspector?: unknown;
  inspectorWidth?: number;
  inspectorOpen?: Reactive<boolean>;
  defaultInspectorOpen?: boolean;
  onInspectorOpenChange?: (open: boolean) => void;
  /** Stack panes vertically when the window width is below this threshold (0 disables). */
  compactBelow?: number;
  style?: StyleSpec | (() => StyleSpec);
  sidebarStyle?: StyleSpec | (() => StyleSpec);
  mainStyle?: StyleSpec | (() => StyleSpec);
  inspectorStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  children?: unknown;
}

/**
 * Workspace shell: optional sidebar + main content + optional inspector.
 * Slots are supplied by the caller; responsive stacking uses the core
 * `windowSize()` signal so no JS polling or layout measurement is required.
 */
export function HeadlessWorkspace(props: HeadlessWorkspaceProps = {}): unknown {
  const vp = windowSize();
  const sidebarOpen = (): boolean => {
    if (props.sidebarOpen !== undefined) return boolOf(props.sidebarOpen);
    return props.defaultSidebarOpen !== undefined ? props.defaultSidebarOpen : props.sidebar !== undefined;
  };
  const inspectorOpen = (): boolean => {
    if (props.inspectorOpen !== undefined) return boolOf(props.inspectorOpen);
    return props.defaultInspectorOpen !== undefined ? props.defaultInspectorOpen : props.inspector !== undefined;
  };
  const compact = (): boolean => {
    const threshold = props.compactBelow ?? 0;
    return threshold > 0 && vp.get().width < threshold;
  };
  const sidebarWidth = props.sidebarWidth ?? 220;
  const inspectorWidth = props.inspectorWidth ?? 260;

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: compact() ? "vertical" : "horizontal",
      w: "fill",
      h: "fill",
      minW: 0,
      minH: 0,
      align: "stretch",
      gap: 0,
    }),
    props.style
  );
  const sidebarStyle = mergeStyle(
    (): StyleSpec =>
      compact()
        ? { w: "fill", minW: 0, align: "start", gap: 6 }
        : { w: sidebarWidth, minW: 0, shrink: 0, align: "stretch", gap: 6 },
    props.sidebarStyle
  );
  const mainStyle = mergeStyle(
    (): StyleSpec => ({ grow: 1, w: "fill", minW: 0, minH: 0, gap: 6 }),
    props.mainStyle
  );
  const inspectorStyle = mergeStyle(
    (): StyleSpec =>
      compact()
        ? { w: "fill", minW: 0, align: "start", gap: 6 }
        : { w: inspectorWidth, minW: 0, shrink: 0, align: "stretch", gap: 6 },
    props.inspectorStyle
  );

  const hasSidebar = () => props.sidebar !== undefined && props.sidebar !== null;
  const hasInspector = () => props.inspector !== undefined && props.inspector !== null;
  return (
    <Row
      role="region"
      label={props.label ?? "Workspace"}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => hasSidebar() && sidebarOpen()}>
        <Column style={sidebarStyle}>{props.sidebar}</Column>
      </Show>
      <Column style={mainStyle}>{props.children}</Column>
      <Show when={() => hasInspector() && inspectorOpen()}>
        <Column style={inspectorStyle}>{props.inspector}</Column>
      </Show>
    </Row>
  );
}
