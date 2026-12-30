import { Box, Column, Row, Show, Text, onCleanup, signal } from "@mygo-tsx/core";
import { UIArcField } from "../uiarc/field";
import { UIArcSelect } from "../uiarc/select";
import { UIArcSwitch } from "../uiarc/switch";
import { UIArcTagInput } from "../uiarc/tag-input";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import {
  BlockButton,
  BlockCard,
  BlockFrame,
  BlockIcon,
  BlockToastOutlet,
  FieldError,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface WorkspaceSettingsBlockProps extends CompositionBaseProps {}

const REGIONS = ["us-east-1 (Virginia)", "eu-west-1 (Dublin)", "ap-northeast-1 (Tokyo)"];
const RESERVED = ["admin", "system", "root"];

export function WorkspaceSettingsBlock(props: WorkspaceSettingsBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const name = signal("Acme Production");
  const region = signal("us-east-1 (Virginia)");
  const domains = signal<string[]>(["acme.dev", "acme.io"]);
  const enforceSSO = signal(true);
  const auditStream = signal(true);

  const savedName = signal("Acme Production");
  const savedRegion = signal("us-east-1 (Virginia)");
  const savedDomains = signal<string[]>(["acme.dev", "acme.io"]);
  const savedSSO = signal(true);
  const savedAudit = signal(true);

  const phase = signal<"idle" | "confirming" | "pending" | "done">("idle");
  const formError = signal("");
  const nameError = signal("");
  const asyncError = signal("");
  const domainsError = signal("");
  let checkTimer: TimerHandle = null;
  let saveTimer: TimerHandle = null;
  let doneTimer: TimerHandle = null;
  onCleanup(() => {
    cancelTimer(checkTimer);
    cancelTimer(saveTimer);
    cancelTimer(doneTimer);
  });

  const sameList = (a: string[], b: string[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);
  const dirty = (): boolean =>
    name.get() !== savedName.get() ||
    region.get() !== savedRegion.get() ||
    !sameList(domains.get(), savedDomains.get()) ||
    enforceSSO.get() !== savedSSO.get() ||
    auditStream.get() !== savedAudit.get();

  const validateDomains = (): string => {
    for (const d of domains.get()) {
      const trimmed = d.trim();
      if (trimmed === "" || !trimmed.includes(".") || trimmed.includes(" ")) {
        return `Invalid domain "${d}" (example: acme.dev).`;
      }
    }
    return "";
  };

  const validateName = (): string => {
    const trimmed = name.get().trim();
    if (trimmed.length < 2) return "Workspace name must be at least 2 characters.";
    if (RESERVED.includes(trimmed.toLowerCase())) return `Workspace name "${trimmed}" is reserved.`;
    return "";
  };

  const onNameChange = (next: string) => {
    name.set(next);
    nameError.set("");
    asyncError.set("");
    cancelTimer(checkTimer);
    checkTimer = scheduleTimer(() => {
      const trimmed = next.trim();
      if (RESERVED.includes(trimmed.toLowerCase())) {
        asyncError.set(`Workspace name "${trimmed}" is reserved.`);
      }
    }, 150);
  };

  const tryArm = () => {
    const nErr = validateName();
    const dErr = validateDomains();
    nameError.set(nErr);
    domainsError.set(dErr);
    formError.set(nErr !== "" || dErr !== "" ? "" : formError.get());
    if (nErr !== "" || asyncError.get() !== "" || dErr !== "") return;
    phase.set("confirming");
  };

  const startSave = () => {
    if (validateName() !== "" || validateDomains() !== "") {
      phase.set("idle");
      return;
    }
    phase.set("pending");
    saveTimer = scheduleTimer(() => {
      savedName.set(name.get());
      savedRegion.set(region.get());
      savedDomains.set(domains.get().slice());
      savedSSO.set(enforceSSO.get());
      savedAudit.set(auditStream.get());
      phase.set("done");
      toasts.push("Workspace settings saved");
      doneTimer = scheduleTimer(() => phase.set("idle"), 2500);
    }, 150);
  };

  const discard = () => {
    cancelTimer(saveTimer);
    cancelTimer(doneTimer);
    cancelTimer(checkTimer);
    name.set(savedName.get());
    region.set(savedRegion.get());
    domains.set(savedDomains.get().slice());
    enforceSSO.set(savedSSO.get());
    auditStream.set(savedAudit.get());
    nameError.set("");
    asyncError.set("");
    domainsError.set("");
    formError.set("");
    phase.set("idle");
  };

  const showConfirm = (): boolean => dirty() || phase.get() !== "idle";
  const statusText = (): string => {
    if (phase.get() === "pending") return "Saving changes...";
    if (dirty()) return "Unsaved changes";
    return "All changes saved";
  };
  const nameErrorText = (): string => (nameError.get() !== "" ? nameError.get() : asyncError.get());

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockCard
        title="General"
        description="Workspace identity, primary compute region, and verified signup domains"
        compact={true}
      >
        <Column style={{ w: "fill", minW: 0, gap: 6 }}>
          <UIArcField
            label="Workspace name"
            description="Visible across CLI, audit logs, and billing receipts."
            value={name}
            placeholder="Workspace name"
            onChange={onNameChange}
            error={() => nameErrorText()}
          />
        </Column>
        <Column style={{ w: "fill", minW: 0, gap: 6 }}>
          <UIArcField
            label="Primary region"
            control={() => (
              <UIArcSelect
                label="Primary region"
                options={REGIONS}
                value={region}
                style={{ maxW: "fill" }}
              />
            )}
          />
        </Column>
        <Column style={{ w: "fill", minW: 0, gap: 6 }}>
          <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>Allowed domains</Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: false })}>Type a domain and press Enter to add.</Text>
          <UIArcTagInput
            label="Allowed domains"
            value={domains}
            placeholder="Add verified domain..."
            style={{ maxW: "fill" }}
            onChange={(tags: string[]) => {
              domains.set(tags);
              domainsError.set("");
            }}
          />
          <FieldError error={domainsError} />
        </Column>
      </BlockCard>

      <BlockCard
        title="Security & telemetry"
        description="Authentication enforcement and real-time event streaming"
        compact={true}
      >
        <UIArcSwitch label="Enforce SAML single sign-on for all members" checked={enforceSSO} />
        <UIArcSwitch label="Stream security audit events to webhook sink" checked={auditStream} />
      </BlockCard>

      <Show when={() => formError.get() !== ""}>
        <Text style={() => ({ fg: t().danger, fontSize: 12, minH: 16, noWrap: true })}>
          {() => formError.get()}
        </Text>
      </Show>

      <Row
        style={() => ({
          direction: "horizontal",
          align: "center",
          justify: "spaceBetween",
          w: "fill",
          minW: 0,
          p: 12,
          px: 16,
          radius: 12,
          borderWidth: 1,
          borderColor: dirty() ? t().borderStrong : t().borderSubtle,
          bg: dirty() ? t().surfaceMuted : t().surface,
          gap: 10,
          wrap: true,
        })}
      >
        <Row style={{ direction: "horizontal", align: "center", gap: 8, grow: 1, minW: 0 }}>
          <Box style={() => ({ w: 7, h: 7, minW: 7, minH: 7, radius: 9999, shrink: 0, bg: dirty() ? t().warning : t().success })} />
          <Text
            style={() => ({
              fg: dirty() ? t().foreground : t().textSecondary,
              fontSize: 12,
              fontWeight: 500,
              noWrap: true,
              grow: 1,
              minW: 0,
            })}
          >
            {() => statusText()}
          </Text>
        </Row>
        <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
          <BlockButton
            label="Discard"
            variant="ghost"
            disabled={() => !dirty() || phase.get() === "pending"}
            onClick={discard}
          />
          <Show
            when={showConfirm}
            fallback={<BlockButton label="Save changes" variant="primary" disabled={true} />}
          >
            <Show when={() => phase.get() === "idle"}>
              <BlockButton label="Save changes" variant="primary" onClick={tryArm} />
            </Show>
            <Show when={() => phase.get() === "confirming"}>
              <BlockButton label="Save" variant="primary" onClick={startSave} />
              <BlockButton label="Cancel" variant="secondary" onClick={() => phase.set("idle")} />
            </Show>
            <Show when={() => phase.get() === "pending"}>
              <BlockButton label="Working..." variant="primary" loading={true} disabled={true} />
            </Show>
            <Show when={() => phase.get() === "done"}>
              <Row
                style={() => ({
                  direction: "horizontal",
                  align: "center",
                  gap: 7,
                  px: 12,
                  h: 36,
                  minH: 36,
                  radius: 18,
                  borderWidth: 1,
                  borderColor: t().borderSubtle,
                  bg: t().surface,
                })}
              >
                <BlockIcon name="Check" size={15} tone="success" />
                <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>Saved</Text>
              </Row>
            </Show>
          </Show>
        </Row>
      </Row>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
