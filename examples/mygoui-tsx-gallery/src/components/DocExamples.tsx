import { Column, For, Text } from "@mygo-tsx/core";
import { themedTokens, type Appearance } from "mygoui-tsx";
import type { ControlExample, ControlPreviewProps } from "../pages/controls/types";
import { CodeBlock } from "./CodeBlock";
import { docCodeLanguage } from "./doc-section-meta";

export interface DocExamplesProps {
  app: Appearance;
  signals: ControlPreviewProps["signals"];
  moduleId: () => string;
  section: () => string;
  examples: () => ControlExample[];
}

/** Reference Examples section: optional preview panel + code block per example. */
export function DocExamples(props: DocExamplesProps) {
  const { app, signals, moduleId, section, examples } = props;
  const t = () => themedTokens(app);

  return (
    <Column label="doc-examples" style={{ w: "fill", minW: 0, gap: 20 }}>
      <For
        each={() =>
          examples().map((example, index) => ({
            key: moduleId() + ":" + index + ":" + (example.title || ""),
            index,
            example,
          }))
        }
        key={(item: { key: string; index: number; example: ControlExample }) => item.key}
      >
        {(item: { key: string; index: number; example: ControlExample }) => (
          <Column style={{ w: "fill", minW: 0, gap: 10 }}>
            {item.example.title || item.example.description ? (
              <Column style={{ w: "fill", minW: 0, gap: 4 }}>
                {item.example.title ? (
                  <Text
                    style={() => ({
                      fg: t().textSecondary,
                      fontSize: 14,
                      lineHeight: 1.45,
                      noWrap: false,
                    })}
                  >
                    {item.example.title}
                  </Text>
                ) : null}
                {item.example.description ? (
                  <Text
                    style={() => ({
                      fg: t().textMuted,
                      fontSize: 13,
                      lineHeight: 1.45,
                      noWrap: false,
                    })}
                  >
                    {item.example.description}
                  </Text>
                ) : null}
              </Column>
            ) : null}
            {item.example.preview ? (
              <Column
                style={() => ({
                  w: "fill",
                  minW: 0,
                  radius: 16,
                  borderWidth: 1,
                  borderColor: t().border,
                  p: 20,
                  gap: 12,
                  bg: t().surface,
                })}
              >
                <For
                  each={() => [moduleId() + "|example|" + item.index]}
                  key={(raw: string) => raw}
                >
                  {(_raw: string) =>
                    item.example.preview ? item.example.preview({ signals, app }) : null
                  }
                </For>
              </Column>
            ) : null}
            {item.example.code ? (
              <For
                each={() => [
                  moduleId() + "|example-code|" + item.index + "|" + item.example.code,
                ]}
                key={(raw: string) => raw}
              >
                {(_raw: string) => (
                  <CodeBlock
                    app={app}
                    code={item.example.code || ""}
                    filename={
                      item.example.filename ||
                      moduleId() + "-example-" + (item.index + 1) + "." +
                        (item.example.language || docCodeLanguage(null, section()))
                    }
                    language={item.example.language || docCodeLanguage(null, section())}
                  />
                )}
              </For>
            ) : null}
          </Column>
        )}
      </For>
    </Column>
  );
}
