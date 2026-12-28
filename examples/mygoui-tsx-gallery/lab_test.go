package main

import (
	"context"
	"errors"
	"os/exec"
	"path/filepath"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func buildLabUI(t *testing.T) string {
	t.Helper()
	root := repoRoot(t)
	cli := filepath.Join(root, "packages", "cli", "bin", "mygo-tsx.mjs")
	entry := filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "lab.tsx")
	out := filepath.Join(t.TempDir(), "lab.js")
	cmd := exec.Command("node", cli, "build", entry, "--outfile", out)
	cmd.Dir = root
	output, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("CLI build lab failed: %v\n%s", err, output)
	}
	return out
}

func openLabPage(t *testing.T, uiPath, page string) (*mygotsx.Instance, *ui.Tester) {
	t.Helper()
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{
		ID:    "lab-" + page,
		Props: map[string]any{"page": page},
	})
	if err != nil {
		t.Fatalf("Load lab page %s: %v", page, err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 600, 420)
	t.Cleanup(func() { tt.Close() })
	return ins, tt
}

func closeLabPage(t *testing.T, ins *mygotsx.Instance, tt *ui.Tester) {
	t.Helper()
	if err := ins.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}
	tt.Frame()
	select {
	case <-ins.Done():
	case <-time.After(2 * time.Second):
		t.Fatal("Done timeout")
	}
	if err := ins.Err(); err != nil && !errors.Is(err, context.Canceled) {
		t.Fatalf("unexpected instance error: %v", err)
	}
	st := ins.Stats()
	if st.Nodes != 0 || st.Styles != 0 || st.Callbacks != 0 || st.PendingOps != 0 {
		t.Fatalf("stats after close not zero: %+v", st)
	}
}

func clickBox(t *testing.T, tt *ui.Tester, x, y, w, h float32) {
	t.Helper()
	tt.ClickAt(ui.Point{X: x + w/2, Y: y + h/2})
	tt.Frame()
}

func clickRole(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, role ui.AccessRole, name string) {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("access %v %q missing; all=%v texts=%q", role, name, tt.AccessAll(), tt.Texts())
	}
	tt.ClickAt(info.Bounds.Center())
	waitGallery(t, tt, ins, func() bool { return true }, "click role "+name)
}

func focusRole(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, role ui.AccessRole, name string) {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("access %v %q missing; all=%v", role, name, tt.AccessAll())
	}
	tt.ClickAt(info.Bounds.Center())
	waitGallery(t, tt, ins, func() bool { return true }, "focus role "+name)
}

func assertText(t *testing.T, tt *ui.Tester, text string) {
	t.Helper()
	if !tt.HasExactText(text) {
		t.Fatalf("missing exact text %q; texts=%q", text, tt.Texts())
	}
}

func assertNoText(t *testing.T, tt *ui.Tester, text string) {
	t.Helper()
	if tt.HasExactText(text) {
		t.Fatalf("unexpected exact text %q; texts=%q", text, tt.Texts())
	}
}

func TestComponentLabPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("input", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "input")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("input: Coastal trails") }, "input mount")
		if _, ok := tt.AccessByRole(ui.RoleTextField, "Playlist name"); !ok {
			t.Fatalf("input textbox missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Clear name"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("input: ") }, "input cleared")
		if err := tt.Focus("Playlist name"); err != nil {
			t.Fatal(err)
		}
		tt.Type("Lofi")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("input: Lofi") }, "input typed")
		closeLabPage(t, ins, tt)
	})

	t.Run("field", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "field")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("field: ri") && tt.HasExactText("Use at least 4 characters.")
		}, "field mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Username"); !ok {
			t.Fatalf("field group missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Clear username"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("field: ") && tt.HasExactText("Enter a username.")
		}, "field cleared")
		focusRole(t, tt, ins, ui.RoleTextField, "Username")
		tt.Type("river")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("field: river") &&
				!tt.HasExactText("Use at least 4 characters.") &&
				!tt.HasExactText("Enter a username.")
		}, "field valid")
		closeLabPage(t, ins, tt)
	})

	t.Run("fieldset", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "fieldset")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("fieldset: Lisbon / 1100") }, "fieldset mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Billing address"); !ok {
			t.Fatalf("fieldset group missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Clear city"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("fieldset: (empty) / 1100") }, "fieldset cleared")
		focusRole(t, tt, ins, ui.RoleTextField, "City")
		tt.Type("Porto")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("fieldset: Porto / 1100") }, "fieldset edited")
		closeLabPage(t, ins, tt)
	})

	t.Run("form", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "form")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("form:  / idle") }, "form mount")
		if _, ok := tt.AccessByRole(ui.RoleForm, "Email check"); !ok {
			t.Fatalf("form role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Check email"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("form:  / enter a valid email address")
		}, "form invalid")
		focusRole(t, tt, ins, ui.RoleTextField, "Contact email")
		tt.Type("alex@example.com")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("form: alex@example.com / enter a valid email address")
		}, "form email typed")
		if err := tt.Click("Check email"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("form: alex@example.com / valid email format")
		}, "form valid")
		closeLabPage(t, ins, tt)
	})

	t.Run("number-field", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "number-field")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("quantity: 2") }, "number mount")
		if _, ok := tt.AccessByRole(ui.RoleTextField, "Quantity"); !ok {
			t.Fatalf("number textbox missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Increase"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("quantity: 3") }, "number increase")
		if err := tt.Focus("Increase"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("quantity: 4") }, "number Enter")
		for i := 0; i < 3; i++ {
			if err := tt.Click("Increase"); err != nil {
				t.Fatal(err)
			}
			tt.Frame()
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("quantity: 5") }, "number clamp max")
		if err := tt.Click("Decrease"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("quantity: 4") }, "number decrease")
		if err := tt.Click("Reset quantity"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("quantity: 2") }, "number reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("otp-field", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "otp-field")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("code: (empty)") }, "otp mount")
		focusRole(t, tt, ins, ui.RoleTextField, "Digit 1")
		tt.Type("4")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("code: 4") }, "otp digit 1")
		focusRole(t, tt, ins, ui.RoleTextField, "Digit 2")
		tt.Type("2")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("code: 42") }, "otp digit 2")
		if err := tt.Click("Clear code"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("code: (empty)") }, "otp cleared")
		closeLabPage(t, ins, tt)
	})

	t.Run("password-field", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "password-field")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("password: hunter2 / hidden") }, "password mount")
		if err := tt.Click("Show password"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("password: hunter2 / shown") && tt.HasExactText("Hide password")
		}, "password revealed")
		info, ok := tt.AccessByRole(ui.RoleButton, "Hide password")
		if !ok || !info.Expanded {
			t.Fatalf("reveal toggle should expose expanded: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Hide password"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("password: hunter2 / hidden") }, "password hidden")
		if err := tt.Click("Clear password"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("password: (empty) / hidden") }, "password cleared")
		focusRole(t, tt, ins, ui.RoleTextField, "Password")
		tt.Type("s3cret")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("password: s3cret / hidden") }, "password typed")
		closeLabPage(t, ins, tt)
	})

	t.Run("select", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "select")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("select: Violet") }, "select mount")
		if _, ok := tt.AccessByRole(ui.RoleComboBox, "Accent"); !ok {
			t.Fatalf("select combobox missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Accent"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Accent")
			return ok
		}, "select opened")
		if err := tt.Click("Blue"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("select: Blue") }, "select chosen")
		if _, ok := tt.AccessByRole(ui.RoleList, "Accent"); ok {
			t.Fatalf("select listbox should close after choice")
		}
		if err := tt.Click("Reset select"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("select: Violet") }, "select reset")
		if err := tt.Focus("Accent"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleList, "Accent")
			return ok
		}, "select keyboard opened")
		if err := tt.Click("Green"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("select: Green") }, "select keyboard chosen")
		closeLabPage(t, ins, tt)
	})

	t.Run("listbox", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "listbox")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Medium") }, "listbox mount")
		if _, ok := tt.AccessByRole(ui.RoleList, "Size"); !ok {
			t.Fatalf("listbox role missing; access=%v", tt.AccessAll())
		}
		if info, ok := tt.AccessByRole(ui.RoleListItem, "Medium"); !ok || !info.Selected {
			t.Fatalf("Medium option should be selected: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Large"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Large") }, "listbox click")
		if err := tt.Focus("Small"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Small") }, "listbox Space")
		tt.Key(0, ui.KeyDown)
		if !tt.Focused("Medium") {
			t.Fatalf("listbox Down did not move focus to Medium; texts=%q", tt.Texts())
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("listbox: Medium") }, "listbox Enter")
		closeLabPage(t, ins, tt)
	})

	t.Run("combobox", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "combobox")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: (empty)")
		}, "combobox mount")
		if _, ok := tt.AccessByRole(ui.RoleComboBox, "Framework"); !ok {
			t.Fatalf("combobox role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Focus("Framework"); err != nil {
			t.Fatal(err)
		}
		tt.Type("sv")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: sv") && tt.HasExactText("Svelte")
		}, "combobox filtered")
		if err := tt.Click("Svelte"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: Svelte / query: Svelte")
		}, "combobox chosen")
		if err := tt.Click("Reset combobox"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: (empty)")
		}, "combobox reset")
		if err := tt.Focus("Framework"); err != nil {
			t.Fatal(err)
		}
		tt.Type("zz")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("combobox: (none) / query: zz") && tt.HasExactText("No options")
		}, "combobox empty")
		closeLabPage(t, ins, tt)
	})

	t.Run("autocomplete", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "autocomplete")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("autocomplete: Ar") }, "autocomplete mount")
		if _, ok := tt.AccessByRole(ui.RoleComboBox, "Country"); !ok {
			t.Fatalf("autocomplete role missing; access=%v", tt.AccessAll())
		}
		focusRole(t, tt, ins, ui.RoleComboBox, "Country")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Argentina") }, "autocomplete opened")
		if err := tt.Click("Argentina"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("autocomplete: Argentina") }, "autocomplete chosen")
		if err := tt.Click("Clear country"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("autocomplete: (empty)") }, "autocomplete cleared")
		focusRole(t, tt, ins, ui.RoleComboBox, "Country")
		tt.Type("Atl")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("autocomplete: Atl") }, "autocomplete free text")
		closeLabPage(t, ins, tt)
	})

	t.Run("accordion", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "accordion")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("open: shipping") && tt.HasExactText("Orders leave the warehouse in 2-3 business days.")
		}, "accordion mount")
		if info, ok := tt.AccessByRole(ui.RoleButton, "Shipping"); !ok || !info.Expanded {
			t.Fatalf("Shipping should be expanded initially: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Returns"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("open: returns") &&
				tt.HasExactText("Send unused items back within 30 days for a full refund.") &&
				!tt.HasExactText("Orders leave the warehouse in 2-3 business days.")
		}, "accordion switch panel")
		if err := tt.Focus("Warranty"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("open: warranty") && tt.HasExactText("Every device includes a two-year limited warranty.")
		}, "accordion Space")
		if err := tt.Click("Reset accordion"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("open: shipping") }, "accordion reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("collapsible", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "collapsible")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("collapsible: closed") }, "collapsible mount")
		if tt.HasExactText("Model: UIArc default") {
			t.Fatalf("collapsible panel should start hidden")
		}
		if info, ok := tt.AccessByRole(ui.RoleButton, "Advanced settings"); !ok || info.Expanded {
			t.Fatalf("collapsible trigger initial state: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Advanced settings"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("collapsible: open") && tt.HasExactText("Model: UIArc default")
		}, "collapsible open")
		if err := tt.Focus("Advanced settings"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("collapsible: closed") }, "collapsible Space close")
		closeLabPage(t, ins, tt)
	})

	t.Run("tabs", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "tabs")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tab: account") && tt.HasExactText("Manage profile and email.")
		}, "tabs mount")
		if _, ok := tt.AccessByRole(ui.RoleTabList, "Settings sections"); !ok {
			t.Fatalf("tablist missing; access=%v", tt.AccessAll())
		}
		if info, ok := tt.AccessByRole(ui.RoleTab, "Account"); !ok || !info.Selected {
			t.Fatalf("Account tab should be selected: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Billing"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tab: billing") &&
				tt.HasExactText("Invoices and payment methods.") &&
				!tt.HasExactText("Manage profile and email.")
		}, "tabs click")
		if err := tt.Focus("Billing"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		if !tt.Focused("Security") {
			t.Fatalf("tabs Right did not focus Security")
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tab: security") && tt.HasExactText("Passwords and active sessions.")
		}, "tabs keyboard")
		if err := tt.Click("Reset tabs"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tab: account") }, "tabs reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("navigation-menu", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "navigation-menu")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("nav: home") && tt.HasExactText("Welcome home.")
		}, "nav menu mount")
		if _, ok := tt.AccessByRole(ui.RoleNavigation, "Main"); !ok {
			t.Fatalf("navigation role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Products"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Backend") }, "nav panel opened")
		if info, ok := tt.AccessByRole(ui.RoleMenuButton, "Products"); !ok || !info.Expanded {
			t.Fatalf("Products menubutton should be expanded: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Frontend"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("nav: frontend") && !tt.HasExactText("Backend")
		}, "nav link chosen")
		if err := tt.Click("Reset navigation"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("nav: home") && tt.HasExactText("Welcome home.")
		}, "nav menu reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("dialog", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "dialog")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("dialog: closed") }, "dialog mount")
		if err := tt.Click("Open dialog"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Rename workspace")
			return ok && tt.HasExactText("Choose a short name for this workspace.")
		}, "dialog open")
		if _, ok := tt.AccessByRole(ui.RoleTextField, "Workspace name"); !ok {
			t.Fatalf("dialog field missing; access=%v", tt.AccessAll())
		}
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Rename workspace")
			return !ok && tt.HasExactText("dialog: closed")
		}, "dialog Escape")
		if err := tt.Click("Open dialog"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Rename workspace")
			return ok
		}, "dialog reopen")
		if err := tt.Click("Close"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Rename workspace")
			return !ok && tt.HasExactText("dialog: closed")
		}, "dialog close button")
		closeLabPage(t, ins, tt)
	})

	t.Run("alert-dialog", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "alert-dialog")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("alert: none") }, "alert mount")
		if err := tt.Click("Delete project"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleAlertDialog, "Delete project?")
			return ok
		}, "alert open")
		if err := tt.Click("Cancel"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleAlertDialog, "Delete project?")
			return !ok && tt.HasExactText("alert: cancelled")
		}, "alert cancel")
		if err := tt.Click("Delete project"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleAlertDialog, "Delete project?")
			return ok
		}, "alert reopen")
		if err := tt.Click("Delete"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleAlertDialog, "Delete project?")
			return !ok && tt.HasExactText("alert: confirmed")
		}, "alert confirm")
		closeLabPage(t, ins, tt)
	})

	t.Run("drawer", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "drawer")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("drawer: closed") }, "drawer mount")
		if err := tt.Click("Open drawer"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Filters")
			return ok && tt.HasExactText("Status: All")
		}, "drawer open")
		info, _ := tt.AccessByRole(ui.RoleDialog, "Filters")
		if info.Bounds.X < 150 {
			t.Fatalf("right drawer should sit on the right edge, bounds=%+v", info.Bounds)
		}
		if err := tt.Click("Close drawer"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Filters")
			return !ok && tt.HasExactText("drawer: closed")
		}, "drawer close")
		if err := tt.Click("Open drawer"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Filters")
			return ok
		}, "drawer reopen")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleDialog, "Filters")
			return !ok && tt.HasExactText("drawer: closed")
		}, "drawer escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("popover", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "popover")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("popover: closed") }, "popover mount")
		if err := tt.Click("Open popover"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("popover: open") &&
				tt.HasExactText("Popovers anchor to their trigger and dismiss on outside press.")
		}, "popover open")
		if err := tt.Click("Open popover"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("popover: closed") &&
				!tt.HasExactText("Popovers anchor to their trigger and dismiss on outside press.")
		}, "popover toggle closed")
		if err := tt.Click("Open popover"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("popover: open") }, "popover reopen")
		tt.Key(0, ui.KeyEscape)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("popover: closed") }, "popover Escape")
		closeLabPage(t, ins, tt)
	})

	t.Run("preview-card", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "preview-card")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("preview: closed") }, "preview-card mount")
		if tt.HasExactText("Pro plan") {
			t.Fatalf("preview card content should start hidden")
		}
		if err := tt.Click("Preview plan"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("preview: open") &&
				tt.HasExactText("Pro plan") &&
				tt.HasExactText("Includes unlimited projects and priority support.")
		}, "preview-card open")
		if err := tt.Click("Preview plan"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("preview: closed") && !tt.HasExactText("Pro plan")
		}, "preview-card closed")
		if err := tt.Focus("Preview plan"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnter)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("preview: open") }, "preview-card Enter")
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("preview: closed") }, "preview-card Space")
		closeLabPage(t, ins, tt)
	})

	t.Run("tooltip", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "tooltip")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tooltip: closed") }, "tooltip mount")
		if _, ok := tt.AccessByRole(ui.RoleTooltip, "A short hint attached to the trigger."); ok {
			t.Fatalf("tooltip should start hidden")
		}
		if err := tt.Focus("What is this?"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tooltip: open") &&
				tt.HasExactText("A short hint attached to the trigger.")
		}, "tooltip focus open")
		if _, ok := tt.AccessByRole(ui.RoleTooltip, "A short hint attached to the trigger."); !ok {
			t.Fatalf("tooltip role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Focus("Dismiss hint"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tooltip: closed") &&
				!tt.HasExactText("A short hint attached to the trigger.")
		}, "tooltip focus close")
		closeLabPage(t, ins, tt)
	})

	t.Run("toast", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "toast")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("toast: closed") }, "toast mount")
		if err := tt.Click("Show toast"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toast: open") && tt.HasText("Deployment started")
		}, "toast shown")
		if err := tt.Click("Dismiss toast"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toast: closed") && !tt.HasText("Deployment started")
		}, "toast dismissed")
		closeLabPage(t, ins, tt)
	})

	t.Run("menu", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "menu")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("menu action: none") }, "menu mount")
		if err := tt.Click("Actions"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenuItem, "Rename")
			return ok
		}, "menu opened")
		if _, ok := tt.AccessByRole(ui.RoleMenuItem, "Delete"); !ok {
			t.Fatalf("menu danger item missing; access=%v", tt.AccessAll())
		}
		if info, ok := tt.AccessByRole(ui.RoleMenuItem, "Archive"); !ok || !info.Disabled {
			t.Fatalf("Archive should be disabled: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Rename"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("menu action: rename") }, "menu selected")
		if _, ok := tt.AccessByRole(ui.RoleMenuItem, "Rename"); ok {
			t.Fatalf("menu should close after selection")
		}
		if err := tt.Click("Reset menu"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("menu action: none") }, "menu reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("context-menu", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "context-menu")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("context: none") }, "context mount")
		if err := tt.RightClick("Right-click the card"); err != nil {
			t.Fatalf("RightClick: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenuItem, "Copy link")
			return ok
		}, "context right-click opened")

		tt.Frame()
		tt.Frame()
		if _, ok := tt.AccessByRole(ui.RoleMenu, "File actions"); !ok {
			t.Fatalf("context menu role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Copy link"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("context: copy") }, "context right-click selected")
		closeLabPage(t, ins, tt)
	})

	t.Run("menubar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "menubar")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("menubar: none") }, "menubar mount")
		if _, ok := tt.AccessByRole(ui.RoleMenuBar, "Application"); !ok {
			t.Fatalf("menubar role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("File"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenuItem, "Open")
			return ok
		}, "menubar File opened")
		if err := tt.Click("Open"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("menubar: file:open")
		}, "menubar File Open")
		if err := tt.Click("Edit"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.AccessByRole(ui.RoleMenuItem, "Undo")
			return ok
		}, "menubar Edit opened")
		if err := tt.Click("Undo"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("menubar: edit:undo")
		}, "menubar Edit Undo")
		if err := tt.Focus("File"); err != nil {
			t.Fatalf("Focus File: %v", err)
		}
		tt.Key(0, ui.KeyRight)
		if !tt.Focused("Edit") {
			t.Fatalf("menubar Right did not focus Edit")
		}
		if err := tt.Click("Reset menubar"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("menubar: none")
		}, "menubar reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("avatar", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "avatar")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("avatar: AL / loading") && tt.HasExactText("AL")
		}, "avatar mount")
		info, ok := tt.AccessByRole(ui.RoleGroup, "Ada Lovelace")
		if !ok {
			t.Fatalf("avatar group missing; access=%v", tt.AccessAll())
		}
		before := galleryPixel(tt, int(info.Bounds.Center().X), int(info.Bounds.Center().Y))
		if err := tt.Click("Load photo"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("avatar: AL / loaded") && !tt.HasExactText("AL")
		}, "avatar loaded")
		tt.Advance(300 * time.Millisecond)
		tt.Frame()
		after := galleryPixel(tt, int(info.Bounds.Center().X), int(info.Bounds.Center().Y))
		if before == after {
			t.Fatalf("avatar photo did not change pixels: %v", before)
		}
		if err := tt.Click("Reset avatar"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("avatar: AL / loading") && tt.HasExactText("AL")
		}, "avatar reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("meter", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "meter")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("meter: 72") && tt.HasExactText("72 GB")
		}, "meter mount")
		if _, ok := tt.AccessByRole(ui.RoleMeter, "Storage used"); !ok {
			t.Fatalf("meter role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Add 10"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("meter: 82") && tt.HasExactText("82 GB")
		}, "meter add")
		if err := tt.Click("Reset meter"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("meter: 72") && tt.HasExactText("72 GB")
		}, "meter reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("progress", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "progress")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("progress: 35%") && tt.HasExactText("35%")
		}, "progress mount")
		if _, ok := tt.AccessByRole(ui.RoleProgress, "Uploading build"); !ok {
			t.Fatalf("progress role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Advance progress"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("progress: 60%") && tt.HasExactText("60%")
		}, "progress advance")
		if err := tt.Click("Reset progress"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("progress: 0%") && tt.HasExactText("0%")
		}, "progress reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("scroll-area", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "scroll-area")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("Event 1 · build log line")
		}, "scroll-area mount")
		area, ok := tt.Find("Activity feed")
		if !ok {
			t.Fatalf("scroll area missing")
		}
		row1, ok := tt.Find("event-1")
		if !ok {
			t.Fatalf("event-1 missing")
		}
		tt.MoveTo(ui.Point{X: 580, Y: 400})
		tt.Frame()
		dark := 0
		img := tt.Image()
		for x := int(area.X + area.W - 10); x < int(area.X+area.W); x++ {
			for y := int(area.Y); y < int(area.Y+area.H); y++ {
				px := img.RGBAAt(x, y)
				if px.R < 220 && px.G < 220 && px.B < 220 {
					dark++
				}
			}
		}
		if dark < 12 {
			t.Fatalf("scroll-area visible scrollbar not painted at rest: %d dark pixels", dark)
		}
		tt.Scroll(ui.Point{X: area.Center().X, Y: area.Center().Y}, 0, 120)
		tt.Frame()
		row1After, ok := tt.Find("event-1")
		if !ok || row1After.Y >= row1.Y-20 {
			t.Fatalf("scroll-area wheel did not scroll: row1 %v -> %v", row1, row1After)
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("separator", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "separator")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Above the rule") }, "separator mount")
		if _, ok := tt.AccessByRole(ui.RoleSeparator, "sep-h"); !ok {
			t.Fatalf("horizontal separator role missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleSeparator, "sep-v"); !ok {
			t.Fatalf("vertical separator role missing; access=%v", tt.AccessAll())
		}
		sep, _ := tt.Find("sep-h")
		if sep.H > 1.5 || sep.W < 100 {
			t.Fatalf("separator horizontal rect = %+v, want 1px tall stretched", sep)
		}
		sepV, _ := tt.Find("sep-v")
		if sepV.W > 1.5 || sepV.H < 16 {
			t.Fatalf("separator vertical rect = %+v, want 1px wide >=16px tall", sepV)
		}
		px := galleryPixel(tt, int(sep.Center().X), int(sep.Center().Y))
		if px[0] > 245 && px[1] > 245 && px[2] > 245 {
			t.Fatalf("separator pixel equals white background: %v", px)
		}
		closeLabPage(t, ins, tt)
	})
}
