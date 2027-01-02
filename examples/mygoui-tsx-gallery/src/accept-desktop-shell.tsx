import { Box, Column, Draw, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  ThemeScope,
  UIArcAccentSwatches,
  UIArcBadge,
  UIArcButton,
  UIArcCard,
  UIArcFlyoutSurface,
  UIArcIcon,
  UIArcKeyValue,
  UIArcPropertyList,
  UIArcScaffold,
  UIArcScrollArea,
  UIArcSeparator,
  UIArcSidebar,
  UIArcSidebarToggle,
  UIArcSplitPane,
  UIArcStatCard,
  UIArcStatusBar,
  UIArcThemeSwitch,
  UIArcThemeUtilities,
  UIArcTitleBar,
  UIArcToolbarBar,
  createAppearance,
  themedTokens,
  useTokens,
  type Appearance,
  type SidebarNavGroup,
  type SidebarNavItem,
} from "mygoui-tsx";

const TRAFFIC = ["#ff5f57", "#febc2e", "#28c840"];

const SCROLL_EVENTS = [
  "Review requested",
  "Build started",
  "Tests passed",
  "Release approved",
  "Deploy started",
  "Health check passed",
  "Deploy complete",
  "Release published",
  "Branch archived",
];

const SCAFFOLD_ITEMS: SidebarNavItem[] = [
  { id: "Overview", label: "Overview", icon: "LayoutGrid" },
  { id: "Metrics", label: "Metrics", icon: "Activity" },
  { id: "Settings", label: "Settings", icon: "Settings" },
];

// Reference backdrop is painted natively (angle 125 teal→violet gradient with
// a 16px white .22 checker) and is decorative, so it carries no accessible name.
const CHECKER_GRADIENT_LAYERS = [
  {
    shape: "rect",
    x: 0,
    y: 0,
    w: 1,
    h: 1,
    radius: 14,
    fill: { type: "linear", from: "#44bcb2", to: "#a08be9", angle: 125 },
  },
  {
    shape: "rect",
    x: 0,
    y: 0,
    w: 1,
    h: 1,
    radius: 14,
    fill: { type: "checker", cell: 16, colorA: "#00000000", colorB: "#ffffff38" },
  },
] as const;

function noteStyle(t: () => any): StyleSpec {
  return { fg: t().textMuted, fontSize: 12, lineHeight: 1.45, noWrap: false };
}

/** Mirrors refW13ThemeUtilities' Peek reads for displayed text while writes
 * still update the shared appearance observed reactively by ThemeSwitch. */
function frozenDisplayAppearance(app: Appearance): Appearance {
  const wrap = (sig: any) => ({
    get: () => sig.peek(),
    peek: () => sig.peek(),
    set: (v: any) => sig.set(v),
    update: (fn: any) => sig.update(fn),
  });
  return {
    dark: wrap(app.dark),
    accent: wrap(app.accent),
    reduceMotion: wrap(app.reduceMotion),
    spacing: wrap(app.spacing),
  };
}

function ScopedDarkCardW13(): unknown {
  const t = useTokens();
  return (
    <UIArcCard
      title="Scoped dark ThemeScope"
      description="Subtree renders independently of the outer window theme."
      style={{ w: "fill", minW: 0 }}
    >
      <Text style={(): StyleSpec => ({ fg: t.textSecondary, fontSize: 12, noWrap: true })}>
        Resolved: mygoui
      </Text>
    </UIArcCard>
  );
}

export interface DesktopShellAcceptProps {
  component: string;
  dark: boolean;
  pick: string;
}

/** Deterministic deep acceptance stages for Wave 13 UIArc Desktop & Shell. */
export function DesktopShellAccept(props: DesktopShellAcceptProps): unknown {
  const { component, dark, pick } = props;
  const app = createAppearance({ dark, accent: "Neutral" });
  const t = (): any => themedTokens(app);

  // --- title-bar ---
  const shareCount = signal(0);
  const titleBorderless = pick === "borderless";
  const titleControls = pick === "controls" || pick.startsWith("hover-min") || pick.startsWith("pressed-min") || pick === "hover-maximize" || pick === "pressed-maximize" || pick === "hover-close" || pick === "pressed-close";

  // --- scaffold ---
  const scaffoldCollapsed = signal(pick === "collapsed");
  const scaffoldSelected = signal(pick === "selected-metrics" ? "Metrics" : "Overview");

  // --- sidebar ---
  // Reference fixtures always start from inbox and drive selection through
  // interaction; the readout stays at its initial value like the reference
  // Peek() construction.
  const sidebarSelected = signal("inbox");
  const sidebarGroups: SidebarNavGroup[] = [
    {
      id: "mail",
      label: "Mailbox",
      count: "3",
      open: pick !== "collapsed",
      items: [
        { id: "inbox", label: "Inbox", icon: "Inbox", badge: "4" },
        { id: "sent", label: "Sent", icon: "Send" },
        { id: "drafts", label: "Drafts", icon: "FileText" },
      ],
    },
  ];
  const sidebarRenderIcon = (item: SidebarNavItem) => (
    <UIArcIcon name={(item.icon || "FileText") as any} size={16} />
  );

  // --- split-pane ---
  // Always start at 220 and let the fixture drag/keyboard actions produce the
  // reference states (limits clamp the shown pane to 209 first).
  const splitSize = signal(220);

  // --- toolbar-and-status-bar ---
  const tbStatus = signal("Ready");
  const tbSaves = signal(0);
  const tbDisabled = pick === "disabled";

  // --- flyout ---
  const flyoutOpen = signal(pick === "open");
  // Reference readout is rendered from the initial Peek value and stays put.
  const flyoutReadout = pick === "open" ? "flyout: open" : "flyout: closed";

  // --- theme-and-utilities ---
  const themeAccent = pick === "selected-blue" ? "Blue" : "Neutral";
  const themeDarkApp = pick === "toggled-theme";
  const themeApp = createAppearance({ dark: dark || themeDarkApp, accent: themeAccent as any });
  if (pick === "toggled-motion") themeApp.reduceMotion.set(true);
  const themeDisplayApp = frozenDisplayAppearance(themeApp);

  // --- blocks-and-chrome ---
  const statOnly = pick === "stat-only";
  const listOnly = pick === "list-only";
  const firstDelta = pick === "no-delta" ? "" : "+8.4%";
  const secondDelta = pick === "danger" ? "-3.1%" : pick === "neutral" ? "0.0%" : "-3.1%";
  const secondTrend = pick === "danger" ? "danger" : pick === "neutral" ? "neutral" : "success";
  const firstCaption = pick === "no-caption" ? "" : "Across 14 clusters";

  const renderScrollColumn = (title: string, transparent: boolean) => (
    <Column style={{ direction: "vertical", grow: 1, basis: 240, minW: 0, gap: 8 }}>
      <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
        {title}
      </Text>
      <Box
        style={(): StyleSpec => ({
          position: "relative",
          w: "fill",
          minW: 0,
          h: 212,
          minH: 212,
          radius: 14,
          borderWidth: 1,
          borderColor: t().border,
          overflow: "clip",
          bg: transparent ? "#00000000" : t().surface,
          shrink: 0,
        })}
      >
        {transparent ? (
          <Draw
            accessHidden
            layers={CHECKER_GRADIENT_LAYERS as any}
            style={(): StyleSpec => ({
              position: "absolute",
              top: -1,
              left: -1,
              right: -1,
              bottom: -1,
            })}
          />
        ) : null}
        <UIArcScrollArea
          label={title + " activity"}
          fadeEdges
          fadeColor={transparent ? undefined : t().surface}
          style={(): StyleSpec => ({ w: "fill", h: "fill" })}
        >
          <Column style={{ w: "fill", minW: 0, p: 12, gap: 6 }}>
            {SCROLL_EVENTS.map((event, i) => (
              <Row
                key={event}
                style={(): StyleSpec => ({
                  direction: "horizontal",
                  align: "center",
                  w: "fill",
                  minW: 0,
                  h: 38,
                  minH: 38,
                  px: 10,
                  gap: 10,
                  radius: 8,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surface,
                  shrink: 0,
                })}
              >
                <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
                  {"09:" + String(12 + 4 * i).padStart(2, "0")}
                </Text>
                <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, noWrap: true, grow: 1, minW: 0 })}>
                  {event}
                </Text>
              </Row>
            ))}
          </Column>
        </UIArcScrollArea>
      </Box>
    </Column>
  );

  return (
    <Column style={{ w: "fill", minW: 0, gap: 12, align: "start" }}>
      {component === "title-bar" ? (
        <Column style={{ w: "fill", minW: 0, gap: 12, align: "start" }}>
          <Column
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              radius: 16,
              borderWidth: 1,
              borderColor: t().border,
              bg: t().surface,
              overflow: "clip",
              gap: 0,
            })}
          >
            <UIArcTitleBar
              title={"Workspace \u00b7 Preview"}
              minHeight={48}
              embedded
              borderless={titleBorderless}
              showWindowControls={titleControls}
              minimizeLabel="Minimize"
              maximizeLabel="Maximize"
              closeLabel="Close"
              leading={
                <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
                  {TRAFFIC.map((color) => (
                    <Box key={color} style={{ w: 11, h: 11, minW: 11, minH: 11, radius: 9999, bg: color, shrink: 0 }} />
                  ))}
                </Row>
              }
              trailing={
                <UIArcButton
                  label="Share"
                  text="Share"
                  variant="secondary"
                  size="small"
                  onClick={() => shareCount.set(shareCount.get() + 1)}
                />
              }
            />
            <Box style={(): StyleSpec => ({ w: "fill", minW: 0, p: 20 })}>
              <Text style={noteStyle(t)}>
                {"Look at the top of this very Gallery window\u2014powered by TitleBar + WindowOptions!"}
              </Text>
            </Box>
          </Column>
        </Column>
      ) : component === "scaffold" ? (
        <Box
          style={(): StyleSpec => ({
            w: "fill",
            minW: 0,
            h: 300,
            minH: 300,
            radius: 16,
            borderWidth: 1,
            borderColor: t().border,
            overflow: "clip",
            bg: t().background,
            shrink: 0,
          })}
        >
          <UIArcScaffold
            label="Embedded desktop shell"
            embedded
            fullWidthTitleBar
            sidebarOpen={() => !scaffoldCollapsed.get()}
            sidebarWidth={224}
            compactBelow={0}
            titleBar={
              <UIArcTitleBar
                title="Desktop Shell"
                minHeight={44}
                embedded
                showWindowControls={false}
                leading={
                  <UIArcSidebarToggle
                    collapsed={scaffoldCollapsed}
                    label="Toggle embedded sidebar"
                  />
                }
              />
            }
            sidebar={
              <UIArcSidebar
                label="Embedded sidebar"
                items={SCAFFOLD_ITEMS}
                selected={scaffoldSelected}
                collapsible={false}
                width={224}
                renderIcon={(item: SidebarNavItem) => (
                  <UIArcIcon name={(item.icon || "LayoutGrid") as any} size={16} />
                )}
                style={(): StyleSpec => ({ w: "fill", h: "fill" })}
              />
            }
            style={(): StyleSpec => ({ w: "fill", h: "fill" })}
          >
            <Column style={{ p: 20, gap: 8, w: "fill", minW: 0 }}>
              <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: true })}>
                {/* Reference fixture reads selected.Peek(): the readout stays at
                    its initial pick value while clicks/keyboard still update selection. */}
                {() => "Active pane: " + scaffoldSelected.peek()}
              </Text>
              <Text style={noteStyle(t)}>
                Click the toggle icon in the embedded header to collapse/expand the sidebar.
              </Text>
            </Column>
          </UIArcScaffold>
        </Box>
      ) : component === "sidebar" ? (
        <Column style={{ w: "fill", minW: 0, gap: 10, align: "start" }}>
          <Box
            style={(): StyleSpec => ({
              w: 240,
              minW: 240,
              h: 240,
              minH: 240,
              radius: 16,
              borderWidth: 1,
              borderColor: t().border,
              overflow: "clip",
              bg: t().background,
              shrink: 0,
            })}
          >
            <UIArcSidebar
              label="Mail folders"
              borderless
              fadeEdges
              selected={sidebarSelected}
              collapsible={false}
              groups={sidebarGroups}
              renderIcon={sidebarRenderIcon}
              style={(): StyleSpec => ({ w: "fill", h: "fill", bg: t().background })}
            />
          </Box>
          <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
            Selected folder: inbox
          </Text>
        </Column>
      ) : component === "split-pane" ? (
        <Column style={{ w: "fill", minW: 0, gap: 10, align: "start" }}>
          <Box
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              h: 180,
              minH: 180,
              radius: 16,
              borderWidth: 1,
              borderColor: t().border,
              bg: t().surface,
              overflow: "clip",
              shrink: 0,
            })}
          >
            <UIArcSplitPane
              size={splitSize}
              minSize={120}
              secondMin={160}
              maxSize={420}
              collapsed={pick === "collapsed"}
              step={10}
              gripAlways
              style={(): StyleSpec => ({ w: "fill", h: "fill", gap: 0 })}
              first={
                <Box style={{ p: 16 }}>
                  <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
                    Leading pane
                  </Text>
                </Box>
              }
              second={
                <Box style={{ p: 16 }}>
                  <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: 14, noWrap: true })}>
                    Drag the centered divider grip
                  </Text>
                </Box>
              }
            />
          </Box>
          <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
            Leading pane: 220px
          </Text>
        </Column>
      ) : component === "scroll-area" ? (
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "start", gap: 12, wrap: true }}>
          {renderScrollColumn("Solid surface", false)}
          {renderScrollColumn("Transparent", true)}
        </Row>
      ) : component === "toolbar-and-status-bar" ? (
        <Column style={{ w: "fill", minW: 0, gap: 12, align: "start" }}>
          <Column
            style={(): StyleSpec => ({
              w: "fill",
              minW: 0,
              radius: 14,
              borderWidth: 1,
              borderColor: t().border,
              bg: t().surface,
              overflow: "clip",
              gap: 0,
            })}
          >
            <UIArcToolbarBar label="Demo toolbar">
              <UIArcButton
                label="New file"
                text="New file"
                variant="primary"
                size="small"
                disabled={tbDisabled}
                onClick={() => {
                  tbSaves.set(tbSaves.get() + 1);
                  tbStatus.set("Created");
                }}
              />
              <UIArcButton
                label="Format"
                text="Format"
                variant="secondary"
                size="small"
                onClick={() => tbStatus.set("Formatted")}
              />
              <Box style={{ grow: 1, minW: 0, h: 1 }} />
              <UIArcBadge text="Ready" />
            </UIArcToolbarBar>
            <Box style={{ p: 20, w: "fill", minW: 0 }}>
              <Column
                style={(): StyleSpec => ({
                  w: "fill",
                  minW: 0,
                  py: 16,
                  px: 20,
                  radius: 12,
                  borderWidth: 1,
                  borderColor: t().borderSubtle,
                  bg: t().surfaceMuted,
                  fg: t().foreground,
                  shrink: 0,
                })}
              >
                <Text style={(): StyleSpec => ({ fontSize: 12, noWrap: false })}>ZStack base layer</Text>
              </Column>
            </Box>
            <UIArcStatusBar label="Demo status">
              <Text style={(): StyleSpec => ({ fontWeight: 500 })}>main*</Text>
              <UIArcSeparator orientation="vertical" />
              <Text>UTF-8</Text>
              <Box style={{ grow: 1, minW: 0, h: 1 }} />
              <Text>Ln 42, Col 8</Text>
            </UIArcStatusBar>
          </Column>
          <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
            {/* Reference fixture reads status.Peek()/saves.Peek(): the readout
                stays at its initial values while button clicks still update signals. */}
            {() => "toolbar: " + tbStatus.peek() + " / " + tbSaves.peek() + " saves"}
          </Text>
        </Column>
      ) : component === "flyout" ? (
        <Column style={{ w: "fill", minW: 0, gap: 12, align: "start" }}>
          <UIArcButton
            label="Open flyout"
            text="Open flyout"
            variant="secondary"
            size="small"
            onClick={() => flyoutOpen.set(!flyoutOpen.get())}
          />
          <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
            {flyoutReadout}
          </Text>
          <Show when={() => flyoutOpen.get()}>
            <UIArcFlyoutSurface
              title="Quick Inspector"
              description="Panel details appear here."
              showClose
              closeLabel="Close"
              onClose={() => flyoutOpen.set(false)}
              style={{ w: 280, minW: 280, maxW: 280, h: 180 }}
              footer={[
                <Box style={{ grow: 1, minW: 0, h: 1 }} />,
                <UIArcBadge text="Desktop native" tone="sky" pill />,
              ]}
            >
              <Text style={(): StyleSpec => ({ fontSize: 14, noWrap: false })}>Layer: Hero banner</Text>
              <Text style={(): StyleSpec => ({ fontSize: 14, noWrap: false })}>Opacity: 100%</Text>
            </UIArcFlyoutSurface>
          </Show>
        </Column>
      ) : component === "theme-and-utilities" ? (
        <Column style={{ w: "fill", minW: 0, gap: 12, align: "start" }}>
          <UIArcThemeUtilities appearance={themeDisplayApp} />
          <Row style={{ direction: "horizontal", align: "center", gap: 8, minW: 0 }}>
            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>Mode</Text>
            <UIArcThemeSwitch appearance={themeApp} />
          </Row>
          <UIArcAccentSwatches appearance={themeApp} />
          <ThemeScope dark accent="Blue" style={{ w: "fill", minW: 0 }}>
            <ScopedDarkCardW13 />
          </ThemeScope>
        </Column>
      ) : component === "blocks-and-chrome" ? (
        <Column style={{ w: "fill", minW: 0, gap: 12, align: "start" }}>
          <Show when={() => !listOnly}>
            <Row style={{ direction: "horizontal", align: "center", gap: 10, wrap: true, minW: 0, w: "fill" }}>
              <UIArcStatCard
                title="Weekly deploys"
                value="1,284"
                delta={firstDelta}
                caption={firstCaption}
                style={{ grow: 1, basis: 200 }}
              />
              <UIArcStatCard
                title="P99 latency"
                value="18 ms"
                delta={secondDelta}
                trend={secondTrend}
                caption="us-east-1 edge"
                style={{ grow: 1, basis: 200 }}
              />
            </Row>
          </Show>
          <Show when={() => !statOnly}>
            <UIArcPropertyList style={{ w: "fill" }}>
              <UIArcKeyValue label="Default accent" value="Neutral" />
              <UIArcSeparator />
              <UIArcKeyValue label="ConfirmFlow guard" value="Built-in AlertDialog" />
            </UIArcPropertyList>
          </Show>
        </Column>
      ) : null}
    </Column>
  );
}
