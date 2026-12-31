import { Column, Grid, Input, Row, Show, Text, onCleanup, signal } from "@mygo-tsx/core";
import type { EventPayload, Signal } from "@mygo-tsx/core";
import { UIArcInput } from "../uiarc/input";
import { UIArcPasswordField } from "../uiarc/password-field";
import { UIArcResult } from "../uiarc/result";
import { UIArcSelect } from "../uiarc/select";
import { UIArcSteps } from "../uiarc/steps";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import {
  BlockButton,
  BlockFrame,
  BlockMuted,
  BlockToastOutlet,
  FieldError,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface AuthOnboardingBlockProps extends CompositionBaseProps {}

type Stage = "signin" | "verify" | "setup" | "done";

const TEAM_SIZES = ["1–10 engineers", "11–50 engineers", "51–250 engineers", "250+ engineers"];

function validEmail(addr: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr.trim());
}

/** Grouped 6-digit OTP input matching reference OTPInput Groups [3,3] with a dash gap. */
function GroupedOTPInput(props: {
  value: Signal<string>;
  invalid: () => boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useCompositionView();
  const chars = (): string[] => {
    const code = props.value.get() || "";
    const out: string[] = [];
    for (let i = 0; i < 6; i++) out.push(code[i] || "");
    return out;
  };
  const updateAt = (index: number, raw: string) => {
    const cur = chars();
    const cleaned = Array.from(raw).filter((ch) => /^[0-9]$/.test(ch));
    const next = cur.slice();
    if (cleaned.length === 0) next[index] = "";
    else if (cleaned.length === 1) next[index] = cleaned[0];
    else {
      for (let k = 0; k < cleaned.length && index + k < 6; k++) next[index + k] = cleaned[k];
    }
    let last = 5;
    while (last >= 0 && next[last] === "") last--;
    props.onChange(next.slice(0, last + 1).join(""));
  };
  const slotStyle = () => {
    const inv = props.invalid();
    return {
      w: 42,
      minW: 42,
      h: 46,
      minH: 46,
      px: 0,
      py: 0,
      radius: 12,
      borderWidth: 1,
      borderColor: inv ? t().danger : t().borderStrong,
      bg: t().surface,
      fg: t().foreground,
      fontSize: 18,
      fontWeight: 500,
      fontFeatures: "tnum",
      cursor: "text",
      hover: { borderColor: inv ? t().danger : t().foreground },
      focused: { borderColor: inv ? t().danger : t().foreground },
      invalid: { borderColor: t().danger },
    };
  };
  const slot = (index: number) => (
    <Input
      key={"otp-slot-" + index}
      label={"Digit " + (index + 1)}
      maxLength={1}
      value={() => chars()[index] || ""}
      invalid={props.invalid}
      style={slotStyle}
      onChange={(e: EventPayload) => updateAt(index, e.value === undefined ? "" : String(e.value))}
    />
  );
  return (
    <Column role="group" label="Verification code" style={{ gap: 6, minW: 0, align: "start" }}>
      <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
        Verification code
      </Text>
      <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
        <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
          {slot(0)}
          {slot(1)}
          {slot(2)}
        </Row>
        <Text style={() => ({ fg: t().textMuted, fontSize: 18, fontWeight: 500, noWrap: true })}>-</Text>
        <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
          {slot(3)}
          {slot(4)}
          {slot(5)}
        </Row>
      </Row>
    </Column>
  );
}

export function AuthOnboardingBlock(props: AuthOnboardingBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const stage = signal<Stage>("signin");
  const email = signal("alex@acme.dev");
  const password = signal("correct-horse-battery");
  const confirmPassword = signal("correct-horse-battery");
  const otp = signal("");
  const wsName = signal("Acme Core");
  const teamSize = signal("11–50 engineers");
  const emailError = signal("");
  const passwordError = signal("");
  const confirmError = signal("");
  const otpError = signal("");
  const wsNameError = signal("");
  const formError = signal("");
  const resendCount = signal(0);
  const deliveryStatus = signal("");
  const usedSSO = signal(false);
  let expiryTimer: TimerHandle = null;
  onCleanup(() => cancelTimer(expiryTimer));

  const clearErrors = () => {
    emailError.set("");
    passwordError.set("");
    confirmError.set("");
    otpError.set("");
    wsNameError.set("");
    formError.set("");
  };

  const enterVerify = () => {
    cancelTimer(expiryTimer);
    deliveryStatus.set("Enter the 6-digit code sent to " + email.get().trim());
    expiryTimer = scheduleTimer(() => {
      deliveryStatus.set("Verification code expired — click Resend code.");
    }, 30000);
  };

  const goto = (next: Stage) => {
    clearErrors();
    if (next !== "verify") cancelTimer(expiryTimer);
    stage.set(next);
    if (next === "verify") enterVerify();
  };

  const continueSignIn = () => {
    let ok = true;
    if (!validEmail(email.get())) {
      emailError.set("Provide a valid work email address.");
      ok = false;
    } else emailError.set("");
    if (password.get().length < 8) {
      passwordError.set("Password must be at least 8 characters.");
      ok = false;
    } else passwordError.set("");
    if (confirmPassword.get() !== password.get()) {
      confirmError.set("Passwords must match.");
      ok = false;
    } else confirmError.set("");
    if (!ok) return;
    usedSSO.set(false);
    goto("verify");
  };

  const usePasskey = () => {
    usedSSO.set(true);
    clearErrors();
    stage.set("setup");
    toasts.push("Verified with Passkey", { type: "success" });
  };

  const resendCode = () => {
    resendCount.update((n) => n + 1);
    const addr = email.get().trim();
    enterVerify();
    toasts.push("Sent fresh code to " + addr);
  };

  const verifyCode = () => {
    if (otp.get().trim().length !== 6) {
      otpError.set("Enter all 6 verification digits (or click Fill demo code).");
      return;
    }
    otpError.set("");
    formError.set("");
    cancelTimer(expiryTimer);
    stage.set("setup");
  };

  const backFromVerify = () => {
    cancelTimer(expiryTimer);
    goto("signin");
  };

  const backFromSetup = () => {
    if (usedSSO.get()) {
      goto("signin");
      return;
    }
    goto("verify");
  };

  const launch = () => {
    if (wsName.get().trim() === "") {
      wsNameError.set("Workspace name cannot be empty.");
      return;
    }
    wsNameError.set("");
    formError.set("");
    stage.set("done");
  };

  const restart = () => {
    cancelTimer(expiryTimer);
    email.set("alex@acme.dev");
    password.set("correct-horse-battery");
    confirmPassword.set("correct-horse-battery");
    otp.set("");
    wsName.set("Acme Core");
    teamSize.set("11–50 engineers");
    resendCount.set(0);
    deliveryStatus.set("");
    usedSSO.set(false);
    clearErrors();
    stage.set("signin");
  };

  const stepIndex = (): number => {
    const st = stage.get();
    if (st === "signin") return 0;
    if (st === "verify") return 1;
    return 2;
  };

  const strength = (): { label: string; ratio: number; color: string } => {
    const n = password.get().length;
    if (n >= 14) return { label: "Strong", ratio: 1, color: t().success };
    if (n >= 8) return { label: "Fair", ratio: 0.6, color: t().warning };
    return { label: "Weak", ratio: 0.28, color: t().danger };
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <UIArcSteps
        label="Onboarding progress"
        steps={[
          { id: "signin", label: "Account", description: "Credentials" },
          { id: "verify", label: "Verify", description: "6-digit code" },
          { id: "setup", label: "Workspace", description: "Preferences" },
        ]}
        current={() => stepIndex()}
        clickable={true}
        onChange={(idx: number) => {
          if (idx === 0) goto("signin");
          else if (idx === 1) {
            if (!usedSSO.get()) goto("verify");
          } else if (idx === 2) goto("setup");
        }}
      />

      <BlockMuted padding={18} gap={4} radius={14} style={{ minH: 360 }}>
        <Show when={() => stage.get() === "signin"}>
          <Column style={{ w: "fill", minW: 0, gap: 12 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
              Sign in to continue
            </Text>
            <Column style={{ w: "fill", minW: 0, gap: 4 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>Work email</Text>
              <UIArcInput
                label="Work email"
                placeholder="name@company.com"
                value={email}
                onChange={(v: string) => {
                  email.set(v);
                  emailError.set("");
                }}
              />
              <FieldError error={emailError} />
            </Column>
            <Column style={{ w: "fill", minW: 0, gap: 4 }}>
              <UIArcPasswordField
                label="Password"
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(v: string) => {
                  password.set(v);
                  passwordError.set("");
                }}
              />
              <FieldError error={passwordError} />
            </Column>
            <Column style={{ w: "fill", minW: 0, gap: 4 }}>
              <UIArcPasswordField
                label="Confirm password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(v: string) => {
                  confirmPassword.set(v);
                  confirmError.set("");
                }}
              />
              <FieldError error={confirmError} />
            </Column>
            <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill" }}>
              <Grid columns={() => `${Math.max(1, Math.round(strength().ratio * 1000))}fr ${Math.max(1, Math.round((1 - strength().ratio) * 1000))}fr`} style={{ grow: 1, h: 4, minH: 4, radius: 9999, bg: t().border, overflow: "clip" }}>
                <Row style={() => ({ w: "fill", h: "fill", radius: 9999, bg: strength().color })} />
                <Row style={{ w: "fill", h: "fill" }} />
              </Grid>
              <Text style={() => ({ fg: strength().color, fontSize: 11, fontWeight: 500, shrink: 0, noWrap: true })}>
                {() => strength().label}
              </Text>
            </Row>
            <Row style={{ direction: "horizontal", justify: "spaceBetween", align: "center", w: "fill", wrap: true, gap: 8 }}>
              <BlockButton label="Use Passkey / SSO" variant="ghost" onClick={usePasskey} />
              <BlockButton label="Continue" variant="primary" onClick={continueSignIn} />
            </Row>
          </Column>
        </Show>

        <Show when={() => stage.get() === "verify"}>
          <Column style={{ w: "fill", minW: 0, gap: 14 }}>
            <Column style={{ gap: 4 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
                Verify your email
              </Text>
              <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true, minH: 16 })}>
                {() => deliveryStatus.get()}
              </Text>
            </Column>
            <GroupedOTPInput
              value={otp}
              invalid={() => otpError.get() !== ""}
              onChange={(v: string) => {
                otp.set(v);
                otpError.set("");
              }}
            />
            <FieldError error={otpError} />
            <FieldError error={formError} />
            <Row style={{ direction: "horizontal", justify: "spaceBetween", align: "center", w: "fill", wrap: true, gap: 8 }}>
              <Row style={{ direction: "horizontal", gap: 6 }}>
                <BlockButton
                  label="Fill demo code"
                  variant="ghost"
                  onClick={() => {
                    otp.set("482910");
                    otpError.set("");
                  }}
                />
                <BlockButton
                  label={() => (resendCount.get() > 0 ? `Resend (${resendCount.get()})` : "Resend code")}
                  variant="ghost"
                  onClick={resendCode}
                />
              </Row>
              <Row style={{ direction: "horizontal", gap: 8 }}>
                <BlockButton label="Back" variant="secondary" onClick={backFromVerify} />
                <BlockButton label="Verify code" variant="primary" onClick={verifyCode} />
              </Row>
            </Row>
          </Column>
        </Show>

        <Show when={() => stage.get() === "setup"}>
          <Column style={{ w: "fill", minW: 0, gap: 12 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, noWrap: false })}>
              Configure workspace
            </Text>
            <Column style={{ w: "fill", minW: 0, gap: 6 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                Workspace name
              </Text>
              <UIArcInput
                label="Onboarding workspace name"
                placeholder="Acme Core"
                value={wsName}
                onChange={(v: string) => {
                  wsName.set(v);
                  wsNameError.set("");
                }}
              />
              <FieldError error={wsNameError} />
            </Column>
            <Column style={{ w: "fill", minW: 0, gap: 6 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>Team size</Text>
              <UIArcSelect
                label="Team size"
                options={TEAM_SIZES}
                value={teamSize}
                style={{ maxW: "fill" }}
              />
            </Column>
            <FieldError error={formError} />
            <Row style={{ direction: "horizontal", justify: "end", gap: 8, w: "fill" }}>
              <BlockButton label="Back" variant="secondary" onClick={backFromSetup} />
              <BlockButton label="Launch workspace" variant="primary" onClick={launch} />
            </Row>
          </Column>
        </Show>

        <Show when={() => stage.get() === "done"}>
          <UIArcResult
            status="success"
            title="Workspace ready"
            description={() => {
              if (usedSSO.get()) {
                return "Verified via Passkey / SSO and provisioned " + wsName.get().trim() + ".";
              }
              return "Verified " + email.get().trim() + " and provisioned " + wsName.get().trim() + ".";
            }}
            extra={<BlockButton label="Restart flow" variant="secondary" onClick={restart} />}
          />
        </Show>
      </BlockMuted>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
