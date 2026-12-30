package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func assertChartDrawn(t *testing.T, tt *ui.Tester, label string) {
	t.Helper()
	rect, ok := tt.Find(label)
	if !ok {
		t.Fatalf("chart %q not found; texts=%q", label, tt.Texts())
	}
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
		return tt.HasExactText("mygoui-tsx Gallery") && tt.HasExactText("saved: no")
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

	// Line chart page: multi-series legend, range toggle and pointer tooltip.
	if err := tt.Click("nav-line-chart"); err != nil {
		t.Fatalf("click nav-line-chart: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Compare multiple time series with lines, optional area fill, axes, legend and point selection.") &&
			tt.HasExactText("range: 30d") &&
			tt.HasExactText("Revenue") && tt.HasExactText("Forecast")
	}, "UIArc line chart page")
	assertChartDrawn(t, tt, "line-chart-plot")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Revenue trend"); !ok {
		t.Fatalf("line chart role=group label missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("90d"); err != nil {
		t.Fatalf("click 90d: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("range: 90d") }, "line chart range toggle")
	if plot, ok := tt.Find("line-chart-plot"); ok {
		tt.MoveTo(ui.Point{X: plot.X + plot.W*0.42, Y: plot.Center().Y})
		waitGallery(t, tt, ins, func() bool {
			for _, text := range tt.Texts() {
				if len(text) > 8 && text != "" && containsAll(text, "Revenue", "Forecast") {
					return true
				}
			}
			return false
		}, "line chart pointer tooltip")
	} else {
		t.Fatalf("line-chart-plot missing for pointer selection")
	}

	// Bar chart page: grouped/stacked and vertical/horizontal toggles.
	if err := tt.Click("nav-bar-chart"); err != nil {
		t.Fatalf("click nav-bar-chart: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Compare categories with grouped or stacked vertical and horizontal bars, labels and legend.") &&
			tt.HasExactText("mode: grouped · vertical") &&
			tt.HasExactText("Product") && tt.HasExactText("Services") && tt.HasExactText("Partners")
	}, "UIArc bar chart page")
	assertChartDrawn(t, tt, "bar-chart-plot")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Revenue by channel"); !ok {
		t.Fatalf("bar chart role=group label missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("Stacked"); err != nil {
		t.Fatalf("click Stacked: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("mode: stacked · vertical") }, "bar chart stacked toggle")
	if err := tt.Click("Horizontal"); err != nil {
		t.Fatalf("click Horizontal: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("mode: stacked · horizontal") }, "bar chart orientation toggle")

	// Donut chart page: segments, center label and dataset switch.
	if err := tt.Click("nav-donut-chart"); err != nil {
		t.Fatalf("click nav-donut-chart: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Break a total into proportional ring segments with a centered value and legend.") &&
			tt.HasExactText("dataset: devices") &&
			tt.HasExactText("Desktop") && tt.HasExactText("Sessions") && tt.HasExactText("110.0k")
	}, "UIArc donut chart page")
	assertChartDrawn(t, tt, "donut-chart-plot")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Traffic mix"); !ok {
		t.Fatalf("donut chart role=group label missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("Regions"); err != nil {
		t.Fatalf("click Regions: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("dataset: regions") && tt.HasExactText("Europe") && tt.HasExactText("North America")
	}, "donut chart dataset toggle")

	// Sparkline page: tone states and area/line toggle.
	if err := tt.Click("nav-sparkline"); err != nil {
		t.Fatalf("click nav-sparkline: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Show compact trend lines with semantic tone states and optional area fill.") &&
			tt.HasExactText("sparkline: area") &&
			tt.HasExactText("Requests") && tt.HasExactText("Latency p95") && tt.HasExactText("Errors")
	}, "UIArc sparkline page")
	assertChartDrawn(t, tt, "sparkline-plot")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Requests trend"); !ok {
		t.Fatalf("sparkline role=group label missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("Line"); err != nil {
		t.Fatalf("click Line: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("sparkline: line") }, "sparkline style toggle")

	// Gauge page: meter role, center value and button updates.
	if err := tt.Click("nav-gauge"); err != nil {
		t.Fatalf("click nav-gauge: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Display a single value against a range with a 270-degree arc, range labels and tone states.") &&
			tt.HasExactText("value: 72") &&
			tt.HasExactText("72%") && tt.HasExactText("CPU load") && tt.HasExactText("Cache hit rate")
	}, "UIArc gauge page")
	assertChartDrawn(t, tt, "gauge-plot")
	if _, ok := tt.AccessByRole(ui.RoleMeter, "CPU load"); !ok {
		t.Fatalf("gauge role=meter label missing; access=%v", tt.AccessAll())
	}
	if err := tt.Click("Add load"); err != nil {
		t.Fatalf("click Add load: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("value: 84") && tt.HasExactText("84%")
	}, "gauge increment")

	// Activity heatmap page: calendar grid, cells, legend and selection tooltip.
	if err := tt.Click("nav-activity-heatmap"); err != nil {
		t.Fatalf("click nav-activity-heatmap: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Visualize daily activity intensity across calendar weeks with legend and cell tooltip.") &&
			tt.HasExactText("range: 18 weeks") &&
			tt.HasExactText("Less") && tt.HasExactText("More")
	}, "UIArc activity heatmap page")
	if _, ok := tt.AccessByRole(ui.RoleGroup, "Contribution activity"); !ok {
		t.Fatalf("heatmap role=group label missing; access=%v", tt.AccessAll())
	}
	if _, ok := tt.Find("heat-cell-2026-03-15"); !ok {
		t.Fatalf("heatmap cell heat-cell-2026-03-15 missing")
	}
	if err := tt.Click("heat-cell-2026-03-15"); err != nil {
		t.Fatalf("click heatmap cell: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Mar 15, 2026 · 14 sessions")
	}, "heatmap cell tooltip")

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
			return tt.HasExactText("range: 30d") && tt.HasExactText("Revenue")
		}, "line chart lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Revenue trend"); !ok {
			t.Fatalf("line chart group role missing; access=%v", tt.AccessAll())
		}
		assertChartDrawn(t, tt, "line-chart-plot")
		if err := tt.Click("90d"); err != nil {
			t.Fatalf("click 90d: %v", err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("range: 90d") }, "line chart lab toggle")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-bar-chart", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/bar-chart")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("mode: grouped · vertical") && tt.HasExactText("Product")
		}, "bar chart lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Revenue by channel"); !ok {
			t.Fatalf("bar chart group role missing; access=%v", tt.AccessAll())
		}
		assertChartDrawn(t, tt, "bar-chart-plot")
		if err := tt.Click("Stacked"); err != nil {
			t.Fatalf("click Stacked: %v", err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("mode: stacked · vertical") }, "bar chart lab stacked")
		if err := tt.Click("Horizontal"); err != nil {
			t.Fatalf("click Horizontal: %v", err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("mode: stacked · horizontal") }, "bar chart lab horizontal")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-donut-chart", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/donut-chart")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("dataset: devices") && tt.HasExactText("Desktop")
		}, "donut chart lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Traffic mix"); !ok {
			t.Fatalf("donut chart group role missing; access=%v", tt.AccessAll())
		}
		assertChartDrawn(t, tt, "donut-chart-plot")
		if err := tt.Click("Regions"); err != nil {
			t.Fatalf("click Regions: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("dataset: regions") && tt.HasExactText("Europe")
		}, "donut chart lab dataset")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-sparkline", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/sparkline")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("sparkline: area") && tt.HasExactText("Requests")
		}, "sparkline lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Requests trend"); !ok {
			t.Fatalf("sparkline group role missing; access=%v", tt.AccessAll())
		}
		assertChartDrawn(t, tt, "sparkline-plot")
		if err := tt.Click("Line"); err != nil {
			t.Fatalf("click Line: %v", err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("sparkline: line") }, "sparkline lab line mode")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-gauge", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/gauge")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("value: 72") && tt.HasExactText("72%")
		}, "gauge lab mount")
		if _, ok := tt.AccessByRole(ui.RoleMeter, "CPU load"); !ok {
			t.Fatalf("gauge meter role missing; access=%v", tt.AccessAll())
		}
		assertChartDrawn(t, tt, "gauge-plot")
		if err := tt.Click("Add load"); err != nil {
			t.Fatalf("click Add load: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("value: 84") && tt.HasExactText("84%")
		}, "gauge lab increment")
		if err := tt.Click("Reset load"); err != nil {
			t.Fatalf("click Reset load: %v", err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("value: 72") }, "gauge lab reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("uiarc-activity-heatmap", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "uiarc/activity-heatmap")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("range: 18 weeks") && tt.HasExactText("Less") && tt.HasExactText("More")
		}, "heatmap lab mount")
		if _, ok := tt.AccessByRole(ui.RoleGroup, "Contribution activity"); !ok {
			t.Fatalf("heatmap group role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("heat-cell-2026-03-15"); err != nil {
			t.Fatalf("click heatmap cell: %v", err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Mar 15, 2026 · 14 sessions")
		}, "heatmap lab tooltip")
		closeLabPage(t, ins, tt)
	})
}

func containsAll(text string, parts ...string) bool {
	for _, part := range parts {
		if !contains(text, part) {
			return false
		}
	}
	return true
}

func contains(text, sub string) bool {
	if len(sub) == 0 {
		return true
	}
	for i := 0; i+len(sub) <= len(text); i++ {
		if text[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}
