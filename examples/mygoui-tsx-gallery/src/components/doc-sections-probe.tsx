// Test-only entry that exercises every optional shared documentation section.
// Not part of the Gallery app bundle; built by shared_layout_docs_test.go.
import { Column, Text } from "@mygo-tsx/core";
import { createAppearance, type Appearance } from "mygoui-tsx";
import { createGallerySignals } from "../signals";
import type { ControlMeta, ControlPreviewProps } from "../pages/controls/types";
import { DocAiNotes } from "./DocAiNotes";
import { DocBulletList } from "./DocBulletList";
import { DocExamples } from "./DocExamples";
import { DocRelated } from "./DocRelated";
import { DocVariants } from "./DocVariants";
import { DocWhenToUse } from "./DocWhenToUse";
import { buildDocMarkdown, docBullets, docMarkdownPath } from "./doc-section-meta";

const probeMeta: ControlMeta = {
  summary: "Probe summary.",
  code: "const probe = true;",
  whenToUse: ["Use probe when testing docs."],
  whenNotToUse: ["Avoid probe in production."],
  examples: [
    {
      title: "Probe example",
      code: "const example = 1;",
      filename: "probe-example.tsx",
      preview: () => <Text>probe-example-preview</Text>,
    },
  ],
  variants: () => <Text>probe-variant-showcase</Text>,
  motion: ["Probe motion note."],
  responsive: ["Probe responsive note."],
  performance: ["Probe performance note."],
  aiNotes: ["Probe AI note."],
  api: [],
  keyboard: [],
  accessibility: "Probe accessibility note.",
  related: ["Button"],
};

function ProbeBody(props: { app: Appearance; signals: ControlPreviewProps["signals"] }) {
  const { app, signals } = props;
  return (
    <Column style={{ w: "fill", gap: 10 }}>
      <Text>probe-doc-sections</Text>
      <DocExamples
        app={app}
        signals={signals}
        moduleId={() => "probe"}
        section={() => "uiarc"}
        examples={() => probeMeta.examples || []}
      />
      <DocVariants
        app={app}
        signals={signals}
        moduleId={() => "probe"}
        variants={() => probeMeta.variants}
      />
      <DocWhenToUse
        app={app}
        whenToUse={() => docBullets(probeMeta.whenToUse)}
        whenNotToUse={() => docBullets(probeMeta.whenNotToUse)}
      />
      <DocBulletList app={app} items={() => docBullets(probeMeta.motion)} />
      <DocBulletList app={app} items={() => docBullets(probeMeta.responsive)} />
      <DocBulletList app={app} items={() => docBullets(probeMeta.performance)} />
      <DocAiNotes
        app={app}
        notes={() => docBullets(probeMeta.aiNotes)}
        markdownPath={() => docMarkdownPath("uiarc", "probe")}
        markdown={() => buildDocMarkdown("Probe", probeMeta, "uiarc", "probe")}
      />
      <DocRelated
        app={app}
        rels={() => probeMeta.related}
        section={() => "uiarc"}
      />
    </Column>
  );
}

export default function DocSectionsProbe() {
  const app = createAppearance({ dark: false, accent: "Neutral" });
  const signals = createGallerySignals();
  return <ProbeBody app={app} signals={signals} />;
}
