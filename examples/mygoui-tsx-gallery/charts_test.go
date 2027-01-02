package main

import (
	"strings"
	"testing"

	"github.com/egoist/mygo/ui"
)

func assertChartDrawn(t *testing.T, tt *ui.Tester, label string) {
	t.Helper()
	rect, ok := tt.Find(label)
	if !ok {
		t.Fatalf("chart %q not found; texts=%q", label, tt.Texts())
	}
	assertChartRectDrawn(t, tt, label, rect)
}

func assertChartAccessDrawn(t *testing.T, tt *ui.Tester, role ui.AccessRole, name string) {
	t.Helper()
	info, ok := tt.AccessByRole(role, name)
	if !ok {
		t.Fatalf("chart role=%v name=%q not found; access=%v", role, name, tt.AccessAll())
	}
	assertChartRectDrawn(t, tt, name, info.Bounds)
}

func assertChartRectDrawn(t *testing.T, tt *ui.Tester, label string, rect ui.Rect) {
	t.Helper()
	if rect.W < 20 || rect.H < 20 {
		t.Fatalf("chart %q bounds too small: %+v", label, rect)
	}
	img := tt.Image()
	bounds := img.Bounds()
	x0, y0 := int(rect.X), int(rect.Y)
	x1, y1 := int(rect.X+rect.W), int(rect.Y+rect.H)
	if x0 < bounds.Min.X {
		x0 = bounds.Min.X
	}
	if y0 < bounds.Min.Y {
		y0 = bounds.Min.Y
	}
	if x1 > bounds.Max.X {
		x1 = bounds.Max.X
	}
	if y1 > bounds.Max.Y {
		y1 = bounds.Max.Y
	}
	colors := map[[4]uint8]int{}
	for y := y0; y < y1; y += 2 {
		for x := x0; x < x1; x += 2 {
			c := img.RGBAAt(x, y)
			colors[[4]uint8{c.R, c.G, c.B, c.A}]++
		}
	}
	if len(colors) < 3 {
		t.Fatalf("chart %q appears blank: %d colors, bounds=%+v", label, len(colors), rect)
	}
}

func gridAccessName(tt *ui.Tester) (string, bool) {
	for _, info := range tt.AccessAll() {
		if info.Role == ui.RoleGrid {
			return info.Name, true
		}
	}
	return "", false
}

func hasAnyTextContaining(tt *ui.Tester, parts ...string) bool {
	for _, text := range tt.Texts() {
		if containsAll(text, parts...) {
			return true
		}
	}
	return false
}

func TestGalleryChartPages(t *testing.T) {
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
	}, "chart pages gallery mount")

	if err := tt.Click("tab-UIArc"); err != nil {
		t.Fatalf("click tab-UIArc: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-foundations")
		return ok
	}, "UIArc dataset")

	if err := tt.Focus("Filter components"); err != nil {
		t.Fatalf("focus UIArc filter: %v", err)
	}
	tt.Type("Charts")
	waitGallery(t, tt, ins, func() bool {
		if _, ok := tt.Find("nav-button"); ok {
			return false
		}
		for _, id := range []string{"line-chart", "bar-chart", "donut-chart", "sparkline", "gauge", "activity-heatmap"} {
			if _, ok := tt.Find("nav-" + id); !ok {
				return false
			}
		}
		return true
	}, "filtered Charts group")

	// Line chart page: reference Gateway Throughput example, interactive legend,
	// keyboard scrub, floating tooltip and dashed Cache hits series.
	if err := tt.Click("nav-line-chart"); err != nil {
		t.Fatalf("click nav-line-chart: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Multi-series line and gradient area chart built on native beta.13 ui/chart Plot, Monotone curves, Oklab palette, interactive legend, and TooltipFollowsPointer.") &&
			tt.HasExactText("Gateway Throughput") &&
			tt.HasExactText("Last 7 days across global edge PoPs") &&
			tt.HasExactText("Toggle Total traffic") &&
			tt.HasExactText("Toggle Cache hits")
	}, "UIArc line chart page")
	assertChartDrawn(t, tt, "Gateway Throughput")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Gateway Throughput"); !ok {
		t.Fatalf("line chart role=group label missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("Gateway Throughput"); err != nil {
		t.Fatalf("click line chart plot: %v", err)
	}
	tt.Key(0, ui.KeyHome)
	waitGallery(t, tt, ins, func() bool {
		return hasAnyTextContaining(tt, "Mon, May 5: Total traffic 1,420 req/s · Cache hits 980 req/s")
	}, "line chart keyboard scrub plot label")
	if err := tt.Click("Toggle Cache hits"); err != nil {
		t.Fatalf("toggle cache hits: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleButton, "Toggle Cache hits")
		return ok && !info.Checked
	}, "line legend toggle hides series")
	if plot, ok := tt.Find("Gateway Throughput"); ok {
		tt.MoveTo(ui.Point{X: plot.X + plot.W*0.6, Y: plot.Center().Y})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Fri, May 9") && tt.HasExactText("2,780 req/s") && !tt.HasExactText("2,050 req/s")
		}, "line chart pointer tooltip excludes hidden series")
	} else {
		t.Fatalf("Gateway Throughput plot missing for pointer selection")
	}
	if err := tt.Click("Toggle Cache hits"); err != nil {
		t.Fatalf("restore cache hits: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleButton, "Toggle Cache hits")
		return ok && info.Checked
	}, "line legend toggle restores series")
	if plot, ok := tt.Find("Gateway Throughput"); ok {
		tt.MoveTo(ui.Point{X: plot.X + plot.W*0.6, Y: plot.Center().Y})
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("2,050 req/s")
		}, "line chart pointer tooltip includes restored series")
	}
	if err := tt.Click("Gateway Throughput"); err != nil {
		t.Fatal(err)
	}
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool { return !hasAnyTextContaining(tt, ": Total traffic") }, "line Escape clears scrub")

	// Bar chart page: Focus Minutes with average rule, switch to stacked Cluster
	// Spend legend, keyboard scrub and last-series protection.
	if err := tt.Click("nav-bar-chart"); err != nil {
		t.Fatalf("click nav-bar-chart: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Grouped and stacked bar chart powered by ui/chart Band, Linear, Stack, and top-rounded Painter.FillRadii bars with average line and hover readout.") &&
			tt.HasExactText("Focus Minutes") && tt.HasExactText("Weekly distribution with mean reference line")
	}, "UIArc bar chart page")
	assertChartDrawn(t, tt, "Focus Minutes")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Focus Minutes"); !ok {
		t.Fatalf("bar chart role=group label missing; access=%v", tt.AccessAll())
	}
	clickAccess(t, tt, ins, ui.RoleSwitch, "Stacked multi-series mode")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Cluster Spend") && tt.HasExactText("Stacked compute and storage cost") &&
			tt.HasExactText("Toggle Compute") && tt.HasExactText("Toggle Storage")
	}, "bar chart stacked example")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Cluster Spend"); !ok {
		t.Fatalf("stacked bar group role missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("Cluster Spend"); err != nil {
		t.Fatalf("click bar chart plot: %v", err)
	}
	tt.Key(0, ui.KeyHome)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Q1: Compute 420 USD · Storage 180 USD")
	}, "bar chart keyboard scrub plot label")
	if err := tt.Click("Toggle Storage"); err != nil {
		t.Fatalf("toggle storage: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleButton, "Toggle Storage")
		return ok && !info.Checked && !tt.HasExactText("180 USD")
	}, "bar legend toggle hides stack series")
	if err := tt.Click("Toggle Compute"); err != nil {
		t.Fatalf("toggle compute: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleButton, "Toggle Compute")
		return ok && info.Checked
	}, "bar legend keeps last series visible")

	// Donut chart page: Acquisition Channels, hover lift center readout and
	// legend slice toggle recomputing the center total.
	if err := tt.Click("nav-donut-chart"); err != nil {
		t.Fatalf("click nav-donut-chart: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Proportional ring chart powered by ui/chart Pie, Sector, and SliceAt with centered tabular-nums readout, hover lift, and interactive legend.") &&
			tt.HasExactText("Acquisition Channels") && tt.HasExactText("Sessions") &&
			tt.HasExactText("Direct") && tt.HasExactText("Organic search") &&
			tt.HasExactText("10,600") && tt.HasExactText("4,820") && tt.HasExactText("45%")
	}, "UIArc donut chart page")
	assertChartAccessDrawn(t, tt, ui.RoleImage, "Acquisition Channels")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Acquisition Channels"); !ok {
		t.Fatalf("donut chart role=group label missing; access=%v", tt.AccessAll())
	}
	if ring, ok := tt.AccessByRole(ui.RoleImage, "Acquisition Channels"); ok {
		tt.MoveTo(ui.Point{X: ring.Bounds.X + ring.Bounds.W*0.9, Y: ring.Bounds.Center().Y})
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Sessions") && tt.HasExactText("Direct")
		}, "donut hover center readout shows active slice")
	} else {
		t.Fatalf("donut ring role=image missing")
	}
	tt.MoveTo(ui.Point{X: 2, Y: 2})
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Sessions") }, "donut hover leave restores total label")
	clickAccess(t, tt, ins, ui.RoleButton, "Social")
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleButton, "Social")
		return ok && !info.Checked && tt.HasExactText("9,650")
	}, "donut legend toggle recomputes center total")

	// Sparkline page: reference Requests per min / Error rate StatCards with
	// interactive 190x46 area sparklines.
	if err := tt.Click("nav-sparkline"); err != nil {
		t.Fatalf("click nav-sparkline: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Compact inline trend line powered by ui/chart Line/Area with semantic tones, gradient fill, and optional pointer/keyboard scrubbing.") &&
			tt.HasExactText("Requests / min") && tt.HasExactText("12,480") && tt.HasExactText("+14.2%") &&
			tt.HasExactText("Error rate") && tt.HasExactText("0.14%") && tt.HasExactText("-0.08%")
	}, "UIArc sparkline page")
	assertChartDrawn(t, tt, "Requests trend")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Requests trend"); !ok {
		t.Fatalf("sparkline plot role missing; access=%v", tt.AccessAll())
	}
	if err := tt.Focus("Requests trend"); err != nil {
		t.Fatalf("focus requests sparkline: %v", err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("18") }, "sparkline keyboard scrub first point")
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("24") }, "sparkline keyboard scrub next point")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("24") }, "sparkline Escape clears scrub")
	if plot, ok := tt.Find("Requests trend"); ok {
		tt.MoveTo(ui.Point{X: plot.X + plot.W - 1, Y: plot.Center().Y})
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("52") }, "sparkline pointer scrub end point")
	} else {
		t.Fatalf("Requests trend plot missing")
	}

	// Gauge page: Cluster Load 270deg and Memory Quota semicircle with threshold
	// button presets and status labels.
	if err := tt.Click("nav-gauge"); err != nil {
		t.Fatalf("click nav-gauge: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Animated 270deg or 180deg vector arc gauge with Oklab threshold coloring, round track caps, tabular-nums readout, and ReduceMotion support.") &&
			tt.HasExactText("Cluster Load") && tt.HasExactText("16 cores allocated") &&
			tt.HasExactText("Memory Quota") && tt.HasExactText("Semicircle mode") &&
			tt.HasExactText("Healthy") && tt.HasExactText("64") && tt.HasExactText("84")
	}, "UIArc gauge page")
	assertChartAccessDrawn(t, tt, ui.RoleProgress, "64 % Healthy")
	if _, ok := tt.AccessByRole(ui.RoleProgress, "64 % Healthy"); !ok {
		t.Fatalf("gauge progressbar role missing; access=%v", tt.AccessAll())
	}
	clickAccess(t, tt, ins, ui.RoleButton, "76%")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("76") && !tt.HasExactText("Healthy") && tt.HasExactText("Elevated")
	}, "gauge threshold preset 76")
	clickAccess(t, tt, ins, ui.RoleButton, "94%")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("94") && tt.HasExactText("Critical")
	}, "gauge threshold preset 94")

	// Activity heatmap page: Workspace Activity 24 weeks, commits, grid keyboard
	// selection, pointer tooltip and intensity legend.
	if err := tt.Click("nav-activity-heatmap"); err != nil {
		t.Fatalf("click nav-activity-heatmap: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("GitHub/Linear-style contribution grid with 5-tier Oklab Accent scaling, month/weekday labels, hover/keyboard cell selection, and Less-More legend.") &&
			tt.HasExactText("Workspace Activity") &&
			tt.HasExactText("commits in the last 24 weeks") &&
			tt.HasExactText("Less") && tt.HasExactText("More")
	}, "UIArc activity heatmap page")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Workspace Activity"); !ok {
		t.Fatalf("heatmap role=group label missing; access=%v", tt.AccessAll())
	}
	gridName, ok := gridAccessName(tt)
	if !ok {
		t.Fatalf("heatmap grid role missing; access=%v", tt.AccessAll())
	}
	if err := tt.Focus(gridName); err != nil {
		t.Fatalf("focus heatmap grid: %v", err)
	}
	tt.Key(0, ui.KeyRight)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("No commits · Jun 21, 2025")
	}, "heatmap keyboard tooltip")
	tt.Key(0, ui.KeyLeft)
	waitGallery(t, tt, ins, func() bool {
		return !tt.HasExactText("No commits · Jun 21, 2025") && hasAnyTextContaining(tt, "Jun 14, 2025")
	}, "heatmap keyboard moves by week")
	tt.Key(0, ui.KeyEscape)
	waitGallery(t, tt, ins, func() bool {
		return !hasAnyTextContaining(tt, "Jun 14, 2025")
	}, "heatmap Escape clears hover cell")
	clickAccess(t, tt, ins, ui.RoleButton, "Activity level 4")
	waitGallery(t, tt, ins, func() bool {
		return !tt.HasExactText("Hover or click cells to inspect activity") && hasAnyTextContaining(tt, "days with")
	}, "heatmap legend pins activity level")

	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("clear UIArc filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-button")
		return ok
	}, "UIArc filter cleared after charts")
}

func TestComponentLabChartPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("uiarc-line-chart", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/line-chart")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Gateway Throughput") && tt.HasExactText("Toggle Total traffic")
		}, "line chart lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Gateway Throughput"); !ok {
			t.Fatalf("line chart group role missing; access=%v", tt.AccessAll())
		}
		assertChartDrawn(t, tt, "Gateway Throughput")
		if err := tt.Click("Gateway Throughput"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyHome)
		tt.Key(0, ui.KeyEnd)
		waitGallery(t, tt, ins, func() bool {
			return hasAnyTextContaining(tt, "Sun, May 11: Total traffic 2,950 req/s · Cache hits 2,290 req/s")
		}, "line chart lab end scrub")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-bar-chart", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/bar-chart")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Focus Minutes") && tt.HasExactText("Weekly distribution with mean reference line")
		}, "bar chart lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Focus Minutes"); !ok {
			t.Fatalf("bar chart group role missing; access=%v", tt.AccessAll())
		}
		assertChartDrawn(t, tt, "Focus Minutes")
		clickAccess(t, tt, ins, ui.RoleSwitch, "Stacked multi-series mode")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Cluster Spend") && tt.HasExactText("Toggle Compute")
		}, "bar chart lab stacked")
		if err := tt.Click("Cluster Spend"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Q1: Compute 420 USD · Storage 180 USD")
		}, "bar chart lab scrub")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-donut-chart", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/donut-chart")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Acquisition Channels") && tt.HasExactText("Sessions") && tt.HasExactText("10,600")
		}, "donut chart lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Acquisition Channels"); !ok {
			t.Fatalf("donut chart group role missing; access=%v", tt.AccessAll())
		}
		assertChartAccessDrawn(t, tt, ui.RoleImage, "Acquisition Channels")
		clickAccess(t, tt, ins, ui.RoleButton, "Social")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("9,650")
		}, "donut chart lab legend toggle")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-sparkline", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/sparkline")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Requests / min") && tt.HasExactText("12,480") && tt.HasExactText("Error rate")
		}, "sparkline lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Requests trend"); !ok {
			t.Fatalf("sparkline group role missing; access=%v", tt.AccessAll())
		}
		assertChartDrawn(t, tt, "Requests trend")
		if err := tt.Focus("Requests trend"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyEnd)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("52") }, "sparkline lab scrub")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-gauge", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/gauge")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Cluster Load") && tt.HasExactText("64") && tt.HasExactText("Healthy")
		}, "gauge lab mount")
		if _, ok := tt.AccessByRole(ui.RoleProgress, "64 % Healthy"); !ok {
			t.Fatalf("gauge progressbar role missing; access=%v", tt.AccessAll())
		}
		assertChartAccessDrawn(t, tt, ui.RoleProgress, "64 % Healthy")
		clickAccess(t, tt, ins, ui.RoleButton, "76%")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("76") && !tt.HasExactText("Healthy")
		}, "gauge lab threshold 76")
		clickAccess(t, tt, ins, ui.RoleButton, "94%")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("94") && tt.HasExactText("Critical")
		}, "gauge lab threshold 94")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-activity-heatmap", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/activity-heatmap")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Workspace Activity") && tt.HasExactText("commits in the last 24 weeks") &&
				tt.HasExactText("Less") && tt.HasExactText("More")
		}, "heatmap lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Workspace Activity"); !ok {
			t.Fatalf("heatmap group role missing; access=%v", tt.AccessAll())
		}
		gridName, ok := gridAccessName(tt)
		if !ok {
			t.Fatalf("heatmap grid role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Focus(gridName); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeyRight)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("No commits · Jun 21, 2025")
		}, "heatmap lab keyboard tooltip")
		closeLabPage(t, ins, tt)
	})
}

func containsAll(text string, parts ...string) bool {
	for _, part := range parts {
		if !strings.Contains(text, part) {
			return false
		}
	}
	return true
}

func contains(text string, sub string) bool {
	return strings.Contains(text, sub)
}

var _ = contains
