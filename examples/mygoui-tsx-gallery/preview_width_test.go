package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestGalleryPreviewWidthCaps(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("uiarc viewers fill preview width", func(t *testing.T) {
		ins, tt := openLabPageSized(t, uiPath, "json-viewer", 1440, 700)
		defer closeLabPage(t, ins, tt)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Cluster status JSON") && tt.HasText("edge-gateway")
		}, "json-viewer mount")
		group, ok := tt.AccessByRole(ui.RoleGroup, "Cluster status JSON")
		if !ok || group.Bounds.W <= 1000 {
			t.Fatalf("json viewer width = %+v ok=%v; want full preview width (old maxW 540 cap)", group.Bounds, ok)
		}
	})

	t.Run("uiarc code block fills preview width", func(t *testing.T) {
		ins, tt := openLabPageSized(t, uiPath, "code-block-and-snippet", 1440, 700)
		defer closeLabPage(t, ins, tt)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("go run ./cmd/gallery") && tt.HasExactText("main.go")
		}, "code-block mount")
		group, ok := tt.AccessByRole(ui.RoleGroup, "main.go source code")
		if !ok || group.Bounds.W <= 1000 {
			t.Fatalf("code block width = %+v ok=%v; want full preview width (old maxW 560 cap)", group.Bounds, ok)
		}
	})

	t.Run("headless data grid uses reference 540 width", func(t *testing.T) {
		ins, tt := openLabPageSized(t, uiPath, "data-grid", 1440, 700)
		defer closeLabPage(t, ins, tt)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("data-grid: sort=none selected=none") && tt.HasText("Ada")
		}, "data-grid mount")
		grid, ok := tt.AccessByRole(ui.RoleGrid, "Team grid")
		if !ok || grid.Bounds.W < 500 || grid.Bounds.W > 560 {
			t.Fatalf("data grid width = %+v ok=%v; want reference maxW 540", grid.Bounds, ok)
		}
	})
}
