import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { Separator } from "../components/separator";
import { UIArcButton } from "../uiarc/button";
import { UIArcInput } from "../uiarc/input";
import { UIArcSelect } from "../uiarc/select";
import { UIArcSlider } from "../uiarc/slider";
import {
  type CompositionBaseProps,
  Inset,
  SectionHeader,
  Surface,
  useCompositionView,
} from "./shared";

export interface PromptStudioBlockProps extends CompositionBaseProps {}

const TEMPLATES = ["Support reply", "Release notes", "Incident summary"];
const MODELS = ["Fast", "Balanced", "Reasoning"];
const DEFAULT_PROMPTS: Record<string, string> = {
  "Support reply": "You are a concise support agent. Answer with empathy and next steps.\nContext: {{ticket}}",
  "Release notes": "Summarize merged changes for customers. Highlight fixes and migration steps.\nRelease: {{version}}",
  "Incident summary": "Write a factual incident summary with impact, timeline and follow-ups.\nIncident: {{incident}}",
};

export function PromptStudioBlock(props: PromptStudioBlockProps = {}) {
  const { t, compact } = useCompositionView();
  const template = signal("Release notes");
  const prompt = signal(DEFAULT_PROMPTS["Release notes"]);
  const model = signal("Balanced");
  const temperature = signal(0.4);
  const output = signal("");
  const run = () => {
    const trimmed = prompt.get().trim();
    if (!trimmed) {
      output.set("Add a prompt before running the preview.");
      return;
    }
    output.set(
      `[${model.get()} · temp ${temperature.get().toFixed(1)}] ${template.get()}: ${trimmed.split("\n")[0]}`
    );
  };
  const selectTemplate = (name: string) => {
    template.set(name);
    prompt.set(DEFAULT_PROMPTS[name] || "");
    output.set("");
  };

  return (
    <Surface label={props.label} style={props.style}>
      <SectionHeader
        title="Prompt studio"
        subtitle="Compose and test reusable prompt templates"
        trailing={<Badge tone="violet" size="small">Draft</Badge>}
      />
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "end",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={() => ({ w: compact() ? "fill" : 190, minW: 0, gap: 4 })}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            TEMPLATE
          </Text>
          <UIArcSelect
            label="Prompt template"
            options={TEMPLATES}
            value={template}
            style={{ w: "fill", maxW: "fill" }}
          />
        </Column>
        <Column style={() => ({ w: compact() ? "fill" : 170, minW: 0, gap: 4 })}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            MODEL
          </Text>
          <UIArcSelect
            label="Prompt model"
            options={MODELS}
            value={model}
            style={{ w: "fill", maxW: "fill" }}
          />
        </Column>
      </Row>
      <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", wrap: true }}>
        {TEMPLATES.map((name) => (
          <UIArcButton
            key={name}
            label={"template-" + name}
            text={name}
            variant={name === template.get() ? "secondary" : "ghost"}
            size="small"
            onClick={() => selectTemplate(name)}
          />
        ))}
      </Row>
      <Column style={{ w: "fill", minW: 0, gap: 5 }}>
        <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
          System prompt
        </Text>
        <UIArcInput
          label="System prompt"
          multiline
          rows={3}
          value={prompt}
          style={{ w: "fill", minW: 0 }}
        />
      </Column>
      <UIArcSlider
        label="Temperature"
        value={temperature}
        min={0}
        max={1}
        step={0.1}
        format={(v: number) => v.toFixed(1)}
        style={{ w: "fill", maxW: "fill" }}
      />
      <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
        <UIArcButton label="Run prompt preview" text="Run preview" variant="primary" size="small" onClick={run} />
        <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: false, grow: 1, minW: 0 })}>
          {() => `${prompt.get().length} characters · model ${model.get()} · temp ${temperature.get().toFixed(1)}`}
        </Text>
      </Row>
      <Inset style={() => ({ gap: 6 })}>
        <Row style={{ w: "fill", minW: 0, gap: 6, align: "center", wrap: true }}>
          <Text style={{ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true }}>
            PREVIEW OUTPUT
          </Text>
          <Badge tone="neutral" size="small">local</Badge>
        </Row>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 12, lineHeight: 1.45, noWrap: false })}>
          {() => output.get() || "Run the preview to test this prompt template."}
        </Text>
      </Inset>
      <Separator />
      <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false })}>
        Variables such as {"{{version}}"} are plain text placeholders in this preview.
      </Text>
    </Surface>
  );
}
