import type { ControlPageModule } from "./controls/types";
import { CONTROL_PAGES } from "./controls";
import { BLOCK_PAGES } from "./blocks";
import { SCREEN_PAGES } from "./screens";

// Shared page registry used by ControlsPage for Headless/UIArc/Blocks/Screens.
// Page ids are unique across the mirrored catalog datasets.
export const GALLERY_PAGES: Record<string, ControlPageModule> = {
  ...CONTROL_PAGES,
  ...BLOCK_PAGES,
  ...SCREEN_PAGES,
};
