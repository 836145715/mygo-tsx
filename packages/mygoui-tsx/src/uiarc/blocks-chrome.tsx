import { Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessInspector,
  type InspectorSection,
  type SidebarNavGroup,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { UIArcDocumentTabs } from "./document-tabs";
import type { DocumentTab } from "../headless/workspace/index";
import { UIArcScaffold } from "./scaffold";
import { UIArcSidebar } from "./sidebar";
import { UIArcStatusBar, UIArcToolbarBar, type StatusBarItem } from "./toolbar-status-bar";
import { UIArcTitleBar } from "./title-bar";
import { uiarcMotion, uiarcTheme } from "./styles";
import { alpha, TypeScale as Scale } from "../theme";
import { readReactive, strOf } from "../shared/reactive";

export interface UIArcStatCardProps {
  title?: Reactive<string>;
  value?: Reactive<string | number>;
  delta?: string;
  trend?: "neutral" | "success" | "danger";
  caption?: string;
  /** Optional bottom slot (for example a Sparkline trend footer). */
  footer?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Reference StatCard: Card surface with 14px secondary title, trend pill, 22/500 tabular value and caption/footer. */
export function UIArcStatCard(props: UIArcStatCardProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const delta = () => (props.delta === undefined ? "" : String(props.delta));
  const toneOf = (): "success" | "danger" | "neutral" => {
    if (props.trend === "success" || props.trend === "danger") return props.trend;
    const trimmed = delta().trim();
    if (trimmed.startsWith("+")) return "success";
    if (trimmed.startsWith("-")) return "danger";
    return "neutral";
  };
  const toneColor = () => {
    const tk = t();
    switch (toneOf()) {
      case "success":
        return tk.success;
      case "danger":
        return tk.danger;
      default:
        return tk.textSecondary;
    }
  };
  return (
    <Column
      style={mergeStyle(
        (): StyleSpec => {
          const tk = t();
          return {
            p: 20,
            gap: 16,
            radius: 26,
            borderWidth: 1,
            borderColor: tk.border,
            bg: tk.surface,
            fg: tk.foreground,
            shadow: tk.shadows.resting,
            shrink: 0,
            animate: uiarcMotion(reduce()),
          };
        },
        props.style
      )}
      hidden={props.hidden}
      key={props.key}
    >
      <Column style={{ gap: 4, minW: 0 }}>
        <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween", gap: 10, minW: 0 }}>
          <Text
            style={(): StyleSpec => ({
              fg: t().textSecondary,
              fontSize: Scale.sm,
              fontWeight: Scale.bodyWeight,
              noWrap: true,
              singleLine: true,
              minW: 0,
              grow: 1,
            })}
          >
            {() => strOf(props.title)}
          </Text>
          <Show when={() => delta() !== ""}>
            <Row
              style={(): StyleSpec => ({
                direction: "horizontal",
                align: "center",
                px: 8,
                py: 2,
                radius: 9999,
                bg: alpha(toneColor(), 0.16),
                shrink: 0,
              })}
            >
              <Text
                style={(): StyleSpec => ({
                  fg: toneColor(),
                  fontSize: Scale.xs,
                  fontWeight: Scale.labelWeight,
                  noWrap: true,
                  fontFeatures: "tnum",
                })}
              >
                {delta}
              </Text>
            </Row>
          </Show>
        </Row>
      </Column>
      <Column style={{ gap: 6, minW: 0 }}>
        <Row style={{ direction: "horizontal", align: "baseline", gap: 8, wrap: true }}>
          <Text
            style={(): StyleSpec => ({
              fg: t().foreground,
              fontSize: Scale.xl,
              fontWeight: Scale.headingWeight,
              fontFeatures: "tnum",
              letterSpacing: -0.5,
              noWrap: true,
            })}
          >
            {() => String(readReactive(props.value, ""))}
          </Text>
        </Row>
        <Show when={() => props.caption !== undefined && props.caption !== ""}>
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontSize: Scale.xs,
              noWrap: false,
            })}
          >
            {props.caption || ""}
          </Text>
        </Show>
      </Column>
      <Show when={() => props.footer !== undefined && props.footer !== null}>
        <Column style={{ w: "fill", minW: 0 }}>{props.footer}</Column>
      </Show>
    </Column>
  );
}

export interface UIArcPropertyListProps {
  children?: unknown;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Reference PropertyList: padded Surface group container for KeyValue rows. */
export function UIArcPropertyList(props: UIArcPropertyListProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  return (
    <Column
      role="group"
      label="Properties"
      style={mergeStyle(
        (): StyleSpec => {
          const tk = t();
          return {
            w: "fill",
            minW: 0,
            p: 16,
            gap: 12,
            radius: 16,
            borderWidth: 1,
            borderColor: tk.border,
            bg: tk.surface,
            fg: tk.foreground,
            animate: uiarcMotion(reduce()),
          };
        },
        props.style
      )}
      hidden={props.hidden}
      key={props.key}
    >
      {props.children}
    </Column>
  );
}

export interface UIArcKeyValueProps {
  label: Reactive<string>;
  value: Reactive<string | number>;
  style?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  key?: string | number;
}

/** Reference KeyValue: muted 14px label with Medium tabular-nums right value. */
export function UIArcKeyValue(props: UIArcKeyValueProps): unknown {
  const { t } = uiarcTheme();
  return (
    <Row
      style={mergeStyle(
        (): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          gap: 12,
          justify: "spaceBetween",
          w: "fill",
          minW: 0,
        }),
        props.style
      )}
      key={props.key}
    >
      <Text
        style={mergeStyle(
          (): StyleSpec => ({
            fg: t().textMuted,
            fontSize: Scale.sm,
            noWrap: true,
            singleLine: true,
            minW: 0,
          }),
          props.labelStyle
        )}
      >
        {() => strOf(props.label)}
      </Text>
      <Text
        style={mergeStyle(
          (): StyleSpec => ({
            fg: t().foreground,
            fontSize: Scale.sm,
            fontWeight: Scale.labelWeight,
            fontFeatures: "tnum",
            noWrap: true,
            singleLine: true,
            maxLines: 1,
            shrink: 0,
          }),
          props.valueStyle
        )}
      >
        {() => String(readReactive(props.value, ""))}
      </Text>
    </Row>
  );
}

export interface UIArcBlocksChromeProps {
  label?: Reactive<string>;
  onWindowAction?: (action: "minimize" | "maximize" | "close") => void;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const NAV_GROUPS: SidebarNavGroup[] = [
  {
    id: "explorer",
    label: "EXPLORER",
    items: [
      { id: "app", label: "App.tsx", icon: "A" },
      { id: "theme", label: "theme.ts", icon: "T" },
      { id: "readme", label: "README.md", icon: "R", badge: "!" },
    ],
  },
  {
    id: "workspace",
    label: "WORKSPACE",
    items: [
      { id: "search", label: "Search", icon: "S" },
      { id: "settings", label: "Settings", icon: "G" },
    ],
  },
];

const DEFAULT_TABS: DocumentTab[] = [
  { id: "app", title: "App.tsx" },
  { id: "theme", title: "theme.ts", dirty: true },
  { id: "readme", title: "README.md", closable: true },
];

const DEFAULT_INSPECTOR: InspectorSection[] = [
  {
    id: "layout",
    title: "LAYOUT",
    rows: [
      { id: "width", label: "Width", value: "fill" },
      { id: "height", label: "Height", value: "420" },
      { id: "padding", label: "Padding", value: "8" },
    ],
  },
  {
    id: "theme",
    title: "THEME",
    rows: [
      { id: "mode", label: "Mode", value: "auto" },
      { id: "accent", label: "Accent", value: "Violet" },
    ],
  },
];

/**
 * UIArc desktop chrome composition: window title bar, toolbar, file sidebar,
 * document tabs, editor surface, inspector and status bar built from the
 * reusable UIArc/Headless workspace components. Internal state handles tab
 * selection/close/add, sidebar selection, toolbar commands and a live status
 * message; window control buttons report intent via `onWindowAction`.
 */
export function UIArcBlocksChrome(props: UIArcBlocksChromeProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const activeFile = signal("app");
  const tabs = signal<DocumentTab[]>([...DEFAULT_TABS]);
  const activeTab = signal("app");
  const inspectorOpen = signal(true);
  const sidebarOpen = signal(true);
  const status = signal("Ready");
  const nextTab = signal(3);

  const fileContent = (): string => {
    switch (activeTab.get()) {
      case "theme":
        return "export const palette = createAppearance({ dark: false, accent: \"Violet\" });";
      case "readme":
        return "# Acme Studio\nA token-driven desktop workspace composition.";
      default:
        return "export default function App() {\n  return <UIArcScaffold ... />;\n}";
    }
  };
  const statusItems = (): StatusBarItem[] => [
    { id: "branch", label: "main", tone: "accent" },
    { id: "state", label: status.get(), tone: "neutral" },
    { id: "theme", label: "Light / Violet", tone: "success" },
  ];
  const onAddTab = () => {
    const n = nextTab.get();
    nextTab.set(n + 1);
    const id = "untitled-" + n;
    tabs.set([...tabs.get(), { id, title: "Untitled-" + n + ".tsx", dirty: true }]);
    activeTab.set(id);
    status.set("Created new file");
  };
  const onCloseTab = (id: string) => {
    const list = tabs.get();
    const index = list.findIndex((tab) => tab.id === id);
    if (index < 0) return;
    const next = list.filter((tab) => tab.id !== id);
    tabs.set(next);
    if (activeTab.get() === id) {
      const fallback = next[Math.min(index, next.length - 1)]?.id ?? "";
      activeTab.set(fallback);
      activeFile.set(fallback);
    }
    status.set("Closed tab");
  };
  const onSelectTab = (id: string) => {
    activeTab.set(id);
    activeFile.set(id);
    status.set("Opened " + id);
  };
  const onSelectNav = (id: string) => {
    activeFile.set(id);
    if (tabs.get().some((tab) => tab.id === id)) activeTab.set(id);
    status.set("Selected " + id);
  };
  const inspectorStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
      p: 0,
      bg: "#00000000",
    }),
    undefined
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 600,
      noWrap: true,
    }),
    undefined
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    undefined
  );
  const valueStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.xs,
      fontFeatures: "tnum",
      noWrap: true,
    }),
    undefined
  );
  const sectionTitleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: 600,
      letterSpacing: 0.4,
      noWrap: true,
    }),
    undefined
  );
  const contentStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontFamily: "monospace",
      lineHeight: 1.5,
      noWrap: false,
    }),
    undefined
  );
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      h: 420,
      gap: 0,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const titleBar = (
    <UIArcTitleBar
      title="Acme Studio"
      subtitle="workspace.tsx"
      showWindowControls
      onMinimize={() => {
        status.set("Minimized");
        if (props.onWindowAction) props.onWindowAction("minimize");
      }}
      onMaximize={() => {
        status.set("Maximized");
        if (props.onWindowAction) props.onWindowAction("maximize");
      }}
      onClose={() => {
        status.set("Close requested");
        if (props.onWindowAction) props.onWindowAction("close");
      }}
    />
  );
  const toolbar = (
    <UIArcToolbarBar
      label="Workspace toolbar"
      leading={
        <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
          <UIArcButton
            label="New file"
            text="New"
            variant="secondary"
            size="small"
            onClick={onAddTab}
          />
          <UIArcButton
            label="Save file"
            text="Save"
            variant="ghost"
            size="small"
            onClick={() => status.set("Saved " + activeTab.get())}
          />
          <UIArcButton
            label="Toggle inspector"
            text={() => (inspectorOpen.get() ? "Hide inspector" : "Show inspector")}
            variant="ghost"
            size="small"
            onClick={() => inspectorOpen.set(!inspectorOpen.get())}
          />
        </Row>
      }
      trailing={
        <UIArcButton
          label="Toggle sidebar"
          text={() => (sidebarOpen.get() ? "Hide sidebar" : "Show sidebar")}
          variant="ghost"
          size="small"
          onClick={() => sidebarOpen.set(!sidebarOpen.get())}
        />
      }
    >
      <Text style={labelStyle}>{() => "Editing " + (activeFile.get() || "nothing")}</Text>
    </UIArcToolbarBar>
  );
  const sidebar = (
    <UIArcSidebar
      label="Workspace files"
      title="FILES"
      groups={NAV_GROUPS}
      selected={() => activeFile.get()}
      onSelect={(id: string) => onSelectNav(id)}
      width={172}
      collapsedWidth={52}
    />
  );
  const inspector = (
    <HeadlessInspector
      label="Inspector"
      title="Inspector"
      sections={DEFAULT_INSPECTOR}
      style={inspectorStyle}
      titleStyle={titleStyle}
      sectionTitleStyle={sectionTitleStyle}
      labelStyle={labelStyle}
      valueStyle={valueStyle}
    />
  );
  const statusBar = <UIArcStatusBar label="Editor status" items={statusItems} />;
  const main = (
    <Column style={{ w: "fill", minW: 0, minH: 0, h: "fill", gap: 8 }}>
      <UIArcDocumentTabs
        label="Open files"
        tabs={tabs}
        value={activeTab}
        maxVisible={3}
        addable
        onChange={onSelectTab}
        onClose={onCloseTab}
        onAdd={onAddTab}
      />
      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          h: "fill",
          minH: 120,
          p: 10,
          gap: 6,
          radius: 10,
          borderWidth: 1,
          borderColor: t().borderSubtle,
          bg: t().surface,
        })}
      >
        <Text style={labelStyle}>{() => (activeTab.get() || "No file")}</Text>
        <Text style={contentStyle}>{fileContent}</Text>
      </Column>
    </Column>
  );
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      <UIArcScaffold
        label={props.label ?? "Desktop chrome workspace"}
        titleBar={titleBar}
        toolbar={toolbar}
        sidebar={sidebar}
        inspector={inspector}
        statusBar={statusBar}
        sidebarOpen={sidebarOpen}
        inspectorOpen={inspectorOpen}
        sidebarWidth={172}
        inspectorWidth={160}
        style={{ w: "fill", h: "fill" }}
      >
        {main}
      </UIArcScaffold>
    </Column>
  );
}
