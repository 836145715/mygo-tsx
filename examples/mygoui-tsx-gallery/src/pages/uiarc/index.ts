import type { ControlPageModule } from "../controls/types";
import treeTable from "./tree-table";
import dataTable from "./data-table";
import virtualList from "./virtual-list";
import treeView from "./tree-view";
import reorderableList from "./reorderable-list";
import filterToolbar from "./filter-toolbar";
import filterableCollection from "./filterable-collection";

export * from "../controls/types";

export const UIARC_PAGES: Record<string, ControlPageModule> = {
  "tree-table": treeTable,
  "data-table": dataTable,
  "virtual-list": virtualList,
  "tree-view": treeView,
  "reorderable-list": reorderableList,
  "filter-toolbar": filterToolbar,
  "filterable-collection": filterableCollection,
};
