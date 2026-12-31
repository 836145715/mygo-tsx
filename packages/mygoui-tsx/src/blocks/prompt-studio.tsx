import { Column, Grid, Row, Show, Text, onCleanup, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcDiffViewer } from "../uiarc/diff-viewer";
import { UIArcInput } from "../uiarc/input";
import { UIArcNumberField } from "../uiarc/number-field";
import { UIArcSelect } from "../uiarc/select";
import { UIArcSlider } from "../uiarc/slider";
import { UIArcTextArea } from "../uiarc/text-area";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import {
  BlockButton,
  BlockFrame,
  BlockHeaderBar,
  BlockMuted,
  BlockSegmented,
  BlockSeparator,
  BlockToastOutlet,
  useBlockToasts,
} from "./block-kit";
import { type CompositionBaseProps, useCompositionView } from "./shared";

export interface PromptStudioBlockProps extends CompositionBaseProps {}

const V1_SYSTEM = "You are a concise incident responder. Summarize root cause and mitigation in bullet points.";

export function PromptStudioBlock(props: PromptStudioBlockProps = {}) {
  const { t } = useCompositionView();
  const toasts = useBlockToasts();
  const model = signal("Hydrogen 4");
  const temperature = signal(0.3);
  const maxTokens = signal(1024);
  const versionTab = signal("v2 (Draft)");
  const prodVer = signal("v1");
  const v2System = signal("You are a senior reliability engineer. Cite exact latency numbers, identify root cause, and list concrete rollback steps.");
  const userPrompt = signal("Draft a {{tone}} postmortem note about {{topic}}.");
  const varTopic = signal("checkout p95 spike");
  const varTone = signal("calm");
  const outputText = signal("");
  const outputTokens = signal(0);
  const streaming = signal(false);
  let timer: TimerHandle = null;
  let runGen = 0;
  onCleanup(() => cancelTimer(timer));

  const interpolatedPrompt = (): string => {
    const p = userPrompt.get().split("{{topic}}").join(varTopic.get());
    return p.split("{{tone}}").join(varTone.get());
  };

  const stopStream = () => {
    cancelTimer(timer);
    runGen++;
    streaming.set(false);
  };

  const runPrompt = () => {
    if (streaming.get()) {
      stopStream();
      return;
    }
    const gen = ++runGen;
    const sys = versionTab.get() === "v1 (Prod)" ? V1_SYSTEM : v2System.get();
    const prompt = interpolatedPrompt();
    const segments = [
      `[${model.get()} · temp=${temperature.get().toFixed(1)} · max=${maxTokens.get()}] `,
      `Response for "${prompt}": `,
      "Root cause traced to unpooled health probes bypassing the edge cache. ",
      "Immediate mitigation: restore connection reuse, apply Cache-Control: no-store, ",
      "and verify p95 returns below 40ms. ",
      `System rule applied: ${sys}`,
    ];
    outputText.set("");
    outputTokens.set(0);
    streaming.set(true);
    let outTok = 0;
    let i = 0;
    const limit = maxTokens.get();
    const step = () => {
      if (gen !== runGen) return;
      if (i >= segments.length) {
        streaming.set(false);
        return;
      }
      const seg = segments[i];
      const stepTok = Math.max(4, Math.ceil((seg.length + 3) / 4));
      if (outTok + stepTok > limit) {
        streaming.set(false);
        return;
      }
      outTok += stepTok;
      i++;
      outputText.update((cur) => cur + seg);
      outputTokens.set(outTok);
      timer = scheduleTimer(step, 18);
    };
    const first = segments[0];
    const firstTok = Math.max(4, Math.ceil((first.length + 3) / 4));
    if (firstTok > limit) {
      streaming.set(false);
      return;
    }
    outTok += firstTok;
    i = 1;
    outputText.set(first);
    outputTokens.set(outTok);
    timer = scheduleTimer(step, 18);
  };

  const displayOutput = (): string => {
    if (outputText.get() !== "") return outputText.get();
    if (streaming.get()) return "";
    return "Click Run prompt to stream a simulated response using the interpolated template and model parameters.";
  };

  return (
    <BlockFrame label={props.label} style={props.style}>
      <BlockHeaderBar
        title="Prompt studio"
        subtitle="Tune model parameters, interpolate template variables, diff versions, and stream outputs"
        trailing={
          <>
            <UIArcSelect
              label="Model"
              options={["Hydrogen 4", "Neon 4", "Flash Lite"]}
              value={model}
              style={{ maxW: 200 }}
              triggerStyle={{ minW: 136, h: 30, minH: 30 }}
            />
            <BlockSegmented
              label="Prompt version"
              items={["v1 (Prod)", "v2 (Draft)", "Diff"]}
              value={versionTab}
            />
          </>
        }
      />

      <BlockMuted padding={12} gap={12} radius={12}>
        <Grid columns={() => "repeat(auto-fit, minmax(160px, 1fr))"} style={{ gap: 16, w: "fill", minW: 0, align: "center" }}>
          <Column style={{ minW: 160, gap: 4 }}>
            <Row style={{ direction: "horizontal", justify: "spaceBetween", w: "fill" }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>Temperature</Text>
              <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
                {() => temperature.get().toFixed(1)}
              </Text>
            </Row>
            <UIArcSlider
              label="Temperature"
              value={temperature}
              min={0}
              max={1}
              step={0.1}
              showLabel={false}
              showValue={false}
              style={{ maxW: "fill", px: 0, gap: 0 }}
            />
          </Column>
          <Column style={{ minW: 160, gap: 4 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>Max tokens</Text>
            <UIArcNumberField
              label="Max tokens"
              value={maxTokens}
              min={256}
              max={4096}
              step={256}
              style={{ maxW: 176, h: 34, minH: 34 }}
            />
          </Column>
          <Column style={{ minW: 160, gap: 4 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>Variables</Text>
            <Row style={{ direction: "horizontal", gap: 8, w: "fill" }}>
              <UIArcInput
                label="Topic variable"
                placeholder="topic"
                value={varTopic}
                style={{ grow: 1, minW: 70 }}
              />
              <UIArcInput
                label="Tone variable"
                placeholder="tone"
                value={varTone}
                style={{ grow: 1, minW: 60 }}
              />
            </Row>
          </Column>
        </Grid>
      </BlockMuted>

      <Show
        when={() => versionTab.get() === "v1 (Prod)"}
        fallback={
          <Show
            when={() => versionTab.get() === "Diff"}
            fallback={
              <Row style={{ direction: "horizontal", wrap: true, gap: 12, w: "fill" }}>
                <Column style={{ grow: 1, minW: 200, gap: 6 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                    System prompt (v2 Draft)
                  </Text>
                  <UIArcTextArea
                    label="System prompt"
                    placeholder="System instructions..."
                    value={v2System}
                    rows={3}
                  />
                </Column>
                <Column style={{ grow: 1, minW: 200, gap: 6 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                    User prompt template
                  </Text>
                  <UIArcTextArea
                    label="User prompt"
                    placeholder="Prompt with {{variables}}..."
                    value={userPrompt}
                    rows={3}
                  />
                </Column>
              </Row>
            }
          >
            <UIArcDiffViewer
              label="System prompt diff v1 to v2"
              filename="system_prompt.txt"
              language="text"
              oldText={V1_SYSTEM}
              newText={() => v2System.get()}
              layout="unified"
              maxHeight={150}
            />
          </Show>
        }
      >
        <BlockMuted padding={12} gap={6} radius={10}>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>
            v1 System prompt (Production)
          </Text>
          <Text style={() => ({ fg: t().foreground, fontSize: 14, lineHeight: 1.45, noWrap: false })}>
            {V1_SYSTEM}
          </Text>
        </BlockMuted>
      </Show>

      <BlockMuted padding={12} gap={10} radius={12}>
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
          <Column style={{ gap: 2, grow: 1, minW: 0 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
              Compiled user prompt & output
            </Text>
            <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true })}>
              {() => interpolatedPrompt()}
            </Text>
          </Column>
          <Row style={{ direction: "horizontal", align: "center", gap: 8, shrink: 0 }}>
            <Badge tone="neutral" size="small" pill>
              {() => `Prod: ${prodVer.get()} · ${outputTokens.get()} tok`}
            </Badge>
            <BlockButton
              label="Promote v2"
              variant="secondary"
              disabled={() => prodVer.get() === "v2"}
              onClick={() => {
                prodVer.set("v2");
                toasts.push("Promoted v2 prompt to production", { type: "success" });
              }}
            />
            <BlockButton
              label={() => (streaming.get() ? "Stop" : "Run prompt")}
              variant="primary"
              onClick={runPrompt}
            />
          </Row>
        </Row>
        <BlockSeparator />
        <Text style={() => ({ fg: t().foreground, fontSize: 14, lineHeight: 1.5, noWrap: false })}>
          {() => displayOutput()}
        </Text>
      </BlockMuted>
      <BlockToastOutlet toasts={toasts.toasts} remove={toasts.remove} />
    </BlockFrame>
  );
}
