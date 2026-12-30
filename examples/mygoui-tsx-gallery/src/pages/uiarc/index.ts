import type { ControlPageModule } from "../controls/types";
import commandPalette from "./command-palette";
import dataTable from "./data-table";
import dropdownMenu from "./dropdown-menu";
import filterToolbar from "./filter-toolbar";
import filterableCollection from "./filterable-collection";
import flyout from "./flyout";
import popconfirm from "./popconfirm";
import reorderableList from "./reorderable-list";
import sheet from "./sheet";
import splitButton from "./split-button";
import treeTable from "./tree-table";
import treeView from "./tree-view";
import virtualList from "./virtual-list";

export * from "../controls/types";

export const UIARC_PAGES: Record<string, ControlPageModule> = {
  "sheet": sheet,
  "popconfirm": popconfirm,
  "dropdown-menu": dropdownMenu,
  "split-button": splitButton,
  "command-palette": commandPalette,
  "flyout": flyout,
  "tree-table": treeTable,
  "data-table": dataTable,
  "virtual-list": virtualList,
  "tree-view": treeView,
  "reorderable-list": reorderableList,
  "filter-toolbar": filterToolbar,
  "filterable-collection": filterableCollection,
};
