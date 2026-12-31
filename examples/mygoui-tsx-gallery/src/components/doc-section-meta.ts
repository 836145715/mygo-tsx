// Pure helpers for the shared Gallery documentation section framework.
// Presence is driven entirely by optional ControlMeta fields so pages can
// populate richer docs incrementally without shell changes.
import type { ControlExample, ControlMeta } from "../pages/controls/types";

export type DocSectionId =
  | "preview"
  | "usage"
  | "examples"
  | "variants"
  | "when-to-use"
  | "api"
  | "keyboard"
  | "accessibility"
  | "motion"
  | "responsive"
  | "performance"
  | "ai-notes"
  | "related";

export interface DocSectionDef {
  id: DocSectionId;
  title: string;
}

/** Reference gallery section order (shared by the page body and inspector). */
export const DOC_SECTIONS: DocSectionDef[] = [
  { id: "preview", title: "Preview" },
  { id: "usage", title: "Usage" },
  { id: "examples", title: "Examples" },
  { id: "variants", title: "Variants & States" },
  { id: "when-to-use", title: "When to use" },
  { id: "api", title: "API reference" },
  { id: "keyboard", title: "Keyboard interactions" },
  { id: "accessibility", title: "Accessibility" },
  { id: "motion", title: "Motion" },
  { id: "responsive", title: "Responsive behavior" },
  { id: "performance", title: "Performance" },
  { id: "ai-notes", title: "Notes for AI" },
  { id: "related", title: "Related" },
];

/** Normalizes a prose list or a single (possibly multi-line) string. */
export function docBullets(value: string | string[] | undefined | null): string[] {
  if (value === undefined || value === null) return [];
  const items = Array.isArray(value) ? value : String(value).split(/\r?\n/);
  const out: string[] = [];
  for (const item of items) {
    const text = String(item === undefined || item === null ? "" : item).trim();
    if (text !== "") out.push(text);
  }
  return out;
}

export function hasDocItems(items: unknown[] | undefined | null): boolean {
  return Array.isArray(items) && items.length > 0;
}

/** Resolves which documentation sections the current page actually renders. */
export function docSectionPresence(
  meta: ControlMeta | null | undefined,
  section?: string
): Record<DocSectionId, boolean> {
  const headless = (section || "").toLowerCase() === "headless";
  const code = meta && typeof meta.code === "string" ? meta.code.trim() : "";
  return {
    preview: true,
    usage: !headless && code !== "",
    examples: Boolean(meta && hasDocItems(meta.examples)),
    variants: Boolean(meta && typeof meta.variants === "function"),
    "when-to-use": Boolean(
      meta && (hasDocItems(meta.whenToUse) || hasDocItems(meta.whenNotToUse))
    ),
    api: Boolean(meta && hasDocItems(meta.api)),
    keyboard: Boolean(meta && hasDocItems(meta.keyboard)),
    accessibility: Boolean(meta && docBullets(meta.accessibility).length > 0),
    motion: Boolean(meta && hasDocItems(meta.motion)),
    responsive: Boolean(meta && hasDocItems(meta.responsive)),
    performance: Boolean(meta && hasDocItems(meta.performance)),
    "ai-notes": Boolean(meta && hasDocItems(meta.aiNotes)),
    related: Boolean(meta && hasDocItems(meta.related)),
  };
}

/** Inspector entry titles for the current page (reference "On this page"). */
export function inspectorSectionTitles(
  meta: ControlMeta | null | undefined,
  section?: string
): string[] {
  const presence = docSectionPresence(meta, section);
  const out: string[] = [];
  for (const def of DOC_SECTIONS) {
    if (presence[def.id]) out.push(def.title);
  }
  return out;
}

/** Reference Usage/Code language: Go snippets for Blocks/Screens, TSX elsewhere. */
export function docCodeLanguage(meta: ControlMeta | null | undefined, section?: string): string {
  if (meta && meta.codeLanguage) return String(meta.codeLanguage);
  const sec = (section || "").toLowerCase();
  return sec === "blocks" || sec === "screens" ? "go" : "tsx";
}

export function docCodeFilename(
  meta: ControlMeta | null | undefined,
  moduleId: string,
  section?: string
): string {
  if (meta && meta.codeFilename) return String(meta.codeFilename);
  return (moduleId || "example") + "." + docCodeLanguage(meta, section);
}

export function docSlug(id: string): string {
  return String(id || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function docMarkdownPath(section: string | undefined, moduleId: string): string {
  const sec = (section || "").toLowerCase();
  const group = sec === "uiarc" || sec === "components" ? "components" : sec || "components";
  return "mygoui/" + group + "/" + docSlug(moduleId) + ".md";
}

/** Complete assistant-facing Markdown reference built from ControlMeta. */
export function buildDocMarkdown(
  title: string,
  meta: ControlMeta | null | undefined,
  section: string | undefined,
  moduleId: string
): string {
  if (!meta) return "";
  const lines: string[] = [];
  lines.push("# " + (title || "Component"));
  lines.push("");
  if (meta.summary) {
    lines.push(meta.summary);
    lines.push("");
  }
  lines.push("- Reference: `" + docMarkdownPath(section, moduleId) + "`");
  lines.push("");

  const code = meta.code ? meta.code.trim() : "";
  const headless = (section || "").toLowerCase() === "headless";
  if (!headless && code) {
    lines.push("## Usage");
    lines.push("");
    lines.push("```" + docCodeLanguage(meta, section));
    lines.push(code);
    lines.push("```");
    lines.push("");
  }
  const examples: ControlExample[] = Array.isArray(meta.examples) ? meta.examples : [];
  if (examples.length > 0) {
    lines.push("## Examples");
    lines.push("");
    for (const ex of examples) {
      if (ex.title) {
        lines.push("### " + ex.title);
        lines.push("");
      }
      if (ex.code) {
        lines.push("```" + (ex.language || docCodeLanguage(meta, section)));
        lines.push(ex.code.trim());
        lines.push("```");
        lines.push("");
      }
    }
  }
  const writeBullets = (heading: string, items: string[]) => {
    if (!items.length) return;
    lines.push("## " + heading);
    lines.push("");
    for (const item of items) lines.push("- " + item);
    lines.push("");
  };
  const whenToUse = docBullets(meta.whenToUse);
  const whenNot = docBullets(meta.whenNotToUse);
  if (whenToUse.length || whenNot.length) {
    lines.push("## When to use");
    lines.push("");
    if (whenToUse.length) {
      lines.push("### Recommended");
      lines.push("");
      for (const item of whenToUse) lines.push("- " + item);
      lines.push("");
    }
    if (whenNot.length) {
      lines.push("### Avoid when");
      lines.push("");
      for (const item of whenNot) lines.push("- " + item);
      lines.push("");
    }
  }
  if (Array.isArray(meta.api) && meta.api.length > 0) {
    lines.push("## API reference");
    lines.push("");
    lines.push("| Prop | Type | Default | Description |");
    lines.push("| --- | --- | --- | --- |");
    for (const row of meta.api) {
      lines.push(
        "| `" +
          row.name +
          "` | `" +
          row.type +
          "` | `" +
          (row.defaultValue || "—") +
          "` | " +
          row.description +
          " |"
      );
    }
    lines.push("");
  }
  if (Array.isArray(meta.keyboard) && meta.keyboard.length > 0) {
    lines.push("## Keyboard interactions");
    lines.push("");
    for (const row of meta.keyboard) {
      lines.push("- **" + row.keys + "**: " + row.description);
    }
    lines.push("");
  }
  writeBullets("Accessibility", docBullets(meta.accessibility));
  writeBullets("Motion", docBullets(meta.motion));
  writeBullets("Responsive behavior", docBullets(meta.responsive));
  writeBullets("Performance", docBullets(meta.performance));
  writeBullets("Notes for AI", docBullets(meta.aiNotes));
  if (Array.isArray(meta.related) && meta.related.length > 0) {
    lines.push("## Related");
    lines.push("");
    for (const rel of meta.related) lines.push("- " + rel);
    lines.push("");
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
