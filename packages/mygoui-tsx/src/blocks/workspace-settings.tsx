import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcField } from "../uiarc/field";
import { UIArcSelect } from "../uiarc/select";
import { UIArcSwitch } from "../uiarc/switch";
import {
  type CompositionBaseProps,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface WorkspaceSettingsBlockProps extends CompositionBaseProps {}

const TIMEZONES = ["UTC-08:00 Pacific", "UTC-05:00 Eastern", "UTC+00:00 London", "UTC+09:00 Tokyo"];

export function WorkspaceSettingsBlock(props: WorkspaceSettingsBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const name = signal("Acme Studio");
  const slug = signal("acme-studio");
  const timezone = signal("UTC-08:00 Pacific");
  const digest = signal(true);
  const requireTwoFactor = signal(true);
  const status = signal("All changes saved");

  const save = () => status.set("Settings saved at 10:42");
  const reset = () => {
    name.set("Acme Studio");
    slug.set("acme-studio");
    timezone.set("UTC-08:00 Pacific");
    digest.set(true);
    requireTwoFactor.set(true);
    status.set("Reset to workspace defaults");
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Workspace settings"
        subtitle="General identity, locale and security defaults"
        trailing={<Badge tone="success" size="small">Synced</Badge>}
      />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 12,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={{ grow: 1, minW: 0, gap: 10 }}>
          <UIArcField
            label="Workspace name"
            placeholder="Workspace name"
            value={name}
            description="Shown in the sidebar and invite emails."
          />
          <UIArcField
            label="Workspace URL"
            placeholder="acme-studio"
            value={slug}
            description="Letters, numbers and dashes only."
          />
          <Column style={{ w: "fill", minW: 0, gap: 5 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
              Default timezone
            </Text>
            <UIArcSelect
              label="Default timezone"
              options={TIMEZONES}
              value={timezone}
              style={{ w: "fill", maxW: "fill" }}
            />
          </Column>
        </Column>
        <Column
          style={() => ({
            w: compact() ? "fill" : 230,
            minW: 0,
            gap: 8,
            p: 12,
            radius: 14,
            borderWidth: 1,
            borderColor: t().borderSubtle,
            bg: t().surfaceMuted,
          })}
        >
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            PREFERENCES
          </Text>
          <UIArcSwitch
            label="Weekly digest"
            description="Email the team a Monday summary"
            checked={digest}
          />
          <UIArcSwitch
            label="Require two-factor auth"
            description="Enforce 2FA for all members"
            checked={requireTwoFactor}
          />
          <Separator />
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
            {() => `Slug preview: app.acme.test/${slug.get() || "workspace"}`}
          </Text>
        </Column>
      </Row>
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Save settings" text="Save settings" variant="primary" size="small" onClick={save} />
        <UIArcButton label="Reset settings" text="Reset" variant="ghost" size="small" onClick={reset} />
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
          {() => status.get()}
        </Text>
      </Row>
    </Surface>
  );
}
