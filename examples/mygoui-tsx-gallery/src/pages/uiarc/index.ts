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
import calendar from "./uiarc-calendar";
import rangeCalendar from "./uiarc-range-calendar";
import datePicker from "./uiarc-date-picker";
import dateRangePicker from "./uiarc-date-range-picker";
import timePicker from "./uiarc-time-picker";
import colorPicker from "./uiarc-color-picker";
import colorWell from "./uiarc-color-well";
import lineChart from "./line-chart";
import barChart from "./bar-chart";
import donutChart from "./donut-chart";
import sparkline from "./sparkline";
import gauge from "./gauge";
import activityHeatmap from "./activity-heatmap";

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
  "uiarc-calendar": calendar,
  "uiarc-range-calendar": rangeCalendar,
  "uiarc-date-picker": datePicker,
  "uiarc-date-range-picker": dateRangePicker,
  "uiarc-time-picker": timePicker,
  "uiarc-color-picker": colorPicker,
  "uiarc-color-well": colorWell,
  "line-chart": lineChart,
  "bar-chart": barChart,
  "donut-chart": donutChart,
  "sparkline": sparkline,
  "gauge": gauge,
  "activity-heatmap": activityHeatmap,
};
