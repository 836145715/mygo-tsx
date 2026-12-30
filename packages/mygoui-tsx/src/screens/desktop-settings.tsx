import { Box, Column, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcInput } from "../uiarc/input";
import { UIArcShortcutRecorder } from "../uiarc/shortcut-recorder";
import { UIArcTagInput } from "../uiarc/tag-input";
import { alpha } from "../theme";
import {
  EmptyState,
  ScreenCard,
  ScreenSelect,
  ScreenShell,
  SearchInput,
  SegmentedControl,
  Separator,
  SidebarItem,
  ToggleSwitch,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface DesktopSettingsScreenProps extends CompositionBaseProps {}

interface SettingsSnapshot {
  workspaceName: string;
  region: string;
  launchAtLogin: boolean;
  autoUpdate: boolean;
  domains: string[];
  density: number;
  fontScale: string;
  translucentSidebar: boolean;
  reduceMotion: boolean;
  cmdKey: string;
  inspectorKey: string;
  newWindowKey: string;
  desktopBanners: boolean;
  soundAlerts: boolean;
  digestFreq: string;
  dndSchedule: boolean;
  telemetry: boolean;
  crashReports: boolean;
  auditRetention: string;
}

const SECTION_KEYS: Array<{ category: string; keywords: string }> = [
  { category: "General", keywords: "workspace name region launch login auto update domains" },
  { category: "Appearance", keywords: "density font scale translucent sidebar motion" },
  { category: "Shortcuts", keywords: "keyboard hotkey command palette inspector window" },
  { category: "Notifications", keywords: "banners alerts digest do not disturb" },
  { category: "Privacy", keywords: "telemetry crash reports audit retention cache" },
];

function snapString(s: SettingsSnapshot): string {
  return JSON.stringify(s);
}

/** Source desktop settings app: Preferences (screens_workspace.go). */
export function DesktopSettingsScreen(props: DesktopSettingsScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const collapsed = signal(false);
  const category = signal("General");
  const query = signal("");
  const cacheSizeMB = signal(142);
  const cacheNote = signal("Clear local preview thumbnails (142 MB)");

  const workspaceName = signal("Acme Desktop");
  const region = signal("us-east-1 (Virginia)");
  const launchAtLogin = signal(true);
  const autoUpdate = signal(true);
  const domains = signal<string[]>(["acme.dev", "halden.io"]);
  const density = signal(1);
  const fontScale = signal("100% (Default)");
  const translucentSidebar = signal(true);
  const reduceMotion = signal(false);
  const cmdPaletteKey = signal("Cmd+K");
  const inspectorKey = signal("Cmd+I");
  const newWindowKey = signal("Cmd+Shift+N");
  const desktopBanners = signal(true);
  const soundAlerts = signal(false);
  const digestFreq = signal("Hourly");
  const dndSchedule = signal(true);
  const telemetry = signal(false);
  const crashReports = signal(true);
  const auditRetention = signal("30 days");

  const readSnapshot = (): SettingsSnapshot => ({
    workspaceName: workspaceName.get(),
    region: region.get(),
    launchAtLogin: launchAtLogin.get(),
    autoUpdate: autoUpdate.get(),
    domains: domains.get().slice(),
    density: density.get(),
    fontScale: fontScale.get(),
    translucentSidebar: translucentSidebar.get(),
    reduceMotion: reduceMotion.get(),
    cmdKey: cmdPaletteKey.get(),
    inspectorKey: inspectorKey.get(),
    newWindowKey: newWindowKey.get(),
    desktopBanners: desktopBanners.get(),
    soundAlerts: soundAlerts.get(),
    digestFreq: digestFreq.get(),
    dndSchedule: dndSchedule.get(),
    telemetry: telemetry.get(),
    crashReports: crashReports.get(),
    auditRetention: auditRetention.get(),
  });
  const defaultsSnap = readSnapshot();
  const saved = signal<SettingsSnapshot>(defaultsSnap);

  const isDirty = (): boolean => snapString(readSnapshot()) !== snapString(saved.get());
  const applySnapshot = (s: SettingsSnapshot) => {
    workspaceName.set(s.workspaceName);
    region.set(s.region);
    launchAtLogin.set(s.launchAtLogin);
    autoUpdate.set(s.autoUpdate);
    domains.set(s.domains.slice());
    density.set(s.density);
    fontScale.set(s.fontScale);
    translucentSidebar.set(s.translucentSidebar);
    reduceMotion.set(s.reduceMotion);
    cmdPaletteKey.set(s.cmdKey);
    inspectorKey.set(s.inspectorKey);
    newWindowKey.set(s.newWindowKey);
    desktopBanners.set(s.desktopBanners);
    soundAlerts.set(s.soundAlerts);
    digestFreq.set(s.digestFreq);
    dndSchedule.set(s.dndSchedule);
    telemetry.set(s.telemetry);
    crashReports.set(s.crashReports);
    auditRetention.set(s.auditRetention);
  };

  const matchesFilter = (cat: string, keywords: string): boolean => {
    const q = query.get().trim().toLowerCase();
    if (q === "") return category.get() === cat;
    const haystack = `${cat} ${keywords}`.toLowerCase();
    return q.split(/\s+/).every((field) => haystack.includes(field));
  };
  const hasAnyMatch = (): boolean => SECTION_KEYS.some((sec) => matchesFilter(sec.category, sec.keywords));

  const settingRow = (title: string, desc: string | (() => string), control: unknown) => {
    const descText = typeof desc === "function" ? desc : () => desc;
    return (
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 12 }}>
        <Column style={{ grow: 220, minW: 180, gap: 2 }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: false })}>{title}</Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, lineHeight: 1.4, noWrap: false })}>
            {() => descText()}
          </Text>
        </Column>
        {control}
      </Row>
    );
  };

  return (
    <ScreenShell
      label={props.label}
      style={props.style}
      height={680}
      sidebarWidth={184}
      sidebarLimits={{ firstMin: 150, firstMax: 220, secondMin: 260 }}
      collapseSignal={collapsed}
      toggleLabel="Toggle preferences sidebar"
      fullWidthTitleBar
      scrollContent={false}
      contentPadding={0}
      contentGap={0}
      toasts={toasts}
      sidebarBackground={() => ({
        bg: translucentSidebar.get() ? alpha(t().surfaceMuted, 0.72) : "#00000000",
      })}
      titleLeading={
        <Text style={() => ({ fg: t().foreground, fontSize: 13.5, fontWeight: 500, noWrap: true })}>
          Preferences
        </Text>
      }
      trailing={
        <>
          <SearchInput label="Filter settings" placeholder="Search preferences..." value={query} height={30} style={{ w: 190 }} />
          <UIArcButton
            text="Defaults"
            variant="ghost"
            size="small"
            onClick={() => {
              applySnapshot(defaultsSnap);
              toasts.push("Restored default preferences");
            }}
            style={{ minH: 30, h: 30, px: 9, radius: 9, fontSize: 12 }}
          />
        </>
      }
      sidebar={
        <>
          <SidebarItem label="General" icon="SlidersHorizontal" active={() => category.get() === "General"} onClick={() => category.set("General")} />
          <SidebarItem label="Appearance" icon="Palette" active={() => category.get() === "Appearance"} onClick={() => category.set("Appearance")} />
          <SidebarItem label="Shortcuts" icon="Keyboard" active={() => category.get() === "Shortcuts"} onClick={() => category.set("Shortcuts")} />
          <SidebarItem label="Notifications" icon="Bell" active={() => category.get() === "Notifications"} onClick={() => category.set("Notifications")} />
          <SidebarItem label="Privacy" icon="ShieldCheck" active={() => category.get() === "Privacy"} onClick={() => category.set("Privacy")} />
        </>
      }
      content={
        <Column style={{ w: "fill", minW: 0, grow: 1, minH: 0, h: "fill", gap: 0 }}>
          <ScrollView
            label="Preferences form"
            keepScrollbars={false}
            style={() => ({ w: "fill", minW: 0, grow: 1, minH: 0, overflow: "scroll", bg: t().background })}
          >
            <Column
              style={() => {
                const d = density.get();
                if (d === 0) return { w: "fill", minW: 0, p: 12, gap: 10 };
                if (d === 2) return { w: "fill", minW: 0, p: 22, gap: 20 };
                return { w: "fill", minW: 0, p: 18, gap: 16 };
              }}
            >
              <Show when={() => !hasAnyMatch()}>
                <EmptyState
                  title="No matching preferences"
                  description="Try a different keyword or clear the search filter."
                  action={
                    <UIArcButton
                      text="Clear filter"
                      variant="secondary"
                      size="small"
                      onClick={() => query.set("")}
                      style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                    />
                  }
                />
              </Show>

              <Show when={() => matchesFilter("General", SECTION_KEYS[0].keywords)}>
                <ScreenCard
                  title="General"
                  description="Workspace identity, default region, startup behavior, and allowed SSO domains."
                >
                  {settingRow(
                    "Workspace name",
                    "Shown in the window titlebar and shared links",
                    <UIArcInput
                      label="Workspace name"
                      value={workspaceName}
                      style={{ w: 210, h: 36, minH: 36 }}
                    />
                  )}
                  <Separator />
                  {settingRow(
                    "Default region",
                    "Preferred compute region for new workspaces",
                    <ScreenSelect
                      label="Default region"
                      options={["us-east-1 (Virginia)", "eu-central-1 (Frankfurt)", "ap-northeast-1 (Tokyo)"]}
                      value={region}
                      style={{ w: 210, maxW: 210 }}
                      triggerStyle={{ h: 34, minH: 34, w: 210 }}
                    />
                  )}
                  <Separator />
                  {settingRow(
                    "Launch at login",
                    "Open Desktop Studio automatically when macOS starts",
                    <ToggleSwitch label="Launch at login" checked={launchAtLogin} />
                  )}
                  <Separator />
                  {settingRow(
                    "Automatic updates",
                    "Download signed updates in the background",
                    <ToggleSwitch label="Automatic updates" checked={autoUpdate} />
                  )}
                  <Separator />
                  <Column style={{ w: "fill", minW: 0, gap: 6 }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                      Allowed workspace domains
                    </Text>
                    <UIArcTagInput
                      label="Allowed workspace domains"
                      placeholder="Add domain..."
                      value={domains}
                      style={{ w: "fill", maxW: "fill" }}
                    />
                  </Column>
                </ScreenCard>
              </Show>

              <Show when={() => matchesFilter("Appearance", SECTION_KEYS[1].keywords)}>
                <ScreenCard
                  title="Appearance"
                  description="Control layout density, typography scale, and window surface effects."
                >
                  {settingRow(
                    "Interface density",
                    "Spacing rhythm across tables, sidebars, and cards",
                    <SegmentedControl label="Interface density" items={["Compact", "Regular", "Relaxed"]} value={density} />
                  )}
                  <Separator />
                  {settingRow(
                    "Font scale",
                    "Adjust UI copy legibility",
                    <ScreenSelect
                      label="Font scale"
                      options={["90% (Compact)", "100% (Default)", "110% (Large)"]}
                      value={fontScale}
                      style={{ w: 190, maxW: 190 }}
                      triggerStyle={{ h: 34, minH: 34, w: 190 }}
                    />
                  )}
                  <Separator />
                  {settingRow(
                    "Translucent sidebar",
                    "Blend sidebar backdrop with native desktop vibrancy",
                    <ToggleSwitch label="Translucent sidebar" checked={translucentSidebar} />
                  )}
                  <Separator />
                  {settingRow(
                    "Reduce motion",
                    "Replace spring transitions with crisp fades",
                    <ToggleSwitch label="Reduce motion" checked={reduceMotion} />
                  )}
                </ScreenCard>
              </Show>

              <Show when={() => matchesFilter("Shortcuts", SECTION_KEYS[2].keywords)}>
                <ScreenCard
                  title="Shortcuts"
                  description="Click any recorder to capture a custom native keyboard shortcut."
                >
                  {settingRow(
                    "Open command palette",
                    "Jump to any workspace, screen, or action",
                    <UIArcShortcutRecorder
                      label="Command palette shortcut"
                      value={cmdPaletteKey}
                      style={{ w: 210 }}
                    />
                  )}
                  <Separator />
                  {settingRow(
                    "Toggle inspector",
                    "Show or hide the right-hand inspector drawer",
                    <UIArcShortcutRecorder
                      label="Inspector shortcut"
                      value={inspectorKey}
                      style={{ w: 210 }}
                    />
                  )}
                  <Separator />
                  {settingRow(
                    "New workspace window",
                    "Open a fresh window in the current profile",
                    <UIArcShortcutRecorder
                      label="New workspace shortcut"
                      value={newWindowKey}
                      style={{ w: 210 }}
                    />
                  )}
                </ScreenCard>
              </Show>

              <Show when={() => matchesFilter("Notifications", SECTION_KEYS[3].keywords)}>
                <ScreenCard
                  title="Notifications"
                  description="Choose when desktop alerts and activity digests appear."
                >
                  {settingRow(
                    "Desktop banners",
                    "Show system notifications for completed builds and mentions",
                    <ToggleSwitch label="Desktop banners" checked={desktopBanners} />
                  )}
                  <Separator />
                  {settingRow(
                    "Play sound effects",
                    "Subtle chime on deployment completion",
                    <ToggleSwitch label="Play sound effects" checked={soundAlerts} />
                  )}
                  <Separator />
                  {settingRow(
                    "Activity digest",
                    "Batch non-urgent notifications into summaries",
                    <ScreenSelect
                      label="Activity digest"
                      options={["Instant", "Hourly", "Daily"]}
                      value={digestFreq}
                      style={{ w: 170, maxW: 170 }}
                      triggerStyle={{ h: 34, minH: 34, w: 170 }}
                    />
                  )}
                  <Separator />
                  {settingRow(
                    "Quiet hours (22:00 – 08:00)",
                    "Mute non-critical alerts overnight",
                    <ToggleSwitch label="Quiet hours" checked={dndSchedule} />
                  )}
                </ScreenCard>
              </Show>

              <Show when={() => matchesFilter("Privacy", SECTION_KEYS[4].keywords)}>
                <ScreenCard
                  title="Privacy"
                  description="Manage diagnostics, local audit history, and cached artifacts."
                >
                  {settingRow(
                    "Usage telemetry",
                    "Share anonymized performance metrics",
                    <ToggleSwitch label="Usage telemetry" checked={telemetry} />
                  )}
                  <Separator />
                  {settingRow(
                    "Automatic crash reports",
                    "Send sanitized stack traces on unexpected exits",
                    <ToggleSwitch label="Automatic crash reports" checked={crashReports} />
                  )}
                  <Separator />
                  {settingRow(
                    "Local audit retention",
                    "How long workspace action logs stay on disk",
                    <ScreenSelect
                      label="Local audit retention"
                      options={["7 days", "30 days", "90 days"]}
                      value={auditRetention}
                      style={{ w: 170, maxW: 170 }}
                      triggerStyle={{ h: 34, minH: 34, w: 170 }}
                    />
                  )}
                  <Separator />
                  {settingRow(
                    "Cached build previews",
                    () => cacheNote.get(),
                    <UIArcButton
                      text={() => (cacheSizeMB.get() === 0 ? "Cleared" : "Clear cache")}
                      variant="secondary"
                      size="small"
                      disabled={() => cacheSizeMB.get() === 0}
                      onClick={() => {
                        cacheSizeMB.set(0);
                        cacheNote.set("Local preview cache cleared (0 MB · just now)");
                        toasts.push({ title: "Cleared 142 MB local cache", tone: "success" });
                      }}
                      style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                    />
                  )}
                </ScreenCard>
              </Show>
            </Column>
          </ScrollView>

          <Column style={{ w: "fill", minW: 0, shrink: 0, gap: 0 }}>
            <Separator />
            <Row
              style={() => ({
                w: "fill",
                minW: 0,
                direction: "horizontal",
                align: "center",
                justify: "spaceBetween",
                p: 10,
                px: 16,
                gap: 10,
                shrink: 0,
                bg: t().surface,
              })}
            >
              <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
                <Box style={() => ({ w: 7, h: 7, radius: 999, shrink: 0, bg: isDirty() ? t().warning : t().success })} />
                <Text
                  style={() => ({
                    fg: isDirty() ? t().foreground : t().textSecondary,
                    fontSize: 12,
                    fontWeight: 500,
                    noWrap: false,
                  })}
                >
                  {() => (isDirty() ? "Unsaved changes" : "All preferences saved")}
                </Text>
              </Row>
              <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
                <UIArcButton
                  text="Reset"
                  variant="ghost"
                  size="small"
                  disabled={() => !isDirty()}
                  onClick={() => applySnapshot(saved.get())}
                  style={{ minH: 30, h: 30, px: 9, radius: 9, fontSize: 12 }}
                />
                <UIArcButton
                  text="Save changes"
                  variant="primary"
                  size="small"
                  disabled={() => !isDirty()}
                  onClick={() => {
                    saved.set(readSnapshot());
                    toasts.push({ title: "Preferences saved", tone: "success" });
                  }}
                  style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                />
              </Row>
            </Row>
          </Column>
        </Column>
      }
    />
  );
}
