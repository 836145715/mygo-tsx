import type { ControlPageModule } from "./controls/types";
import { CONTROL_PAGES } from "./controls";
import { UIARC_PAGES } from "./uiarc";
import { BLOCK_PAGES } from "./blocks";
import { SCREEN_PAGES } from "./screens";

// Shared page registry used by ControlsPage for Headless/UIArc/Blocks/Screens.
// Page ids are unique across the mirrored catalog datasets, except that the
// UIArc section may override a shared Headless page id with a UIArc-specific
// page module (for example command-palette).
export const GALLERY_PAGES: Record<string, ControlPageModule> = {
  ...CONTROL_PAGES,
  ...BLOCK_PAGES,
  ...SCREEN_PAGES,
};

export function resolveGalleryPage(
  sectionId: string,
  pageId: string
): ControlPageModule | undefined {
  if (sectionId === "uiarc" && UIARC_PAGES[pageId]) {
    return UIARC_PAGES[pageId];
  }
  return GALLERY_PAGES[pageId];
}
