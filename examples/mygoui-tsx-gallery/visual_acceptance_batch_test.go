package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/internal/visualaccept"
)

// Tier L1 (batch, default acceptance mode): one full-gallery light/dark pass
// reusing the cached reference page baseline (ref/<theme> PNGs + ref/meta
// JSON). Only ours is captured; passing pages keep metrics JSON only and
// side-by-side images are written only for failed pages. Set
// MYGO_TSX_ACCEPT_BASELINE to the cached visual-audit root and
// MYGO_TSX_ACCEPT_OUT to the evidence output root.

type acceptBatchPage struct {
	id, title string
}

type acceptBatchGroup struct {
	id, title string
	pages     []acceptBatchPage
}

type acceptBatchSection struct {
	id, label, filter string
	groups            []acceptBatchGroup
}

var acceptGroupRe = regexp.MustCompile(`^\s*g\("([^"]+)",\s*"((?:[^"\\]|\\.)*)",\s*(true|false),\s*\[`)
var acceptPageRe = regexp.MustCompile(`^\s*p\("([^"]+)",\s*"((?:[^"\\]|\\.)*)",\s*(true|false)\)`)

func parseAcceptCatalog(t *testing.T) []acceptBatchSection {
	t.Helper()
	data, err := os.ReadFile(filepath.Join("src", "catalog.ts"))
	if err != nil {
		t.Fatal(err)
	}
	sections := []acceptBatchSection{
		{id: "headless", label: "Headless", filter: "Filter Headless"},
		{id: "uiarc", label: "UIArc", filter: "Filter components"},
		{id: "blocks", label: "Blocks", filter: "Filter blocks"},
		{id: "screens", label: "Screens", filter: "Filter screens"},
	}
	cur := -1
	for _, line := range strings.Split(string(data), "\n") {
		switch {
		case strings.HasPrefix(line, "const HEADLESS_GROUPS"):
			cur = 0
			continue
		case strings.HasPrefix(line, "const UIARC_GROUPS"):
			cur = 1
			continue
		case strings.HasPrefix(line, "const BLOCK_GROUPS"):
			cur = 2
			continue
		case strings.HasPrefix(line, "const SCREEN_GROUPS"):
			cur = 3
			continue
		case cur >= 0 && strings.HasPrefix(line, "const ICON_GROUPS"):
			cur = -1
			continue
		}
		if cur < 0 {
			continue
		}
		if m := acceptGroupRe.FindStringSubmatch(line); m != nil {
			sections[cur].groups = append(sections[cur].groups, acceptBatchGroup{id: m[1], title: m[2]})
			continue
		}
		if m := acceptPageRe.FindStringSubmatch(line); m != nil {
			gs := sections[cur].groups
			last := &gs[len(gs)-1]
			last.pages = append(last.pages, acceptBatchPage{id: m[1], title: m[2]})
		}
	}
	return sections
}

func acceptWait(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, what string, cond func() bool) {
	t.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for {
		tt.Frame()
		if cond() {
			return
		}
		if err := ins.Err(); err != nil {
			t.Fatalf("instance error waiting %s: %v", what, err)
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting %s; stats=%+v", what, ins.Stats())
		}
		time.Sleep(2 * time.Millisecond)
	}
}

func acceptWaitStable(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, what string) {
	t.Helper()
	deadline := time.Now().Add(10 * time.Second)
	var lastBatches uint64
	haveLast := false
	stable := 0
	for {
		tt.Frame()
		if err := ins.Err(); err != nil {
			t.Fatalf("instance error waiting %s: %v", what, err)
		}
		st := ins.Stats()
		if st.PendingOps == 0 && haveLast && st.Batches == lastBatches {
			stable++
			if stable >= 3 {
				return
			}
		} else {
			stable = 0
			lastBatches = st.Batches
			haveLast = true
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting stable %s; stats=%+v", what, ins.Stats())
		}
		time.Sleep(2 * time.Millisecond)
	}
}

func acceptExactTextCount(texts []string, want string) int {
	n := 0
	for _, s := range texts {
		if s == want {
			n++
		}
	}
	return n
}

// acceptPageSummary returns the visible page summary text above the preview.
// Waiting for it to change is a reliable page-switch signal: Related cards on
// the previous page can repeat the next page's title, which makes a title-only
// wait pass before the async navigation click has rendered the new page.
func acceptPageSummary(tt *ui.Tester) string {
	for _, a := range tt.AccessAll() {
		if a.Role == ui.RoleText && a.Bounds.W >= 400 && a.Bounds.Y >= 150 && a.Bounds.Y <= 260 && a.Name != "" && a.Name != "page-title" {
			return a.Name
		}
	}
	return ""
}

func TestVisualAcceptanceBatchL1(t *testing.T) {
	baseline := os.Getenv("MYGO_TSX_ACCEPT_BASELINE")
	if baseline == "" {
		t.Skip("set MYGO_TSX_ACCEPT_BASELINE=<visual-audit root containing ref/> to run Tier L1 full-gallery batch acceptance")
	}
	outRoot := os.Getenv("MYGO_TSX_ACCEPT_OUT")
	if outRoot == "" {
		outRoot = t.TempDir()
	}
	refIndex, err := visualaccept.LoadAuditIndex(baseline)
	if err != nil {
		t.Fatalf("load cached reference baseline: %v", err)
	}
	catalog := parseAcceptCatalog(t)
	uiPath := buildGalleryUI(t)
	src, err := mygotsx.FromFile(uiPath)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true})
	ins, err := eng.Load(context.Background(), src, mygotsx.MountOptions{ID: "gallery-batch-accept"})
	if err != nil {
		t.Fatalf("Load gallery: %v", err)
	}
	defer func() { _ = ins.Close() }()
	tt := ui.NewTester(func() { ins.Render() }, 1440, 900)
	defer tt.Close()
	acceptWaitStable(t, tt, ins, "initial mount")
	start := time.Now()

	themes := []string{"light", "dark"}
	if s := strings.TrimSpace(os.Getenv("MYGO_TSX_ACCEPT_THEMES")); s != "" {
		themes = strings.Split(s, ",")
	}
	onlySection := strings.TrimSpace(os.Getenv("MYGO_TSX_ACCEPT_SECTION"))
	report := visualaccept.Report{Schema: visualaccept.Schema, Mode: "batch", Baseline: baseline, Out: outRoot}
	currentDark := false
	total, failures := 0, 0

	for _, theme := range themes {
		wantDark := theme == "dark"
		if wantDark != currentDark {
			if err := tt.Click("Toggle theme"); err != nil {
				t.Fatalf("toggle theme: %v", err)
			}
			wantFooter := "theme: " + theme + " / accent: Neutral / reduce-motion: off"
			acceptWait(t, tt, ins, "toggle theme", func() bool { return tt.HasExactText(wantFooter) })
			acceptWaitStable(t, tt, ins, "toggle theme")
			currentDark = wantDark
		}
		for _, sec := range catalog {
			if onlySection != "" && !strings.EqualFold(onlySection, sec.id) {
				continue
			}
			if err := tt.Click("tab-" + sec.label); err != nil {
				t.Fatalf("click tab-%s: %v", sec.label, err)
			}
			acceptWait(t, tt, ins, "section "+sec.id, func() bool { return tt.HasExactText(sec.filter) })
			acceptWaitStable(t, tt, ins, "section "+sec.id)

			pageIndex := 0
			for _, grp := range sec.groups {
				for _, page := range grp.pages {
					pageIndex++
					if _, ok := tt.Find("Clear filter"); ok {
						if err := tt.Click("Clear filter"); err != nil {
							t.Fatalf("clear filter: %v", err)
						}
						acceptWait(t, tt, ins, "clear filter", func() bool {
							_, still := tt.Find("Clear filter")
							return !still
						})
						acceptWaitStable(t, tt, ins, "clear filter")
					}
					if err := tt.Focus(sec.filter); err != nil {
						t.Fatalf("focus %q: %v", sec.filter, err)
					}
					tt.Type(page.id)
					navLabel := "nav-" + page.id
					acceptWait(t, tt, ins, "filter "+page.id, func() bool {
						_, navOK := tt.Find(navLabel)
						_, clearOK := tt.Find("Clear filter")
						return navOK && clearOK
					})
					acceptWaitStable(t, tt, ins, "filter "+page.id)
					prevSummary := acceptPageSummary(tt)
					if err := tt.Click(navLabel); err != nil {
						t.Fatalf("click %s (section %s): %v", navLabel, sec.id, err)
					}
					acceptWait(t, tt, ins, "page "+sec.id+"/"+page.id, func() bool {
						_, titleOK := tt.Find("page-title")
						cur := acceptPageSummary(tt)
						if !titleOK || cur == "" || acceptExactTextCount(tt.Texts(), page.title) < 3 {
							return false
						}
						// The first page is already selected by the section tab;
						// every later page must show a different summary.
						return pageIndex == 1 || cur != prevSummary
					})
					acceptWaitStable(t, tt, ins, "page "+sec.id+"/"+page.id)
					tt.Advance(220 * time.Millisecond)
					tt.Frame()
					tt.Frame()

					ours := visualaccept.Capture(tt, sec.id, theme, page.title)
					ours.Meta.File = fmt.Sprintf("%s-%s-%s.png", sec.id, page.id, theme)
					key := visualaccept.AuditKey(sec.id, theme, page.title)
					refMeta, ok := refIndex[key]
					total++
					if !ok {
						c := visualaccept.Comparison{
							Component: sec.id, Theme: theme, State: page.title,
							OursFile: ours.Meta.File, Reasons: []string{"missing cached reference baseline meta"},
						}
						report.Comparisons = append(report.Comparisons, c)
						failures++
						continue
					}
					ref, err := visualaccept.LoadAuditSnapshot(baseline, refMeta)
					if err != nil {
						t.Fatalf("load reference snapshot %s: %v", key, err)
					}
					th := visualaccept.BatchThresholds(sec.id)
					c := visualaccept.CompareVisual(ref, ours, th)
					c.Component = sec.id
					c.Theme = theme
					c.State = page.title
					c.RefFile = filepath.Join("ref", theme, refMeta.File)
					c.OursFile = filepath.Join("ours", theme, ours.Meta.File)
					if !c.Pass {
						rel := filepath.Join("failures", theme, fmt.Sprintf("%s-%s-%s-compare.png", sec.id, page.id, theme))
						if err := visualaccept.WriteSideBySide(filepath.Join(outRoot, rel), ref.Image, ours.Image); err != nil {
							t.Fatalf("write failure compare %s: %v", key, err)
						}
						c.CompareFile = rel
						failures++
						t.Logf("batch mismatch %s/%s (%s): %v", sec.id, page.id, theme, c.Reasons)
					}
					report.Comparisons = append(report.Comparisons, c)
					if total%25 == 0 || total == 1 {
						t.Logf("batch captured %d: %s/%s %s (%.1fs)", total, sec.id, page.id, theme, time.Since(start).Seconds())
					}
				}
			}
		}
	}

	report.Summary.Total = total
	for _, c := range report.Comparisons {
		if c.Pass {
			report.Summary.Passed++
		} else {
			report.Summary.Failed++
		}
	}
	report.Sections = visualaccept.SummarizeBatch(report.Comparisons)
	if err := visualaccept.WriteReport(outRoot, report); err != nil {
		t.Fatalf("write batch report: %v", err)
	}
	t.Logf("batch acceptance complete: %d pages in %.1fs, passed=%d failed=%d (report=%s)",
		total, time.Since(start).Seconds(), report.Summary.Passed, report.Summary.Failed, filepath.Join(outRoot, "report.md"))
	if failures > 0 {
		t.Errorf("Tier L1 batch acceptance has %d failing pages (side-by-side images under %s/failures)", failures, outRoot)
	}
}
