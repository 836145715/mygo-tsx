// Shared lookup helpers for the Gallery page shell: resolve the current page
// module/meta from catalog signals and resolve Related titles to catalog pages.
import {
  SECTIONS,
  findPage,
  uiarcModuleId,
  type PageEntry,
  type SectionDef,
  type SectionId,
} from "../catalog";
import { resolveGalleryPage } from "../pages/registry";
import type { ControlMeta, ControlPageModule } from "../pages/controls/types";

export interface ResolvedGalleryPage {
  section: SectionDef;
  groupId: string;
  groupTitle: string;
  page: PageEntry;
  moduleId: string;
  module: ControlPageModule;
}

export function resolveGalleryModule(
  sectionId: SectionId | string,
  groupId: string,
  pageId: string
): ResolvedGalleryPage | null {
  const found = findPage(sectionId as SectionId, groupId, pageId);
  if (!found) return null;
  const moduleId = sectionId === "uiarc" ? uiarcModuleId(pageId) : pageId;
  const module = resolveGalleryPage(sectionId as SectionId, moduleId);
  if (!module) return null;
  return {
    section: found.section,
    groupId: found.group.id,
    groupTitle: found.group.title,
    page: found.page,
    moduleId,
    module,
  };
}

export function galleryMetaFor(
  sectionId: SectionId | string,
  groupId: string,
  pageId: string
): ControlMeta | null {
  return resolveGalleryModule(sectionId, groupId, pageId)?.module.meta || null;
}

export interface RelatedTarget {
  rel: string;
  sectionId: SectionId;
  sectionLabel: string;
  kindLabel: string;
  groupId: string;
  groupTitle: string;
  page: PageEntry;
  meta: ControlMeta | null;
}

function normalizeTitle(value: string): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function sectionKindLabel(sectionId: SectionId | string): string {
  switch (sectionId) {
    case "uiarc":
      return "UIArc";
    case "blocks":
      return "Block";
    case "screens":
      return "Screen";
    case "headless":
      return "Headless";
    default:
      return String(sectionId);
  }
}

function relatedQuery(rel: string): { text: string; preferSection: SectionId | null } {
  let raw = String(rel || "").trim();
  let preferSection: SectionId | null = null;
  const lower = raw.toLowerCase();
  if (lower.startsWith("uiarc ")) {
    raw = raw.slice(6);
    preferSection = "uiarc";
  }
  const paren = raw.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (paren) {
    const hint = normalizeTitle(paren[2]);
    if (hint === "uiarc" || hint === "component") preferSection = "uiarc";
    else if (hint === "block") preferSection = "blocks";
    else if (hint === "screen") preferSection = "screens";
    else if (hint === "headless") preferSection = "headless";
    raw = paren[1];
  }
  return { text: raw, preferSection };
}

/** Resolves a Related display string to the best catalog page (if any). */
export function resolveRelatedTarget(rel: string, currentSection: string): RelatedTarget | null {
  const query = relatedQuery(rel);
  const want = normalizeTitle(query.text);
  if (!want) return null;
  let bestScore = 0;
  let best: RelatedTarget | null = null;
  for (const section of SECTIONS) {
    for (const group of section.groups) {
      for (const page of group.pages) {
        const titleKey = normalizeTitle(page.title);
        const idKey = normalizeTitle(page.id);
        let score = 0;
        if (titleKey === want || idKey === want) score = 100;
        else if (titleKey.startsWith(want) || want.startsWith(titleKey)) score = 70;
        else if (titleKey.includes(want) || want.includes(titleKey)) score = 50;
        if (score === 0) continue;
        if (query.preferSection && section.id === query.preferSection) score += 20;
        else if (!query.preferSection && section.id === currentSection) score += 8;
        // Prefer shorter titles when both contain each other (e.g. "Meter" -> "Meter").
        score -= Math.min(10, Math.max(0, titleKey.length - want.length) / 8);
        if (score > bestScore) {
          bestScore = score;
          const moduleId = section.id === "uiarc" ? uiarcModuleId(page.id) : page.id;
          const mod = resolveGalleryPage(section.id, moduleId);
          best = {
            rel,
            sectionId: section.id,
            sectionLabel: section.label,
            kindLabel: sectionKindLabel(section.id),
            groupId: group.id,
            groupTitle: group.title,
            page,
            meta: mod?.meta || null,
          };
        }
      }
    }
  }
  return best;
}

export function resolveRelatedTargets(
  rels: string[],
  currentSection: string
): RelatedTarget[] {
  const out: RelatedTarget[] = [];
  for (const rel of rels) {
    const target = resolveRelatedTarget(rel, currentSection);
    if (target) out.push(target);
  }
  return out;
}
