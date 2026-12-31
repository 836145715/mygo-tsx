package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestGalleryNewComponentPages(t *testing.T) {
	ins, tt := loadGallery(t, 920, 700)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "new pages gallery mount")

	// Headless Inputs & Forms page replaced its placeholder with the real preview.
	if err := tt.Click("nav-input"); err != nil {
		t.Fatalf("click nav-input: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Single-line text editor with BorderStrong rest outline, Foreground focus border, and zero purple ring.") &&
			tt.HasExactText("input: Coastal trails")
	}, "gallery Input page")
	if tt.HasText("This page is a TODO placeholder") {
		t.Fatalf("Input page should not show placeholder copy")
	}

	// Overlays page through the sidebar filter: real Dialog opens from Gallery.
	if err := tt.Focus("Filter Headless"); err != nil {
		t.Fatalf("Focus filter: %v", err)
	}
	tt.Type("Dialog")
	waitGallery(t, tt, ins, func() bool {
		_, dialog := tt.Find("nav-dialog")
		_, button := tt.Find("nav-button")
		return dialog && !button
	}, "filtered Dialog page")
	if err := tt.Click("nav-dialog"); err != nil {
		t.Fatalf("click nav-dialog: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Open a modal surface with a backdrop and focus management.")
	}, "gallery Dialog page")
	if err := tt.Click("Open dialog"); err != nil {
		t.Fatalf("Open dialog from gallery: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Rename workspace")
		return ok
	}, "gallery Dialog modal open")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Rename workspace")
		return !ok
	}, "gallery Dialog Escape close")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("clear filter: %v", err)
	}

	// UIArc tab: mapped pages render with UIArc breadcrumb and shared previews.
	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset")
	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("Focus UIArc filter: %v", err)
	}
	tt.Type("text input")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-text-input")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered UIArc text input")
	if err := tt.Click("nav-text-input"); err != nil {
		t.Fatalf("click nav-text-input: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Text input") &&
			tt.HasExactText("Workspace slug") &&
			tt.HasExactText("Single-line text editor with BorderStrong rest outline, Foreground focus border, and zero purple ring.")
	}, "UIArc mapped Text input page")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("clear UIArc filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, button := tt.Find("nav-button")
		_, item := tt.Find("nav-text-input")
		return button && item
	}, "UIArc filter cleared")

	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("Focus UIArc filter again: %v", err)
	}
	tt.Type("hover card")
	waitGallery(t, tt, ins, func() bool {
		_, item := tt.Find("nav-hover-card")
		_, button := tt.Find("nav-button")
		return item && !button
	}, "filtered UIArc hover card")
	if err := tt.Click("nav-hover-card"); err != nil {
		t.Fatalf("click nav-hover-card: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Hover card") &&
			tt.HasExactText("Show a short preview beside an existing element.") &&
			tt.HasExactText("preview: closed")
	}, "UIArc mapped Hover card page")
	if err := tt.Click("Preview plan"); err != nil {
		t.Fatalf("open preview card in gallery: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("preview: open") && tt.HasExactText("Pro plan")
	}, "gallery Preview card open")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("clear UIArc filter after hover card: %v", err)
	}
}
