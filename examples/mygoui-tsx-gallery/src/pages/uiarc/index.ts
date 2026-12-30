import type { ControlPageModule } from "../controls/types";
import commandPalette from "./command-palette";
import dropdownMenu from "./dropdown-menu";
import flyout from "./flyout";
import popconfirm from "./popconfirm";
import sheet from "./sheet";
import splitButton from "./split-button";

export const UIARC_PAGES: Record<string, ControlPageModule> = {
  "sheet": sheet,
  "popconfirm": popconfirm,
  "dropdown-menu": dropdownMenu,
  "split-button": splitButton,
  "command-palette": commandPalette,
  "flyout": flyout,
};
