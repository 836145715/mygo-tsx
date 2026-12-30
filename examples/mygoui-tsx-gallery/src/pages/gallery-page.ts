import type { ControlMeta, ControlPageModule } from "./controls/types";

/**
 * Defines a Gallery Blocks/Screens page from shared metadata and a preview
 * renderer that instantiates the exported mygoui-tsx composition.
 */
export function defineGalleryPage(
  meta: ControlMeta,
  Preview: () => unknown
): ControlPageModule {
  return { meta, Preview };
}
