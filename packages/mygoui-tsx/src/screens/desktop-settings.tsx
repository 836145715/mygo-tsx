import { Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Kbd } from "../components/kbd";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcField } from "../uiarc/field";
import { UIArcRadioGroup } from "../uiarc/radio-group";
import { UIArcSelect } from "../uiarc/select";
import { UIArcSlider } from "../uiarc/slider";
import { UIArcSwitch } from "../uiarc/switch";
import {
  type CompositionBaseProps,
  Inset,
  SectionHeader,
  SelectableRow,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface DesktopSettingsScreenProps extends CompositionBaseProps {}

const NAV = ["General", "Appearance", "Notifications", "Shortcuts"];
const LANGUAGES = ["English (US)", "English (UK)", "Deutsch", "日本語"];
const ACCENTS = ["Violet", "Blue", "Green", "Amber", "Rose"];
const SHORTCUTS = [
  { keys: "Ctrl K", action: "Open command palette" },
  { keys: "Ctrl ,", action: "Open settings" },
  { keys: "Ctrl Shift P", action: "Toggle preview panel" },
  { keys: "Esc", action: "Close modal or drawer" },
];

export function DesktopSettingsScreen(props: DesktopSettingsScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const nav = signal("General");
  const name = signal("Maya Chen");
  const language = signal("English (US)");
  const startup = signal(true);
  const theme = signal("System");
  const accent = signal("Violet");
  const scale = signal(100);
  const notifications = signal(true);
  const sounds = signal(false);
  const weekly = signal(true);
  const status = signal("Preferences are synced to this device");
  const reset = () => {
    name.set("Maya Chen");
    language.set("English (US)");
    startup.set(true);
    theme.set("System");
    accent.set("Violet");
    scale.set(100);
    notifications.set(true);
    sounds.set(false);
    weekly.set(true);
    status.set("Restored default preferences");
  };

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Desktop Settings"
      subtitle="Application preferences"
      badge="v2.8"
    >
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={() => ({ w: compact() ? "fill" : 168, minW: 0, gap: 4 })}>
          <For each={() => NAV} key={(item: string) => item}>
            {(item: string) => (
              <SelectableRow
                label={`settings-${item}`}
                active={() => nav.get() === item}
                onClick={() => {
                  nav.set(item);
                  status.set(`Viewing ${item}`);
                }}
                padding={8}
              >
                <Text style={{ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true }}>
                  {item}
                </Text>
                <Text style={{ fg: t().textMuted, fontSize: 10, noWrap: true }}>
                  {() =>
                    item === "General"
                      ? "Profile and language"
                      : item === "Appearance"
                      ? "Theme and density"
                      : item === "Notifications"
                      ? "Alerts and digest"
                      : "Keyboard shortcuts"
                  }
                </Text>
              </SelectableRow>
            )}
          </For>
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 10 }}>
          <Show when={() => nav.get() === "General"}>
            <Column style={{ w: "fill", minW: 0, gap: 10 }}>
              <SectionHeader title="General" subtitle="Account profile and startup behavior" />
              <UIArcField label="Display name" value={name} />
              <Column style={{ w: "fill", minW: 0, gap: 5 }}>
                <Text style={{ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true }}>
                  Language
                </Text>
                <UIArcSelect
                  label="Language"
                  options={LANGUAGES}
                  value={language}
                  style={{ w: "fill", maxW: "fill" }}
                />
              </Column>
              <UIArcSwitch
                label="Launch at startup"
                description="Open mygoui workspace when you sign in"
                checked={startup}
              />
            </Column>
          </Show>
          <Show when={() => nav.get() === "Appearance"}>
            <Column style={{ w: "fill", minW: 0, gap: 10 }}>
              <SectionHeader title="Appearance" subtitle="Theme, accent color and UI scale" />
              <UIArcRadioGroup
                label="Theme"
                orientation="horizontal"
                items={[
                  { value: "Light", label: "Light" },
                  { value: "Dark", label: "Dark" },
                  { value: "System", label: "System" },
                ]}
                value={theme}
              />
              <Column style={{ w: "fill", minW: 0, gap: 5 }}>
                <Text style={{ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true }}>
                  Accent color
                </Text>
                <UIArcSelect
                  label="Accent color"
                  options={ACCENTS}
                  value={accent}
                  style={{ w: "fill", maxW: "fill" }}
                />
              </Column>
              <UIArcSlider
                label="Interface scale"
                value={scale}
                min={80}
                max={130}
                step={5}
                format={(v: number) => Math.round(v) + "%"}
                style={{ w: "fill", maxW: "fill" }}
              />
              <Inset style={() => ({ gap: 6 })}>
                <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
                  PREVIEW
                </Text>
                <Row style={{ gap: 8, align: "center", wrap: true }}>
                  <Badge tone="violet" size="small">{() => accent.get()}</Badge>
                  <Badge tone="neutral" size="small">{() => theme.get() + " theme"}</Badge>
                  <Badge tone="info" size="small">{() => scale.get() + "% scale"}</Badge>
                </Row>
              </Inset>
            </Column>
          </Show>
          <Show when={() => nav.get() === "Notifications"}>
            <Column style={{ w: "fill", minW: 0, gap: 8 }}>
              <SectionHeader title="Notifications" subtitle="Choose how the desktop app keeps you informed" />
              <UIArcSwitch label="Desktop notifications" description="Show banners for mentions and deploys" checked={notifications} />
              <UIArcSwitch label="Notification sounds" description="Play a subtle chime for direct mentions" checked={sounds} />
              <UIArcSwitch label="Weekly activity digest" description="Email a Monday summary of workspace activity" checked={weekly} />
            </Column>
          </Show>
          <Show when={() => nav.get() === "Shortcuts"}>
            <Column style={{ w: "fill", minW: 0, gap: 8 }}>
              <SectionHeader title="Shortcuts" subtitle="Default keyboard bindings" />
              <For each={() => SHORTCUTS} key={(s: { keys: string; action: string }) => s.keys}>
                {(shortcut: { keys: string; action: string }) => (
                  <Row
                    style={() => ({
                      w: "fill",
                      minW: 0,
                      gap: 8,
                      align: "center",
                      justify: "spaceBetween",
                      p: 8,
                      radius: 9,
                      borderWidth: 1,
                      borderColor: t().borderSubtle,
                      bg: t().surfaceMuted,
                      wrap: true,
                    })}
                  >
                    <Text style={{ fg: t().foreground, fontSize: 12, noWrap: false, grow: 1, minW: 0 }}>
                      {shortcut.action}
                    </Text>
                    <Kbd subtle>{shortcut.keys}</Kbd>
                  </Row>
                )}
              </For>
            </Column>
          </Show>
          <Separator />
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <UIArcButton
              label="Save preferences"
              text="Save preferences"
              variant="primary"
              size="small"
              onClick={() => status.set("Preferences saved to this device")}
            />
            <UIArcButton label="Reset preferences" text="Reset" variant="ghost" size="small" onClick={reset} />
            <Text style={{ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 }}>
              {() => status.get()}
            </Text>
          </Row>
        </Column>
      </Row>
    </ScreenFrame>
  );
}
