import type { Appearance } from "mygoui-tsx";
import type { GallerySignals } from "../../signals";

export interface ApiRow {
  name: string;
  type: string;
  defaultValue: string;
  description: string;
}

export interface KeyRow {
  keys: string;
  description: string;
}

/**
 * A documented example for the shared Examples section. Pages opt in by
 * populating `examples`; the gallery shell renders nothing when it is absent.
 */
export interface ControlExample {
  title?: string;
  description?: string;
  code?: string;
  filename?: string;
  language?: string;
  preview?: (props: ControlPreviewProps) => unknown;
}

export type ControlDocRenderer = (props: ControlPreviewProps) => unknown;

export interface ControlMeta {
  summary: string;
  code: string;
  /** Language/filename overrides for the Usage and Code tabs; defaults by section. */
  codeLanguage?: string;
  codeFilename?: string;
  /** Reference gallery documentation fields (rendered only when populated). */
  keywords?: string;
  whenToUse?: string[];
  whenNotToUse?: string[];
  examples?: ControlExample[];
  variants?: ControlDocRenderer;
  motion?: string[];
  responsive?: string[];
  performance?: string[];
  aiNotes?: string[];
  api: ApiRow[];
  keyboard: KeyRow[];
  accessibility: string | string[];
  related: string[];
}

export interface ControlPreviewProps {
  signals: GallerySignals;
  app: Appearance;
  /** Active gallery section, for shared Headless/UIArc page modules. */
  section?: string;
}

export interface ControlPageModule {
  meta: ControlMeta;
  Preview: (props: ControlPreviewProps) => unknown;
}

/**
 * Defines a Gallery control page from its metadata and preview renderer.
 * Each page file only declares its unique copy, code sample and preview; the
 * module shell/registration shape stays uniform across the catalog.
 */
export function defineControlPage(
  meta: ControlMeta,
  Preview: (props: ControlPreviewProps) => unknown
): ControlPageModule {
  return { meta, Preview };
}
