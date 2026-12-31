package mygo

import (
	"fmt"

	"github.com/egoist/mygo/ui"
)

func (a *Adapter) applyCollectionProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "options":
		if err := parseStringSlice(value); err != nil {
			return true, fail(err.Error())
		}
		rec.options().Set(toStringSlice(value))
		return true, nil
	case "labels":
		if err := parseStringSlice(value); err != nil {
			return true, fail(err.Error())
		}
		rec.labels().Set(toStringSlice(value))
		return true, nil
	case "items":
		switch rec.Type {
		case "List":
			items, err := parseListItems(value)
			if err != nil {
				return true, fail(err.Error())
			}
			rec.listItems().Set(items)
			return true, nil
		case "Table":
			items, err := parseTableItems(value)
			if err != nil {
				return true, fail(err.Error())
			}
			rec.tableItems().Set(items)
			return true, nil
		case "Tree":
			items, err := parseTreeItems(value)
			if err != nil {
				return true, fail(err.Error())
			}
			rec.treeItems().Set(items)
			return true, nil
		case "Sidebar":
			secs, err := parseSidebar(value)
			if err != nil {
				return true, fail(err.Error())
			}
			rec.sidebarItems().Set(secs)
			return true, nil
		case "Menu":
			items, err := parseMenuItems(value)
			if err != nil {
				return true, fail(err.Error())
			}
			rec.menuItems().Set(items)
			return true, nil
		default:
			return true, fail("items prop is not supported on this component")
		}
	case "sections":
		if rec.Type != "Sidebar" {
			return true, fail("sections prop is only supported on Sidebar")
		}
		secs, err := parseSidebar(value)
		if err != nil {
			return true, fail(err.Error())
		}
		rec.sidebarItems().Set(secs)
		return true, nil
	case "expanded":
		if rec.Type != "Tree" {
			return true, fail("expanded prop is only supported on Tree")
		}
		arr := toStringSlice(value)
		rec.expandedSet().Replace(arr...)
		return true, nil
	case "columns":
		if rec.Type == "Grid" {
			tracks, err := parseTrackList(value)
			if err != nil {
				return true, fail(err.Error())
			}
			rec.gridCols().Set(tracks)
			return true, nil
		}
		if rec.Type == "Table" {
			cols, err := parseTableColumns(value)
			if err != nil {
				return true, fail(err.Error())
			}
			uiCols := make([]ui.TableColumn, 0, len(cols))
			for _, col := range cols {
				uiCols = append(uiCols, ui.TableColumn{
					Title:     col.Title,
					Width:     col.Width,
					MinWidth:  col.MinWidth,
					MaxWidth:  col.MaxWidth,
					Align:     styleAlign(col.Align),
					Sortable:  col.Sortable,
					Fixed:     col.Fixed,
					Frozen:    col.Frozen,
					RowHeader: col.RowHeader,
				})
			}
			rec.tableCols().Set(uiCols)
			return true, nil
		}
		return true, fail("columns prop is only supported on Grid/Table")
	case "rows":
		if rec.Type == "Input" {
			f, ok := propFloatAny(value)
			if !ok || f < 1 || f != float64(int(f)) {
				return true, fail(fmt.Sprintf("expected positive integer, got %v", value))
			}
			if _, _, _, err := parseTextAreaLines(rec.props); err != nil {
				return true, fail(err.Error())
			}
			a.propSignal(rec, key).Set(value)
			a.recomputeInputLines(rec)
			return true, nil
		}
		if rec.Type != "Grid" {
			return true, fail("rows prop is only supported on Grid/Input")
		}
		tracks, err := parseTrackList(value)
		if err != nil {
			return true, fail(err.Error())
		}
		rec.gridRows().Set(tracks)
		return true, nil
	case "maxRows":
		if rec.Type != "Input" {
			return true, fail("maxRows prop is only supported on Input")
		}
		f, ok := propFloatAny(value)
		if !ok || f < 1 || f != float64(int(f)) {
			return true, fail(fmt.Sprintf("expected positive integer, got %v", value))
		}
		if _, _, _, err := parseTextAreaLines(rec.props); err != nil {
			return true, fail(err.Error())
		}
		a.propSignal(rec, key).Set(value)
		a.recomputeInputLines(rec)
		return true, nil
	default:
		return false, nil
	}
}
