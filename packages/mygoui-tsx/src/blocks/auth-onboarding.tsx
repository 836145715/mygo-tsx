import { Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcField } from "../uiarc/field";
import { UIArcPasswordField } from "../uiarc/password-field";
import { UIArcSelect } from "../uiarc/select";
import {
  type CompositionBaseProps,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface AuthOnboardingBlockProps extends CompositionBaseProps {}

const STEPS = [
  { id: 1, label: "Account" },
  { id: 2, label: "Workspace" },
  { id: 3, label: "Done" },
];
const SIZES = ["1-5 people", "6-25 people", "26-100 people", "100+ people"];

export function AuthOnboardingBlock(props: AuthOnboardingBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const step = signal(1);
  const email = signal("maya@acme.test");
  const password = signal("correct-horse");
  const workspace = signal("Acme Studio");
  const size = signal("6-25 people");
  const error = signal("");
  const next = () => {
    if (!email.get().includes("@")) {
      error.set("Enter a valid email address to continue");
      return;
    }
    if (password.get().length < 8) {
      error.set("Password must be at least 8 characters");
      return;
    }
    error.set("");
    step.set(2);
  };
  const create = () => {
    if (!workspace.get().trim()) {
      error.set("Workspace name is required");
      return;
    }
    error.set("");
    step.set(3);
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Auth & onboarding"
        subtitle="Three-step workspace creation flow with validation"
        trailing={<Badge tone="info" size="small">{() => `Step ${step.get()} of 3`}</Badge>}
      />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        {STEPS.map((s) => (
          <Row
            key={s.id}
            style={() => ({
              direction: "horizontal",
              align: "center",
              gap: 6,
              px: 10,
              py: 5,
              radius: 999,
              borderWidth: 1,
              borderColor: step.get() >= s.id ? t().accentBorder : t().borderSubtle,
              bg: step.get() >= s.id ? t().accentSubtle : t().surface,
              animate: { colors: true },
            })}
          >
            <Text
              style={() => ({
                fg: step.get() >= s.id ? t().accent : t().textMuted,
                fontSize: 11,
                fontWeight: 600,
                fontFeatures: "tnum",
                noWrap: true,
              })}
            >
              {String(s.id)}
            </Text>
            <Text
              style={() => ({
                fg: step.get() >= s.id ? t().foreground : t().textMuted,
                fontSize: 12,
                fontWeight: 500,
                noWrap: true,
              })}
            >
              {s.label}
            </Text>
          </Row>
        ))}
      </Row>
      <Show when={() => step.get() === 1}>
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <UIArcField label="Work email" placeholder="you@company.com" value={email} />
          <UIArcPasswordField
            label="Password"
            placeholder="At least 8 characters"
            value={password}
          />
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <UIArcButton label="Continue to workspace" text="Continue" variant="primary" size="small" onClick={next} />
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
              Already have an account?
            </Text>
            <Text style={() => ({ fg: t().accent, fontSize: 11, fontWeight: 500, noWrap: true })}>
              Sign in
            </Text>
          </Row>
        </Column>
      </Show>
      <Show when={() => step.get() === 2}>
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <UIArcField
            label="Workspace name"
            placeholder="Acme Studio"
            value={workspace}
            description="You can rename this later in settings."
          />
          <Column style={{ w: "fill", minW: 0, gap: 5 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
              Team size
            </Text>
            <UIArcSelect
              label="Team size"
              options={SIZES}
              value={size}
              style={{ w: "fill", maxW: "fill" }}
            />
          </Column>
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <UIArcButton label="Create workspace" text="Create workspace" variant="primary" size="small" onClick={create} />
            <UIArcButton label="Back to account" text="Back" variant="ghost" size="small" onClick={() => step.set(1)} />
          </Row>
        </Column>
      </Show>
      <Show when={() => step.get() === 3}>
        <Column
          style={() => ({
            w: "fill",
            minW: 0,
            p: 12,
            gap: 8,
            radius: 14,
            borderWidth: 1,
            borderColor: t().accentBorder,
            bg: t().accentSubtle,
          })}
        >
          <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
            <Badge tone="success" size="medium" dot>Workspace ready</Badge>
            <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: false, grow: 1 })}>
              {() => `${workspace.get()} is ready for ${size.get().toLowerCase()} on app.acme.test`}
            </Text>
          </Row>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
            {() => `We sent a verification link to ${email.get()}.`}
          </Text>
          <Row style={{ w: "fill", minW: 0, gap: 8, wrap: true }}>
            <UIArcButton
              label="Invite teammates later"
              text="Start in workspace"
              variant="primary"
              size="small"
              onClick={() => step.set(2)}
            />
            <UIArcButton
              label="Restart onboarding"
              text="Restart"
              variant="ghost"
              size="small"
              onClick={() => {
                step.set(1);
                error.set("");
              }}
            />
          </Row>
        </Column>
      </Show>
      <Show when={() => error.get() !== ""}>
        <Text role="alert" style={() => ({ fg: t().danger, fontSize: 12, noWrap: false })}>
          {() => error.get()}
        </Text>
      </Show>
      <Separator />
      <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
        {() =>
          compact()
            ? "Use Continue to validate account fields before creating the workspace."
            : "The preview validates email and password before moving to workspace setup."}
      </Text>
    </Surface>
  );
}
