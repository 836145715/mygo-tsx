package main

import (
	"context"
	"fmt"
	"strconv"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/testcli"
)

// waitDataTableFrames bounds scroll-driven virtual window updates to a small
// frame budget: the native scroll event reaches JS asynchronously, but a
// correct windowed table settles within a handful of frames instead of
// rebuilding thousands of rows per scroll tick.
func waitDataTableFrames(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, cond func() bool, what string) {
	t.Helper()
	for frame := 1; frame <= 15; frame++ {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("waiting for %s: instance error: %v", what, err)
		}
		time.Sleep(2 * time.Millisecond)
	}
	t.Fatalf("waiting for %s: window did not settle within 15 frames; texts=%q", what, tt.Texts())
}

func dataTableRowName(id int) string {
	return "Record " + fmt.Sprintf("%05d", id)
}

func dataTableVisibleRows(tt *ui.Tester) map[int]ui.AccessInfo {
	visible := map[int]ui.AccessInfo{}
	for _, info := range tt.AccessAll() {
		if info.Role != ui.RoleRow || info.Bounds.H <= 0 || info.Bounds.W <= 0 {
			continue
		}
		if id, err := strconv.Atoi(info.Name); err == nil {
			visible[id] = info
		}
	}
	return visible
}

func assertDataTableVisibleWindow(t *testing.T, tt *ui.Tester, firstVisibleID, minRows int) {
	t.Helper()
	assertDataTableVisibleWindowStep(t, tt, firstVisibleID, 1, minRows)
}

func assertDataTableVisibleWindowStep(t *testing.T, tt *ui.Tester, firstVisibleID, step, minRows int) {
	t.Helper()
	table, ok := tt.AccessByRole(ui.RoleTable, "Records")
	if !ok || table.Bounds.W <= 0 || table.Bounds.H <= 0 {
		t.Fatalf("data table bounds missing: %+v ok=%v access=%v", table, ok, tt.AccessAll())
	}
	visible := dataTableVisibleRows(tt)
	if len(visible) < minRows {
		t.Fatalf("only %d visible rows near %s (want >= %d); visible=%v texts=%q", len(visible), dataTableRowName(firstVisibleID), minRows, visible, tt.Texts())
	}
	prevY := float32(-1e9)
	for i := 0; i < minRows; i++ {
		id := firstVisibleID + i*step
		info, ok := visible[id]
		if !ok {
			t.Fatalf("visible row %d missing (first=%d step=%d); visible=%v texts=%q", id, firstVisibleID, step, visible, tt.Texts())
		}
		if info.Bounds.Y < table.Bounds.Y || info.Bounds.Y+info.Bounds.H > table.Bounds.Y+table.Bounds.H+2 {
			t.Fatalf("row %d bounds %+v outside table %+v", id, info.Bounds, table.Bounds)
		}
		if i > 0 && info.Bounds.Y <= prevY {
			t.Fatalf("row %d bounds %+v not below previous row at y=%v", id, info.Bounds, prevY)
		}
		prevY = info.Bounds.Y
		name := dataTableRowName(id)
		if !tt.HasExactText(name) {
			t.Fatalf("row %d text %q not rendered; texts=%q", id, name, tt.Texts())
		}
		rect, ok := tt.Find(name)
		if !ok || rect.W <= 0 || rect.H <= 0 {
			t.Fatalf("row %d text bounds missing: %+v ok=%v", id, rect, ok)
		}
	}
	for id, info := range visible {
		if id <= 0 || id > 10000 {
			t.Fatalf("invalid visible row id %d: %+v", id, info)
		}
	}
}

// waitDataTableOffset waits for the virtual window at a row-aligned offset to
// settle: the first visible row is rendered/visible and the mounted window
// includes the bottom overscan row for that offset (viewportHeight=340,
// rowHeight=48, overscan=2 on the gallery lab page).
func waitDataTableOffset(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, offset, firstVisible int) {
	t.Helper()
	lastMounted := min(10000, (offset+340-1)/48+1+2)
	waitDataTableFrames(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleRow, strconv.Itoa(firstVisible))
		if !ok || info.Bounds.H <= 0 {
			return false
		}
		return tt.HasExactText(dataTableRowName(firstVisible)) && tt.HasExactText(dataTableRowName(lastMounted))
	}, fmt.Sprintf("offset %d visible %d mounted-last %d", offset, firstVisible, lastMounted))
}

func TestGalleryDataTableScrollRendersRows(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("wheel and selection", func(t *testing.T) {
		ins, tt := openLabPageSized(t, uiPath, "uiarc:data-table", 900, 700)
		defer closeLabPage(t, ins, tt)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Record 00001") && tt.HasExactText("Record 00002")
		}, "data table mount")
		table, ok := tt.AccessByRole(ui.RoleTable, "Records")
		if !ok {
			t.Fatalf("data table role missing: %v", tt.AccessAll())
		}
		point := ui.Point{X: table.Bounds.Center().X, Y: table.Bounds.Y + table.Bounds.H - 30}
		offset := 0
		for _, delta := range []float32{96, 240, 480, 1200, 4800} {
			offset += int(float32(int(delta/48)) * 48)
			tt.Scroll(point, 0, delta)
			firstVisible := offset/48 + 1
			waitDataTableOffset(t, tt, ins, offset, firstVisible)
			assertDataTableVisibleWindow(t, tt, firstVisible, 5)
			mountedFirst := max(1, firstVisible-2)
			if !tt.HasExactText(dataTableRowName(mountedFirst)) {
				t.Fatalf("offset %d missing mounted overscan row %s; texts=%q", offset, dataTableRowName(mountedFirst), tt.Texts())
			}
			if firstVisible > 10 && tt.HasExactText("Record 00001") {
				t.Fatalf("offset %d still keeps stale top row mounted; texts=%q", offset, tt.Texts())
			}
		}
		// Offset is 6816 here (first visible Record 00143); scroll back to 816.
		tt.Scroll(point, 0, 816-6816)
		waitDataTableOffset(t, tt, ins, 816, 18)
		row18, ok := tt.AccessByRole(ui.RoleRow, "18")
		if !ok || row18.Bounds.H <= 0 {
			t.Fatalf("row 18 missing before selection: %+v ok=%v", row18, ok)
		}
		// Click the Team cell (not the inline Edit button in the Name cell).
		tt.ClickAt(ui.Point{
			X: table.Bounds.X + table.Bounds.W - 12 - 90 - 65,
			Y: row18.Bounds.Center().Y,
		})
		tt.Frame()
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "18")
			return ok && info.Selected
		}, "row selection after scroll")
		assertDataTableVisibleWindow(t, tt, 18, 5)
		tt.Scroll(point, 0, 1200)
		waitDataTableOffset(t, tt, ins, 2016, 43)
		tt.Scroll(point, 0, -1200)
		waitDataTableOffset(t, tt, ins, 816, 18)
		if info, ok := tt.AccessByRole(ui.RoleRow, "18"); !ok || !info.Selected {
			t.Fatalf("selection lost after scrolling: %+v ok=%v", info, ok)
		}
		assertDataTableVisibleWindow(t, tt, 18, 5)
		// Native wheel notch (non-precise) glides; rows settle on the final offset.
		tt.Wheel(point, 0, 240, false, 0)
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "23")
			return ok && info.Bounds.H > 0 && tt.HasExactText(dataTableRowName(23))
		}, "wheel notch glide rows")
		assertDataTableVisibleWindow(t, tt, 23, 5)
	})

	t.Run("scrollbar drag keyboard and resize", func(t *testing.T) {
		ins, tt := openLabPageSized(t, uiPath, "uiarc:data-table", 900, 700)
		defer closeLabPage(t, ins, tt)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Record 00001") && tt.HasExactText("Record 00002")
		}, "data table mount")
		table, ok := tt.AccessByRole(ui.RoleTable, "Records")
		if !ok {
			t.Fatalf("data table role missing: %v", tt.AccessAll())
		}
		right := table.Bounds.X + table.Bounds.W - 5
		top := table.Bounds.Y + 45
		tt.Drag(ui.Point{X: right, Y: top + 5}, ui.Point{X: right, Y: top + table.Bounds.H/2})
		waitDataTableFrames(t, tt, ins, func() bool {
			for id := range dataTableVisibleRows(tt) {
				if id > 1000 {
					return tt.HasExactText(dataTableRowName(id))
				}
			}
			return false
		}, "scrollbar drag")
		if _, stale := tt.Find(dataTableRowName(1)); stale {
			t.Fatalf("scrollbar drag did not advance past the top rows; texts=%q", tt.Texts())
		}
		if len(dataTableVisibleRows(tt)) < 4 {
			t.Fatalf("scrollbar drag left viewport blank: %v", dataTableVisibleRows(tt))
		}
		// Keyboard navigation from the root: End reaches the final rows with
		// text and visible bounds, Home returns to the top.
		if err := tt.Focus("Records"); err != nil {
			t.Fatalf("focus data table: %v", err)
		}
		tt.Key(0, ui.KeyEnd)
		waitDataTableFrames(t, tt, ins, func() bool {
			return tt.HasExactText(dataTableRowName(10000))
		}, "keyboard End")
		assertDataTableVisibleWindow(t, tt, 9997, 4)
		tt.Key(0, ui.KeyHome)
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "1")
			return ok && info.Bounds.H > 0 && tt.HasExactText(dataTableRowName(1))
		}, "keyboard Home")
		assertDataTableVisibleWindow(t, tt, 1, 5)
		tt.Key(0, ui.KeyPageDown)
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "8")
			return ok && info.Selected && info.Bounds.H > 0
		}, "keyboard PageDown")
		assertDataTableVisibleWindow(t, tt, 2, 5)
		tt.Key(0, ui.KeyHome)
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "1")
			return ok && info.Bounds.H > 0
		}, "keyboard Home before resize")
		tt.Scroll(ui.Point{X: table.Bounds.Center().X, Y: table.Bounds.Y + table.Bounds.H - 30}, 0, 1200)
		waitDataTableOffset(t, tt, ins, 1200, 26)
		tt.Resize(520, 420)
		waitDataTableFrames(t, tt, ins, func() bool {
			table2, ok := tt.AccessByRole(ui.RoleTable, "Records")
			if !ok || table2.Bounds.W > 500 {
				return false
			}
			info, rowOK := tt.AccessByRole(ui.RoleRow, "26")
			return rowOK && info.Bounds.H > 0 && tt.HasExactText(dataTableRowName(26))
		}, "resize while scrolled")
		assertDataTableVisibleWindow(t, tt, 26, 4)
	})

	t.Run("sort and filter", func(t *testing.T) {
		ins, tt := openLabPageSized(t, uiPath, "uiarc:data-table", 900, 700)
		defer closeLabPage(t, ins, tt)
		tt.SetReduceMotion(true)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Record 00001") && tt.HasExactText("Record 00002")
		}, "data table mount")
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "ID")
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "ID")
		waitGallery(t, tt, ins, func() bool {
			a, okA := tt.Find("Record 10000")
			b, okB := tt.Find("Record 09999")
			return okA && okB && a.Y < b.Y
		}, "data table sort descending")
		table, ok := tt.AccessByRole(ui.RoleTable, "Records")
		if !ok {
			t.Fatalf("data table role missing after sort: %v", tt.AccessAll())
		}
		point := ui.Point{X: table.Bounds.Center().X, Y: table.Bounds.Y + table.Bounds.H - 30}
		// Scroll to the top of the descending list, then down 336px (7 rows).
		tt.Scroll(point, 0, -100000)
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "10000")
			return ok && info.Bounds.H > 0 && tt.HasExactText("Record 10000")
		}, "scroll sorted list to top")
		tt.Scroll(point, 0, 336)
		// Descending order: visible index 7 is record 10000 - 7 = 9993, and
		// mounted overscan ends at sorted index 16 (record 9984); the old top
		// window (10000..9991) must be replaced.
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "9993")
			return ok && info.Bounds.H > 0 &&
				tt.HasExactText("Record 09993") &&
				tt.HasExactText("Record 09984") &&
				!tt.HasExactText("Record 10000")
		}, "scroll sorted descending")
		assertDataTableVisibleWindowStep(t, tt, 9993, -1, 5)
		// Clear sort, scroll back to the top, then filter to the first nine
		// records and scroll within the filtered set.
		clickAccess(t, tt, ins, ui.RoleColumnHeader, "ID")
		tt.Scroll(point, 0, -100000)
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "1")
			return ok && info.Bounds.H > 0 && tt.HasExactText("Record 00001")
		}, "scroll cleared list to top")
		if err := tt.Focus("Filter records"); err != nil {
			t.Fatalf("focus filter input: %v", err)
		}
		tt.Type("Record 0000")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Record 00009") && !tt.HasExactText("Record 00010")
		}, "filter records")
		tt.Scroll(point, 0, 48)
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "2")
			return ok && info.Bounds.H > 0 && tt.HasExactText("Record 00002")
		}, "scroll filtered rows")
		assertDataTableVisibleWindow(t, tt, 2, 5)
	})

	t.Run("standalone component scroll and resize", func(t *testing.T) {
		entry := "examples/mygoui-tsx-gallery/testdata/datatable_scroll.tsx"
		uiPath := testcli.BuildCached(t, repoRoot(t), entry, "datatable-scroll.js", nil)
		src, err := mygotsx.FromFile(uiPath)
		if err != nil {
			t.Fatal(err)
		}
		eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 5 * time.Second, DevMode: true})
		ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "dt-standalone"})
		if err != nil {
			t.Fatalf("Load standalone data table: %v", err)
		}
		tt := ui.NewTester(func() { ins.Render() }, 700, 520)
		t.Cleanup(func() { tt.Close() })
		defer closeLabPage(t, ins, tt)
		label := func(id int) string { return "Standalone " + fmt.Sprintf("%04d", id) }
		visibleRows := func() map[int]ui.AccessInfo {
			out := map[int]ui.AccessInfo{}
			for _, info := range tt.AccessAll() {
				if info.Role != ui.RoleRow || info.Bounds.H <= 0 || info.Bounds.W <= 0 {
					continue
				}
				if id, err := strconv.Atoi(info.Name); err == nil {
					out[id] = info
				}
			}
			return out
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText(label(1)) && tt.HasExactText(label(2))
		}, "standalone data table mount")
		table, ok := tt.AccessByRole(ui.RoleTable, "Standalone records")
		if !ok {
			t.Fatalf("standalone data table role missing: %v", tt.AccessAll())
		}
		point := ui.Point{X: table.Bounds.Center().X, Y: table.Bounds.Y + table.Bounds.H - 20}
		offset := 0
		for _, delta := range []float32{400, 800, 1200} {
			offset += int(float32(int(delta/40)) * 40)
			tt.Scroll(point, 0, delta)
			firstVisible := offset/40 + 1
			waitDataTableFrames(t, tt, ins, func() bool {
				info, ok := tt.AccessByRole(ui.RoleRow, strconv.Itoa(firstVisible))
				return ok && info.Bounds.H > 0 &&
					tt.HasExactText(label(firstVisible)) &&
					!tt.HasExactText(label(1)) &&
					len(visibleRows()) >= 4
			}, fmt.Sprintf("standalone scroll %d", offset))
			visible := visibleRows()
			for id := firstVisible; id < firstVisible+4; id++ {
				info, ok := visible[id]
				if !ok {
					t.Fatalf("standalone offset %d missing visible row %d; visible=%v", offset, id, visible)
				}
				if !tt.HasExactText(label(id)) {
					t.Fatalf("standalone offset %d missing row text %q; texts=%q", offset, label(id), tt.Texts())
				}
				rect, ok := tt.Find(label(id))
				if !ok || rect.W <= 0 || rect.H <= 0 {
					t.Fatalf("standalone offset %d row %d text bounds=%+v ok=%v", offset, id, rect, ok)
				}
				if info.Bounds.Y < table.Bounds.Y || info.Bounds.Y+info.Bounds.H > table.Bounds.Y+table.Bounds.H+2 {
					t.Fatalf("standalone offset %d row %d bounds %+v outside table %+v", offset, id, info.Bounds, table.Bounds)
				}
			}
			mountedFirst := max(1, firstVisible-2)
			waitDataTableFrames(t, tt, ins, func() bool {
				return tt.HasExactText(label(mountedFirst))
			}, fmt.Sprintf("standalone mounted overscan %d", mountedFirst))
		}
		rowID := offset/40 + 1
		rowIDText := strconv.Itoa(rowID)
		// Select a visible row in the Team cell, scroll away and back.
		row, ok := tt.AccessByRole(ui.RoleRow, rowIDText)
		if !ok || row.Bounds.H <= 0 {
			t.Fatalf("standalone row %d missing: %+v ok=%v", rowID, row, ok)
		}
		tt.ClickAt(ui.Point{X: table.Bounds.X + table.Bounds.W - 12 - 90 - 65, Y: row.Bounds.Center().Y})
		tt.Frame()
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, rowIDText)
			return ok && info.Selected
		}, "standalone row selection")
		// Resize the window: the fluid panel height changes the native
		// ScrollView viewport, re-windowing while preserving scroll offset.
		tt.Resize(560, 420)
		waitDataTableFrames(t, tt, ins, func() bool {
			table2, ok := tt.AccessByRole(ui.RoleTable, "Standalone records")
			if !ok || table2.Bounds.W > 540 || table2.Bounds.H > 320 {
				return false
			}
			info, rowOK := tt.AccessByRole(ui.RoleRow, rowIDText)
			return rowOK && info.Bounds.H > 0 && tt.HasExactText(label(rowID)) && len(visibleRows()) >= 4
		}, "standalone resize while scrolled")
		if info, ok := tt.AccessByRole(ui.RoleRow, rowIDText); !ok || !info.Selected {
			t.Fatalf("standalone selection lost after resize: %+v ok=%v", info, ok)
		}
		tt.Scroll(point, 0, -float32(offset))
		waitDataTableFrames(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleRow, "1")
			return ok && info.Bounds.H > 0 && tt.HasExactText(label(1))
		}, "standalone scroll back to top")
	})
}
