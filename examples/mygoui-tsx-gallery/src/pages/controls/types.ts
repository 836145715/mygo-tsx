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

export interface ControlMeta {
  summary: string;
  code: string;
  /** Reference gallery documentation fields (shown by page shells that support them). */
  whenToUse?: string[];
  keywords?: string;
  api: ApiRow[];
  keyboard: KeyRow[];
  accessibility: string;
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
