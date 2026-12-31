package main

import (
	"os"
	"testing"
)

// TestParityEvidence captures headless PNG evidence for the Charts,
// Collections and Navigation/Workspace/Chrome lab pages. It is skipped unless
// MYGO_TSX_GALLERY_EVIDENCE_DIR is set (evidence stays out of the repository).
func TestParityEvidence(t *testing.T) {
	if os.Getenv("MYGO_TSX_GALLERY_EVIDENCE_DIR") == "" {
		t.Skip("set MYGO_TSX_GALLERY_EVIDENCE_DIR to capture parity evidence PNGs")
	}
	uiPath := buildLabUI(t)
	pages := []struct{ name, id string }{
		{"chart-line", "uiarc:line-chart"},
		{"chart-bar", "uiarc:bar-chart"},
		{"chart-donut", "uiarc:donut-chart"},
		{"chart-sparkline", "uiarc:sparkline"},
		{"chart-gauge", "uiarc:gauge"},
		{"chart-heatmap", "uiarc:activity-heatmap"},
		{"col-data-table", "uiarc:data-table"},
		{"col-tree-table", "uiarc:tree-table"},
		{"col-tree-view", "uiarc:tree-view"},
		{"col-virtual-list", "uiarc:virtual-list"},
		{"col-virtual-grid", "virtual-grid"},
		{"col-filterable", "uiarc:filterable-collection"},
		{"col-reorderable", "uiarc:reorderable-list"},
		{"col-box-select", "box-select"},
		{"col-scroll-area", "uiarc:scroll-area"},
		{"nav-breadcrumb", "uiarc:breadcrumb"},
		{"nav-pagination", "uiarc:pagination"},
		{"nav-steps", "uiarc:steps"},
		{"nav-document-tabs", "uiarc:document-tabs"},
		{"nav-title-bar", "uiarc:title-bar"},
		{"nav-scaffold", "uiarc:scaffold"},
		{"nav-sidebar", "uiarc:sidebar"},
		{"nav-split-pane", "uiarc:split-pane"},
		{"nav-toolbar-status", "uiarc:toolbar-and-status-bar"},
		{"nav-theme", "uiarc:theme-and-utilities"},
		{"nav-blocks-chrome", "uiarc:blocks-and-chrome"},
	}
	for _, p := range pages {
		ins, tt := openLabPage(t, uiPath, p.id)
		tt.Frame()
		tt.Frame()
		saveGalleryPng(t, tt, "lab-"+p.name+".png")
		closeLabPage(t, ins, tt)
	}
}
