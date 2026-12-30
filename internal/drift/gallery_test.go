package drift

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const galleryFixtureCatalog = `// fixture catalog
export type SectionId = "headless" | "uiarc" | "blocks" | "screens" | "icons";
function p(id: string, title: string, implemented = false) { return { id, title, implemented }; }
function g(id: string, title: string, open: boolean, pages: any[]) { return { id, title, open, pages }; }
const HEADLESS_GROUPS = [
  g("controls", "Controls", true, [
    p("button", "Button", true),
    p("checkbox", "Checkbox", false),
  ]),
];
const UIARC_GROUPS = [
  g("controls", "Controls", true, [
    p("button", "Button", true),
  ]),
];
const BLOCK_GROUPS = [
  g("block-analytics", "Analytics", true, [
    p("kpi", "KPI", false),
  ]),
];
const SCREEN_GROUPS = [
  g("screen-dashboards", "Dashboards", true, [
    p("metrics", "Metrics", false),
  ]),
];
const ICON_GROUPS = [
  g("icons", "Icons", true, [
    p("browse-icons", "Browse Icons", false),
  ]),
];
export const TOTAL_HEADLESS = HEADLESS_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);
export const TOTAL_UIARC = UIARC_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);
export const TOTAL_BLOCKS = BLOCK_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);
export const TOTAL_SCREENS = SCREEN_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);
export const SECTIONS = [
  { id: "headless", label: "Headless", directoryLabel: "x", filterPlaceholder: "x", groups: HEADLESS_GROUPS },
  { id: "uiarc", label: "UIArc", directoryLabel: "x", filterPlaceholder: "x", groups: UIARC_GROUPS },
  { id: "blocks", label: "Blocks", directoryLabel: "x", filterPlaceholder: "x", groups: BLOCK_GROUPS },
  { id: "screens", label: "Screens", directoryLabel: "x", filterPlaceholder: "x", groups: SCREEN_GROUPS },
  { id: "icons", label: "Icons", directoryLabel: "x", filterPlaceholder: "x", groups: ICON_GROUPS },
];
export const UIARC_MODULE_MAP: Record<string, string> = {
  "button": "button",
};
export function uiarcModuleId(pageId: string): string { return UIARC_MODULE_MAP[pageId] || pageId; }
`

func makeGalleryFixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	write := func(rel, text string) {
		t.Helper()
		abs := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(abs, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("examples/mygoui-tsx-gallery/src/catalog.ts", galleryFixtureCatalog)
	write("examples/mygoui-tsx-gallery/src/pages/controls/button.tsx", "export const x = 1;\n")
	write("docs/notes/CURRENT.md", "Headless 1/2 pages; UIArc 1/1 pages;\n")
	write("examples/mygoui-tsx-gallery/README.md", "Headless 1/2 (1 组 / 2), UIArc 1/1 (1 组 / 1), Blocks 0/1 (1 组 / 1), Screens 0/1 (1 组 / 1)\n")
	write("packages/mygoui-tsx/README.md", "Headless 1/2 (1 组 / 2), UIArc 1/1 (1 组 / 1), Blocks 0/1 (1 组 / 1), Screens 0/1 (1 组 / 1)\n")
	return root
}

func TestCheckGalleryCatalogFixture(t *testing.T) {
	root := makeGalleryFixture(t)
	issues, summary, counts := CheckGalleryCatalog(root)
	if len(issues) != 0 {
		t.Fatalf("issues = %#v", issues)
	}
	if counts["headless"].Total != 2 || counts["headless"].Implemented != 1 || counts["headless"].Groups != 1 {
		t.Fatalf("headless counts = %+v", counts["headless"])
	}
	if !strings.Contains(summary, "Headless 1/2 (1 groups)") {
		t.Fatalf("summary = %q", summary)
	}
}

func TestCheckGalleryCatalogEvaluatesTotalValues(t *testing.T) {
	root := makeGalleryFixture(t)
	src := strings.Replace(
		galleryFixtureCatalog,
		"export const TOTAL_HEADLESS = HEADLESS_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);",
		"export const TOTAL_HEADLESS = HEADLESS_GROUPS.reduce((n, grp) => n + grp.pages.length, 1);",
		1,
	)
	catalogPath := filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "catalog.ts")
	if err := os.WriteFile(catalogPath, []byte(src), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, _, _ := CheckGalleryCatalog(root)
	joined := strings.Join(issues, "\n")
	if !strings.Contains(joined, "catalog.ts TOTAL_HEADLESS evaluates to 3, want 2") {
		t.Fatalf("wrong evaluated TOTAL_HEADLESS not reported:\n%s", joined)
	}
}

func TestCheckGalleryCatalogReportsMalformedExpression(t *testing.T) {
	root := makeGalleryFixture(t)
	src := strings.Replace(
		galleryFixtureCatalog,
		"export const TOTAL_SCREENS = SCREEN_GROUPS.reduce((n, grp) => n + grp.pages.length, 0);",
		"export const TOTAL_SCREENS = SCREEN_GROUPS.length;",
		1,
	)
	catalogPath := filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "catalog.ts")
	if err := os.WriteFile(catalogPath, []byte(src), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, _, _ := CheckGalleryCatalog(root)
	joined := strings.Join(issues, "\n")
	if !strings.Contains(joined, "TOTAL_SCREENS is not a simple .reduce()") {
		t.Fatalf("malformed TOTAL_SCREENS not reported:\n%s", joined)
	}
	if strings.Contains(joined, "cannot evaluate catalog.ts") {
		t.Fatalf("valid TS catalog should evaluate:\n%s", joined)
	}
}

func TestCheckGalleryCatalogAcceptsUIArcPagesDirectory(t *testing.T) {
	root := makeGalleryFixture(t)
	catalogPath := filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "catalog.ts")
	src, err := os.ReadFile(catalogPath)
	if err != nil {
		t.Fatal(err)
	}
	updated := strings.Replace(string(src), `const UIARC_GROUPS = [
  g("controls", "Controls", true, [
    p("button", "Button", true),`, `const UIARC_GROUPS = [
  g("controls", "Controls", true, [
    p("button", "Button", true),
    p("sheet", "Sheet", true),`, 1)
	updated = strings.Replace(updated, `  "button": "button",`, `  "button": "button",
  "sheet": "sheet",`, 1)
	if err := os.WriteFile(catalogPath, []byte(updated), 0o644); err != nil {
		t.Fatal(err)
	}
	write := func(rel, text string) {
		abs := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(abs, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("examples/mygoui-tsx-gallery/src/pages/uiarc/sheet.tsx", "export const x = 1;\n")
	write("docs/notes/CURRENT.md", "Headless 1/2 pages; UIArc 2/2 pages;\n")
	write("examples/mygoui-tsx-gallery/README.md", "Headless 1/2 (1 组 / 2), UIArc 2/2 (1 组 / 2), Blocks 0/1 (1 组 / 1), Screens 0/1 (1 组 / 1)\n")
	write("packages/mygoui-tsx/README.md", "Headless 1/2 (1 组 / 2), UIArc 2/2 (1 组 / 2), Blocks 0/1 (1 组 / 1), Screens 0/1 (1 组 / 1)\n")
	issues, _, counts := CheckGalleryCatalog(root)
	if len(issues) != 0 {
		t.Fatalf("issues = %#v", issues)
	}
	if counts["uiarc"].Implemented != 2 || counts["uiarc"].Total != 2 {
		t.Fatalf("uiarc counts = %+v", counts["uiarc"])
	}
}

func TestCheckGalleryCatalogReportsOrphanUIArcPage(t *testing.T) {
	root := makeGalleryFixture(t)
	orphan := filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "pages", "uiarc", "orphan.tsx")
	if err := os.MkdirAll(filepath.Dir(orphan), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(orphan, []byte("export const x = 1;\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	issues, _, _ := CheckGalleryCatalog(root)
	joined := strings.Join(issues, "\n")
	if !strings.Contains(joined, `pages/uiarc/orphan.tsx exists but UIArc catalog does not mark "orphan" implemented`) {
		t.Fatalf("orphan uiarc page not reported:\n%s", joined)
	}
}

func TestCheckGalleryCatalogReportsMissingPage(t *testing.T) {
	root := makeGalleryFixture(t)
	if err := os.Remove(filepath.Join(root, "examples", "mygoui-tsx-gallery", "src", "pages", "controls", "button.tsx")); err != nil {
		t.Fatal(err)
	}
	issues, _, _ := CheckGalleryCatalog(root)
	joined := strings.Join(issues, "\n")
	if !strings.Contains(joined, `Headless catalog marks "button" implemented but pages/controls/button.tsx is missing`) {
		t.Fatalf("missing page not reported:\n%s", joined)
	}
}
