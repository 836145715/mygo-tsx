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
  api: ApiRow[];
  keyboard: KeyRow[];
  accessibility: string;
  related: string[];
}

export interface ControlPreviewProps {
  signals: GallerySignals;
  app: Appearance;
}
