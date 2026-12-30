import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcIcon } from "../uiarc/icons";
import { UIArcInput } from "../uiarc/input";
import {
  type CompositionBaseProps,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface AiCopilotPanelBlockProps extends CompositionBaseProps {}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

const SUGGESTIONS = ["Summarize this week's deploys", "Draft a release note", "Find failing checks"];

export function AiCopilotPanelBlock(props: AiCopilotPanelBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const prompt = signal("");
  const nextId = signal(2);
  const messages = signal<ChatMessage[]>([
    { id: "m0", role: "assistant", text: "I can inspect deployments, summarize incidents or draft release notes. What should we look at?" },
    { id: "m1", role: "user", text: "Summarize this week's staging deploys." },
  ]);
  const replyFor = (text: string): string => {
    const lower = text.toLowerCase();
    if (lower.includes("deploy")) {
      return "Staging saw 6 deploys this week: 5 succeeded and 1 rolled back during the billing migration rehearsal.";
    }
    if (lower.includes("release") || lower.includes("note")) {
      return "Draft release note: improved command palette search, faster workspace switching and a safer rollback flow.";
    }
    if (lower.includes("failing") || lower.includes("check")) {
      return "Two checks need attention: visual snapshot drift in the settings screen and a flaky queue retry test.";
    }
    return "Here is a concise summary of that request based on the current workspace context.";
  };
  const send = (text?: string) => {
    const value = (text === undefined ? prompt.get() : text).trim();
    if (!value) return;
    const id = String(nextId.get());
    nextId.set(nextId.get() + 1);
    messages.update((list) => [
      ...list,
      { id: "u" + id, role: "user", text: value },
      { id: "a" + id, role: "assistant", text: replyFor(value) },
    ]);
    prompt.set("");
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="AI Copilot panel"
        subtitle="Contextual assistant with suggestions and conversation history"
        trailing={<Badge tone="violet" size="small">Preview</Badge>}
      />
      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          maxH: compact() ? 250 : 280,
          gap: 8,
          p: 10,
          radius: 12,
          borderWidth: 1,
          borderColor: t().borderSubtle,
          bg: t().surfaceMuted,
          overflow: "clip",
        })}
      >
        <For each={() => messages.get()} key={(m: ChatMessage) => m.id}>
          {(m: ChatMessage) => (
            <Row
              style={() => ({
                w: "fill",
                minW: 0,
                direction: "horizontal",
                justify: m.role === "user" ? "end" : "start",
                align: "start",
              })}
            >
              <Column
                style={() => ({
                  maxW: compact() ? "fill" : 420,
                  w: "fit",
                  minW: 0,
                  p: 9,
                  gap: 3,
                  radius: 12,
                  borderWidth: 1,
                  borderColor: m.role === "user" ? t().accentBorder : t().border,
                  bg: m.role === "user" ? t().accentSubtle : t().surface,
                })}
              >
                <Row style={{ gap: 5, align: "center" }}>
                  <UIArcIcon
                    name={m.role === "user" ? "Save" : "Info"}
                    size={12}
                    tone={m.role === "user" ? "accent" : "secondary"}
                  />
                  <Text style={() => ({ fg: t().textMuted, fontSize: 10, fontWeight: 500, noWrap: true })}>
                    {m.role === "user" ? "You" : "Copilot"}
                  </Text>
                </Row>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, lineHeight: 1.45, noWrap: false })}>
                  {m.text}
                </Text>
              </Column>
            </Row>
          )}
        </For>
      </Column>
      <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", wrap: true }}>
        {SUGGESTIONS.map((suggestion) => (
          <UIArcButton
            key={suggestion}
            label={"suggestion-" + suggestion}
            text={suggestion}
            variant="ghost"
            size="small"
            onClick={() => send(suggestion)}
          />
        ))}
      </Row>
      <Separator />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 8,
          align: "center",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <UIArcInput
          label="Copilot prompt"
          placeholder="Ask Copilot about this workspace…"
          value={prompt}
          style={{ w: "fill", minW: 0, grow: 1 }}
        />
        <UIArcButton
          label="Send prompt"
          text="Send"
          variant="primary"
          size="small"
          leading={<UIArcIcon name="ChevronRight" size={14} tone="accentForeground" />}
          onClick={() => send()}
        />
      </Row>
      <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
        Responses are deterministic in this gallery preview; connect a host service for live completions.
      </Text>
    </Surface>
  );
}
