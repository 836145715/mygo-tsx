package main

import (
	"os"
	"strings"
	"testing"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func textCount(tt *ui.Tester, want string) int {
	n := 0
	for _, txt := range tt.Texts() {
		if txt == want || strings.Contains(txt, want) && txt == want {
			n++
		}
	}
	return n
}

func openBlockParity(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, pageID string, marker string) {
	t.Helper()
	if err := tt.Click("nav-" + pageID); err != nil {
		t.Fatalf("click nav-%s: %v", pageID, err)
	}
	tt.Frame()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText(marker) && !tt.HasText("This page is a TODO placeholder")
	}, "block page "+pageID)
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error on page %s: %v", pageID, err)
	}
}

func clickBlockControl(t *testing.T, tt *ui.Tester, label string) {
	t.Helper()
	if err := tt.Click(label); err == nil {
		return
	}
	for _, dy := range []float32{480, 480, 480, -480, -480, -480} {
		tt.Scroll(ui.Point{X: 720, Y: 450}, 0, dy)
		tt.Frame()
		if err := tt.Click(label); err == nil {
			return
		}
	}
	if err := tt.Click(label); err != nil {
		t.Fatalf("click %q: %v", label, err)
	}
}

func TestBlocksParityAnalyticsCommerce(t *testing.T) {
	ins, tt := loadGallery(t, 1440, 2600)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("MyGo") && tt.HasExactText("saved: no") }, "gallery mount")

	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("tab Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-uptime-status")
		return ok
	}, "Blocks nav ready")

	// Uptime status: alert state, day selection, report dialog and timeline.
	openBlockParity(t, tt, ins, "uptime-status", "Service health")
	if !tt.HasExactText("All systems operational") || !tt.HasText("All 5 core services healthy across 24 edge locations.") {
		t.Fatalf("uptime initial alert missing: %v", tt.Texts())
	}
	clickBlockControl(t, tt, "Simulate incident")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Partial service degradation active") && tt.HasText("99.42% · elevated")
	}, "uptime degradation simulated")
	clickBlockControl(t, tt, "Restore nominal")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("All systems operational") }, "uptime nominal restored")

	tt.ClickAt(ui.Point{X: 10, Y: 10})
	tt.Frame()
	if err := tt.Click("Inference Pool day 13"); err != nil {
		t.Fatalf("click uptime day bar: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Inference Pool · Day 13 of 30") && tt.HasText("99.65% availability")
	}, "uptime selected day detail")
	if err := tt.Click("Webhooks day 19"); err != nil {
		t.Fatalf("click outage day bar: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Webhooks · Day 19 of 30") && tt.HasText("98.40% availability · 18m webhook retry stall resolved")
	}, "uptime outage day detail")

	clickBlockControl(t, tt, "Report incident")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Report incident dialog")
		return ok
	}, "report incident dialog")
	clickBlockControl(t, tt, "Publish incident")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Enter a short incident summary.") }, "report incident validation")
	if err := tt.Click("Summary"); err != nil {
		t.Fatalf("click incident summary: %v", err)
	}
	tt.Type("Elevated 502 rate in us-east-1")
	if err := tt.Click("Publish incident"); err != nil {
		t.Fatalf("publish incident: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Published incident to timeline") && tt.HasText("Inference Pool: Elevated 502 rate in us-east-1")
	}, "incident published")

	// Metric explorer: metric/range/style switching, elevated filter and trace.
	openBlockParity(t, tt, ins, "metric-explorer", "Metric explorer")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("2,443 req/s") && tt.HasExactText("3,420 req/s")
	}, "metric explorer initial values")
	clickBlockControl(t, tt, "Select metric")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("P95 latency") }, "metric select open")
	if err := tt.Click("P95 latency"); err != nil {
		t.Fatalf("select P95 metric: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("49 ms") && tt.HasExactText("68 ms") && tt.HasExactText("62 ms")
	}, "metric explorer P95 stats")
	if err := tt.Click("Bar"); err != nil {
		t.Fatalf("switch chart style Bar: %v", err)
	}
	tt.Frame()
	if err := tt.Click("Elevated only"); err != nil {
		t.Fatalf("toggle elevated only: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Window 03") && tt.HasExactText("Window 05") && !tt.HasExactText("Window 01")
	}, "elevated rows filtered")
	if err := tt.Click("Window: Window 03"); err != nil {
		t.Fatalf("select bucket row: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("P95 latency · Window 03 trace: upstream pool queue = 14ms · cache hit = 96.4%") &&
			tt.HasText("Root cause: Burst traffic")
	}, "bucket trace detail")
	clickBlockControl(t, tt, "Select metric")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Error rate") }, "metric select open 2")
	if err := tt.Click("Error rate"); err != nil {
		t.Fatalf("select Error rate metric: %v", err)
	}
	tt.Frame()
	if err := tt.Click("24h"); err != nil {
		t.Fatalf("select 24h range: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("No elevated windows") && tt.HasText("All buckets in this timeframe remained within baseline bounds.")
	}, "metric empty elevated state")
	if err := tt.Click("Show all windows"); err != nil {
		t.Fatalf("show all windows: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Window 01") && tt.HasText("Window 08") }, "metric windows restored")

	// Account health: pagination, facets, search, selection, pin/columns, drawer playbook.
	openBlockParity(t, tt, ins, "account-health", "Account health")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Northstar Labs") && tt.HasExactText("Showing 1–4 of 6") && tt.HasExactText("6 shown")
	}, "account health initial")
	if err := tt.Click("Page 2"); err != nil {
		t.Fatalf("account page 2: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Showing 5–6 of 6") && tt.HasExactText("Boreal Analytics") && !tt.HasExactText("Northstar Labs")
	}, "account page 2 rows")
	if err := tt.Click("Page 1"); err != nil {
		t.Fatalf("account page 1: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Showing 1–4 of 6") }, "account page 1 restored")
	if err := tt.Click("Facet Health: At risk"); err != nil {
		t.Fatalf("account health facet: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("2 shown") && tt.HasExactText("Helios Robotics") && tt.HasExactText("Cinder AI") &&
			!tt.HasExactText("Northstar Labs") && tt.HasExactText("Enterprise · 1") && tt.HasExactText("Starter · 1") && tt.HasExactText("Growth · 0")
	}, "account health facet filtering and counts")
	if err := tt.Click("Facet Health: At risk"); err != nil {
		t.Fatalf("clear health facet: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("6 shown") }, "account facet cleared")
	if err := tt.Click("Add filter"); err != nil {
		t.Fatalf("open account add filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleButton, "Plan")
		return ok
	}, "account filter add menu")
	clickAccess(t, tt, ins, ui.RoleButton, "Plan")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleButton, "Starter")
		return ok
	}, "account plan options")
	clickAccess(t, tt, ins, ui.RoleButton, "Starter")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("1 shown") && tt.HasText("Cinder AI") && tt.HasText("Remove Plan")
	}, "account filter chip applied")
	if err := tt.Click("Remove Plan"); err != nil {
		t.Fatalf("remove plan filter chip: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("6 shown") }, "account filter chip removed")
	if err := tt.Click("Filter accounts"); err != nil {
		t.Fatalf("focus account search: %v", err)
	}
	tt.Type("Critical")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("1 shown") && tt.HasExactText("Vesper Media")
	}, "account search Critical")
	if err := tt.Click("Clear all"); err != nil {
		t.Fatalf("clear account search: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("6 shown") }, "account search cleared")
	if err := tt.Click("Filter accounts"); err != nil {
		t.Fatalf("focus account search again: %v", err)
	}
	tt.Type("Enterprise boreal")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("1 shown") && tt.HasExactText("Boreal Analytics")
	}, "account search across fields")
	if err := tt.Click("Clear all"); err != nil {
		t.Fatalf("clear account search 2: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("6 shown") }, "account search cleared 2")
	if err := tt.Click("Filter accounts"); err != nil {
		t.Fatalf("focus account search 3: %v", err)
	}
	tt.Type("zzz")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("No matching accounts") && tt.HasExactText("0 accounts")
	}, "account empty search state")
	if err := tt.Click("Clear filters"); err != nil {
		t.Fatalf("clear account filters: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("6 shown") && tt.HasExactText("Showing 1–4 of 6") }, "account filters cleared")

	clickBlockControl(t, tt, "Select page")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("4 selected") && tt.HasExactText("Clear page") }, "account select page")
	clickBlockControl(t, tt, "Select matching")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("6 selected") && tt.HasExactText("Deselect matching") }, "account select matching")
	clickBlockControl(t, tt, "Deselect matching")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("No accounts selected") }, "account deselect matching")

	clickBlockControl(t, tt, "Pin account")
	waitGallery(t, tt, ins, func() bool {
		h, ok := tt.AccessByRole(ui.RoleColumnHeader, "Account")
		return ok && h.Bounds.W == 150 && tt.HasExactText("Unpin account")
	}, "account column pinned")
	clickBlockControl(t, tt, "Unpin account")
	waitGallery(t, tt, ins, func() bool {
		h, ok := tt.AccessByRole(ui.RoleColumnHeader, "Account")
		return ok && h.Bounds.W > 150
	}, "account column unpinned")
	clickBlockControl(t, tt, "Hide renewal")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleColumnHeader, "Renewal")
		return !ok && tt.HasExactText("Show renewal")
	}, "renewal column hidden")
	clickBlockControl(t, tt, "Show renewal")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleColumnHeader, "Renewal")
		return ok
	}, "renewal column shown")

	if err := tt.Click("Review Northstar Labs"); err != nil {
		t.Fatalf("open account review: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Account health playbook drawer")
		return ok && tt.HasText("Signal breakdown") && tt.HasText("Weekly active users")
	}, "account review drawer")
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Account health playbook drawer")
		return ok && info.Bounds.W >= 370 && info.Bounds.X >= 0 && info.Bounds.X+info.Bounds.W <= 1440
	}, "account review drawer settled")
	if err := tt.Click("Flag at risk"); err != nil {
		t.Fatalf("flag account at risk: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Flagged Northstar Labs for CSM follow-up")
	}, "account flagged at risk")
	if err := tt.Click("Schedule QBR & mark healthy"); err != nil {
		t.Fatalf("schedule QBR: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("QBR scheduled for Northstar Labs") }, "account QBR scheduled")
	if err := tt.Click("Send renewal reminder"); err != nil {
		t.Fatalf("send renewal reminder: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Sent renewal reminder to Northstar Labs") }, "account renewal reminder")
	if err := tt.Click("Close"); err != nil {
		t.Fatalf("close review drawer: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Account health playbook drawer")
		return !ok
	}, "account review drawer closed")

	// Cohort retention: cells, segment stats, footer detail and curve view.
	openBlockParity(t, tt, ins, "cohort-retention", "Cohort retention")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("82.0%") && tt.HasExactText("56.3%") && tt.HasExactText("3,023") &&
			tt.HasText("Cohort Sep 01 · Week 2: 277 of 420 accounts active (66%)")
	}, "cohort initial stats and footer")
	if err := tt.Click("Sep 08 W3 61%"); err != nil {
		t.Fatalf("select cohort cell: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Cohort Sep 08 · Week 3: 295 of 485 accounts active (61%)")
	}, "cohort cell detail")
	if err := tt.Click("Enterprise"); err != nil {
		t.Fatalf("select Enterprise segment: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("93.2%") && tt.HasExactText("684")
	}, "cohort Enterprise stats")
	if err := tt.Click("Curve"); err != nil {
		t.Fatalf("switch cohort view Curve: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Retention curve (W0–W6)") && tt.HasText("SaaS median (%)")
	}, "cohort curve view")

	// Usage forecast: trajectory, budget stats, alert destination and test alert.
	openBlockParity(t, tt, ins, "usage-forecast", "Usage forecast")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("$2,640") && tt.HasText("-$240 over") && tt.HasText("Day 28") &&
			tt.HasText("Projected overrun") && tt.HasText("$2,400 / mo")
	}, "usage forecast initial")
	if err := tt.Click("Steady"); err != nil {
		t.Fatalf("select Steady trajectory: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Within budget") && tt.HasText("$1,980") && tt.HasText("+$420 left") && tt.HasText("On track")
	}, "usage forecast steady")
	if err := tt.Click("Spike"); err != nil {
		t.Fatalf("select Spike trajectory: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Projected overrun") && tt.HasText("$3,280") && tt.HasText("-$880 over") && tt.HasText("Day 25")
	}, "usage forecast spike")
	clickBlockControl(t, tt, "Alert destination")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("PagerDuty") }, "alert destination open")
	if err := tt.Click("PagerDuty"); err != nil {
		t.Fatalf("select PagerDuty destination: %v", err)
	}
	tt.Frame()
	if err := tt.Click("Test alert"); err != nil {
		t.Fatalf("test alert: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Alert dispatched to PagerDuty: projected $3,280 vs $2,400 cap (Day 25)")
	}, "usage forecast alert dispatched")

	// Pricing calculator: cadence, add-ons, recommendation and quote dialog.
	openBlockParity(t, tt, ins, "pricing-calculator", "Pricing calculator")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("$244") && tt.HasText("Continue with Growth") && tt.HasText("Up to 40 seats · 25M events/mo")
	}, "pricing initial annual prices")
	if err := tt.Click("Monthly"); err != nil {
		t.Fatalf("switch Monthly cadence: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("$305") && tt.HasText("$193") && tt.HasText("$449")
	}, "pricing monthly prices")
	if err := tt.Click("24/7 SLA (+$99/mo)"); err != nil {
		t.Fatalf("toggle SLA add-on: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Continue with Scale") && tt.HasText("$548")
	}, "pricing SLA recommendation")
	if err := tt.Click("Continue with Scale"); err != nil {
		t.Fatalf("open quote dialog: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Pricing quote summary")
		return ok && tt.HasText("Plan tier") && tt.HasText("Scale") && tt.HasText("18 × $15") &&
			tt.HasText("12M × $2.50") && tt.HasText("$548 / mo")
	}, "pricing quote summary")
	if err := tt.Click("Confirm quote"); err != nil {
		t.Fatalf("confirm quote: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Locked Scale quote ($548/mo)") }, "pricing quote locked")

	if err := ins.Err(); err != nil {
		t.Fatalf("instance error after analytics/commerce: %v", err)
	}
}

func TestBlocksParityWorkspaceDevChrome(t *testing.T) {
	ins, tt := loadGallery(t, 1440, 2600)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("MyGo") && tt.HasExactText("saved: no") }, "gallery mount")

	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("tab Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-uptime-status")
		return ok
	}, "Blocks nav ready")
	for _, group := range []string{"nav-group-Workspace & Team", "nav-group-AI & Developer", "nav-group-Desktop Chrome"} {
		if err := tt.Click(group); err != nil {
			t.Fatalf("expand %s: %v", group, err)
		}
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-team-access")
		return ok
	}, "Blocks groups expanded")

	// Team access: filters, invite validation/duplicate/add, inline role, bulk role, popconfirm remove.
	openBlockParity(t, tt, ins, "team-access", "Workspace members")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Elena Rostova") && tt.HasExactText("4 members") && tt.HasText("Sora Takahashi")
	}, "team access initial")
	if err := tt.Click("Search members"); err != nil {
		t.Fatalf("focus member search: %v", err)
	}
	tt.Type("Sora")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("1 members") && tt.HasText("Sora Takahashi") && !tt.HasText("Elena Rostova")
	}, "team search filtered")
	if err := tt.Click("Clear all"); err != nil {
		t.Fatalf("clear member search: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("4 members") }, "team search cleared")
	if err := tt.Click("Add filter"); err != nil {
		t.Fatalf("open team add filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleButton, "Status")
		return ok
	}, "team filter add menu")
	clickAccess(t, tt, ins, ui.RoleButton, "Status")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleButton, "Invited")
		return ok
	}, "team status options")
	clickAccess(t, tt, ins, ui.RoleButton, "Invited")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("1 members") && tt.HasText("Devon Brooks") && tt.HasText("Remove Status")
	}, "team filter chip applied")
	if err := tt.Click("Remove Status"); err != nil {
		t.Fatalf("remove status filter chip: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("4 members") }, "team filter chip removed")

	if err := tt.Click("Invite member"); err != nil {
		t.Fatalf("open invite dialog: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Invite member dialog")
		return ok
	}, "invite dialog open")
	if err := tt.Click("Invite email"); err != nil {
		t.Fatalf("click invite email: %v", err)
	}
	tt.Type("not-an-email")
	if err := tt.Click("Send invite"); err != nil {
		t.Fatalf("send invalid invite: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Enter a valid email address.") }, "invite email validation")
	if err := tt.Click("Invite email"); err != nil {
		t.Fatalf("click invite email 2: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("elena@acme.dev")
	if err := tt.Click("Send invite"); err != nil {
		t.Fatalf("send duplicate invite: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("This email is already a workspace member or invited.")
	}, "invite duplicate validation")
	if err := tt.Click("Invite email"); err != nil {
		t.Fatalf("click invite email 3: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("casey@acme.dev")
	if err := tt.Click("Send invite"); err != nil {
		t.Fatalf("send valid invite: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, open := tt.AccessByRole(ui.RoleDialog, "Invite member dialog")
		return !open && tt.HasText("casey@acme.dev") && tt.HasText("Casey") &&
			tt.HasText("Invitation sent to casey@acme.dev") && tt.HasExactText("5 members")
	}, "invite sent and added")

	roleBefore, okBefore := tt.AccessByRole(ui.RolePopUpButton, "Role for Sora Takahashi")
	if !okBefore {
		t.Fatalf("role select missing before open")
	}
	clickBlockControl(t, tt, "Role for Sora Takahashi")
	waitGallery(t, tt, ins, func() bool {
		return textCount(tt, "Owner") >= 2
	}, "inline role select open")
	roleAfter, okAfter := tt.AccessByRole(ui.RolePopUpButton, "Role for Sora Takahashi")
	if !okAfter || roleAfter.Bounds.Y != roleBefore.Bounds.Y || roleAfter.Bounds.H > roleBefore.Bounds.H+1 {
		t.Fatalf("inline role select should popover without expanding the row: before=%+v after=%+v", roleBefore.Bounds, roleAfter.Bounds)
	}
	if viewport, okViewport := tt.Find("Team members viewport"); okViewport && viewport.H > 251 {
		t.Fatalf("team table viewport expanded for inline role select: %+v", viewport)
	}
	if err := tt.Click("Viewer"); err != nil {
		t.Fatalf("inline role Viewer: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Updated role to Viewer") }, "inline role updated")

	if err := tt.Click("Member: Sora Takahashi"); err != nil {
		t.Fatalf("select member row: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("1 selected") && tt.HasText("Bulk role") }, "bulk bar visible")
	clickBlockControl(t, tt, "Bulk role")
	waitGallery(t, tt, ins, func() bool {
		return textCount(tt, "Admin") >= 2
	}, "bulk role select open")
	if err := tt.Click("Admin"); err != nil {
		t.Fatalf("bulk role Admin: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Updated 1 member roles to Admin") }, "bulk role applied")

	clickBlockControl(t, tt, "Remove")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("They will immediately lose access to this workspace.") }, "remove popconfirm")
	if err := tt.Click("Remove"); err != nil {
		t.Fatalf("confirm remove member: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Removed Marcus Chen from workspace") && !tt.HasText("marcus@acme.dev")
	}, "member removed")

	// Workspace settings: inline validation, reserved async check, confirm morph save and discard.
	openBlockParity(t, tt, ins, "workspace-settings", "Workspace identity, primary compute region, and verified signup domains")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Acme Production") && tt.HasExactText("All changes saved")
	}, "settings initial")
	if err := tt.Click("Workspace name"); err != nil {
		t.Fatalf("click workspace name: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("X")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Unsaved changes") }, "settings dirty after edit")
	if err := tt.Click("Save changes"); err != nil {
		t.Fatalf("save invalid workspace name: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Workspace name must be at least 2 characters.") && !tt.HasText("Apply settings?")
	}, "settings inline validation")
	if err := tt.Click("Workspace name"); err != nil {
		t.Fatalf("click workspace name 2: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("admin")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText(`Workspace name "admin" is reserved.`)
	}, "settings async reserved validation")
	if err := tt.Click("Workspace name"); err != nil {
		t.Fatalf("click workspace name 3: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("Acme Staging")
	waitGallery(t, tt, ins, func() bool {
		return !tt.HasExactText(`Workspace name "admin" is reserved.`) && tt.HasExactText("Unsaved changes")
	}, "settings valid name clears errors")
	if err := tt.Click("Save changes"); err != nil {
		t.Fatalf("arm save changes: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Save") && tt.HasText("Cancel") }, "settings confirm morph")
	if err := tt.Click("Save"); err != nil {
		t.Fatalf("confirm save settings: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Saving changes...") && tt.HasText("Working...")
	}, "settings saving state")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Workspace settings saved") && tt.HasText("Saved") && tt.HasExactText("All changes saved")
	}, "settings saved")
	if err := tt.Click("Workspace name"); err != nil {
		t.Fatalf("click workspace name 4: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("X")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Unsaved changes") }, "settings dirty before discard")
	if err := tt.Click("Discard"); err != nil {
		t.Fatalf("discard settings: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleTextField, "Workspace name")
		return ok && info.Value == "Acme Staging" && tt.HasExactText("All changes saved")
	}, "settings discard restores baseline")

	// Auth onboarding: validation, OTP verification, workspace launch and SSO path.
	openBlockParity(t, tt, ins, "auth-onboarding", "Sign in to continue")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Account") && tt.HasExactText("Verify") && tt.HasExactText("Workspace")
	}, "onboarding steps")
	if err := tt.Click("Work email"); err != nil {
		t.Fatalf("click work email: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("invalid")
	if err := tt.Click("Continue"); err != nil {
		t.Fatalf("continue invalid email: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Provide a valid work email address.")
	}, "onboarding email validation")
	if err := tt.Click("Work email"); err != nil {
		t.Fatalf("click work email 2: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("ada@acme.dev")
	tt.Frame()
	if err := tt.Click("Continue"); err != nil {
		t.Fatalf("continue valid signin: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Verify your email") && tt.HasText("Enter the 6-digit code sent to ada@acme.dev")
	}, "onboarding verify step")
	if err := tt.Click("Verify code"); err != nil {
		t.Fatalf("verify empty code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Enter all 6 verification digits (or click Fill demo code).")
	}, "onboarding otp validation")
	saveGalleryPng(t, tt, "block-auth-onboarding-otp-groups.png")
	saveGalleryPng(t, tt, "block-auth-onboarding-otp-groups.png")
	if err := tt.Click("Fill demo code"); err != nil {
		t.Fatalf("fill demo code: %v", err)
	}
	tt.Frame()
	if err := tt.Click("Verify code"); err != nil {
		t.Fatalf("verify demo code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Configure workspace") && tt.HasText("Onboarding workspace name")
	}, "onboarding setup step")
	if err := tt.Click("Onboarding workspace name"); err != nil {
		t.Fatalf("click onboarding workspace name: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("Nova Labs")
	tt.Frame()
	if err := tt.Click("Launch workspace"); err != nil {
		t.Fatalf("launch workspace: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Workspace ready") && tt.HasText("Verified ada@acme.dev and provisioned Nova Labs.")
	}, "onboarding done")
	if err := tt.Click("Restart flow"); err != nil {
		t.Fatalf("restart onboarding: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Sign in to continue") }, "onboarding restarted")
	if err := tt.Click("Use Passkey / SSO"); err != nil {
		t.Fatalf("use passkey: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Configure workspace") && tt.HasText("Verified with Passkey")
	}, "onboarding sso setup")
	if err := tt.Click("Back"); err != nil {
		t.Fatalf("back from sso setup: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Sign in to continue") }, "sso back to signin")
	if err := tt.Click("Use Passkey / SSO"); err != nil {
		t.Fatalf("use passkey again: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Configure workspace") }, "sso setup again")
	if err := tt.Click("Onboarding workspace name"); err != nil {
		t.Fatalf("click workspace name for empty check: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	if err := tt.Click("Launch workspace"); err != nil {
		t.Fatalf("launch empty workspace: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Workspace name cannot be empty.")
	}, "onboarding empty workspace validation")
	if err := tt.Click("Onboarding workspace name"); err != nil {
		t.Fatalf("type workspace name: %v", err)
	}
	tt.Type("Nova Labs")
	tt.Frame()
	if err := tt.Click("Launch workspace"); err != nil {
		t.Fatalf("launch sso workspace: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Verified via Passkey / SSO and provisioned Nova Labs.")
	}, "onboarding sso done")

	// API keys: rotate, reveal, create validation, webhook test delivery.
	openBlockParity(t, tt, ins, "api-keys-webhooks", "API keys")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("CI / GitHub Actions") && tt.HasText("mgo_live_••••8f2a") && tt.HasText("99.9% delivered")
	}, "api keys initial")
	if err := tt.Click("Rotate"); err != nil {
		t.Fatalf("rotate first key: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Rotated key secret") && tt.HasText("One-time key secret generated") &&
			tt.HasText("Last used Rotated just now")
	}, "api key rotated")
	if err := tt.Click("Test Billing webhook"); err != nil {
		t.Fatalf("test billing webhook: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Delivered test event to Billing webhook") &&
			tt.HasText("200 OK · 41 ms · ping -> https://hooks.acme.dev/billing")
	}, "webhook test delivery")
	clickBlockControl(t, tt, "Create key")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Create API key dialog")
		return ok
	}, "create key dialog")
	if err := tt.Click("Generate key"); err != nil {
		t.Fatalf("generate empty key: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Enter a descriptive key label.") }, "create key label validation")
	if err := tt.Click("Key label"); err != nil {
		t.Fatalf("click key label: %v", err)
	}
	tt.Type("Staging Worker")
	tt.Frame()
	if err := tt.Click("Read metrics & audit logs"); err != nil {
		t.Fatalf("uncheck read scope: %v", err)
	}
	tt.Frame()
	if err := tt.Click("Generate key"); err != nil {
		t.Fatalf("generate no-scope key: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Select at least one permission scope.") }, "create key scope validation")
	if err := tt.Click("Trigger & rollback deployments"); err != nil {
		t.Fatalf("check deploy scope: %v", err)
	}
	tt.Frame()
	if err := tt.Click("Generate key"); err != nil {
		t.Fatalf("generate key: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Created API key Staging Worker") && tt.HasText("Staging Worker") && tt.HasText("deploy")
	}, "api key generated")

	// Prompt studio: variable interpolation, version tabs, diff and streaming stop.
	openBlockParity(t, tt, ins, "prompt-studio", "Prompt studio")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Compiled user prompt & output") && tt.HasText("Draft a calm postmortem note about checkout p95 spike.") &&
			tt.HasText("Prod: v1 · 0 tok")
	}, "prompt studio initial")
	if err := tt.Click("Topic variable"); err != nil {
		t.Fatalf("click topic variable: %v", err)
	}
	tt.Key(ui.Cmd, ui.KeyA)
	tt.Key(0, ui.KeyBackspace)
	tt.Type("wal lock contention")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Draft a calm postmortem note about wal lock contention.")
	}, "prompt variables interpolated")
	if err := tt.Click("v1 (Prod)"); err != nil {
		t.Fatalf("open v1 prompt: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("v1 System prompt (Production)") && tt.HasText("You are a concise incident responder.")
	}, "prompt v1 view")
	if err := tt.Click("Run prompt"); err != nil {
		t.Fatalf("run prompt: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("[Hydrogen 4 · temp=0.3 · max=1024]") && tt.HasText("System rule applied: You are a concise incident responder.")
	}, "prompt stream completes")
	waitGallery(t, tt, ins, func() bool {
		return !tt.HasText("Stop") && tt.HasExactText("Run prompt")
	}, "prompt run settled")
	if err := tt.Click("Promote v2"); err != nil {
		t.Fatalf("promote v2: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Promoted v2 prompt to production") && tt.HasText("Prod: v2 ·")
	}, "prompt v2 promoted")

	// Environment variables: reveal, copy, delete undo, add valid variable.
	openBlockParity(t, tt, ins, "env-secrets-manager", "Environment variables")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("DATABASE_URL") && !tt.HasText("postgres://prod-rw.internal/app") &&
			tt.HasText("post••••••••pp")
	}, "env masked values")
	if err := tt.Click("Toggle reveal DATABASE_URL"); err != nil {
		t.Fatalf("reveal env value: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("postgres://prod-rw.internal/app") && tt.HasText("Hide")
	}, "env value revealed")
	if err := tt.Click("Delete DATABASE_URL"); err != nil {
		t.Fatalf("delete env var: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, rowStill := tt.Find("Key: DATABASE_URL")
		return !rowStill && tt.HasText("Removed DATABASE_URL") && tt.HasExactText("Undo")
	}, "env var deleted")
	if err := tt.Click("Undo"); err != nil {
		t.Fatalf("undo env delete: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, restored := tt.Find("Key: DATABASE_URL")
		return restored
	}, "env var restored")
	if err := tt.Click("Add variable"); err != nil {
		t.Fatalf("open add variable: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Add environment variable dialog")
		return ok
	}, "add variable dialog")
	if err := tt.Click("Key"); err != nil {
		t.Fatalf("click variable key: %v", err)
	}
	tt.Type("api_secret")
	if err := tt.Click("Value"); err != nil {
		t.Fatalf("click variable value: %v", err)
	}
	tt.Type("sk_live_demo_123456")
	tt.Frame()
	if err := tt.Click("Save variable"); err != nil {
		t.Fatalf("save variable: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, open := tt.AccessByRole(ui.RoleDialog, "Add environment variable dialog")
		return !open && tt.HasText("API_SECRET") && tt.HasText("Added API_SECRET to Production")
	}, "env variable added")

	// Code review: inline comment reply, reviewed toggle and file switch.
	openBlockParity(t, tt, ins, "code-review-panel", "Code review")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("2 open threads") && tt.HasText("Neon Reviewer · router.go (L2)") &&
			tt.HasText("Files reviewed") && tt.HasText("33%") && tt.HasText("router.go (+6/-2)")
	}, "code review initial")
	if err := tt.Click("Inline comment"); err != nil {
		t.Fatalf("click inline comment: %v", err)
	}
	tt.Type("Please make the timeout configurable.")
	if err := tt.Click("Post comment"); err != nil {
		t.Fatalf("post inline comment: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Reply: Please make the timeout configurable.")
	}, "inline comment replied")
	if err := tt.Click("pool.go (+4/-1)"); err != nil {
		t.Fatalf("switch review file: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Diff for pool.go") && tt.HasText("Maya Lin · pool.go (L2)") && tt.HasText("Reopen")
	}, "review file switched")
	if err := tt.Click("Mark reviewed"); err != nil {
		t.Fatalf("mark reviewed: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Reviewed ✓") && tt.HasText("67%")
	}, "file marked reviewed")
	if err := tt.Click("router_test.go (+5/-0)"); err != nil {
		t.Fatalf("switch review file 2: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Diff for router_test.go") && tt.HasText("Neon Reviewer · router_test.go (L5)")
	}, "review file switched 2")

	// AI Copilot: reject patch gate and confirm Denied state + CodeBlock.
	openBlockParity(t, tt, ins, "ai-copilot-panel", "Model-aware assistant thread")
	if err := tt.Click("Patch"); err != nil {
		t.Fatalf("switch copilot Patch: %v", err)
	}
	tt.Frame()
	if err := tt.Click("Explain latency spike"); err != nil {
		t.Fatalf("copilot patch prompt: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Needs approval") && tt.HasExactText("Approval required") && tt.HasExactText("propose_patch")
	}, "copilot reject gate ready")
	if err := tt.Click("Reject"); err != nil {
		t.Fatalf("reject patch: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Rejected") && tt.HasExactText("Denied") &&
			tt.HasText("Discarded proposed patch; keeping current health.go handler unchanged.") &&
			tt.HasText("Discarded proposed patch")
	}, "copilot patch rejected")
	if err := tt.Click("Ask"); err != nil {
		t.Fatalf("switch copilot Ask: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Context artifact · health.go") && tt.HasText("health.go source code") && tt.HasText("healthHandler")
	}, "copilot code context after reject")
	if err := tt.Click("Draft Go test"); err != nil {
		t.Fatalf("copilot test chip: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Generated a deterministic Go test") && tt.HasText("TestPoolTimeout")
	}, "copilot test note and snippet")

	if err := ins.Err(); err != nil {
		t.Fatalf("instance error after workspace/dev: %v", err)
	}
}

func TestBlocksParityEvidence(t *testing.T) {
	if os.Getenv("MYGO_TSX_GALLERY_EVIDENCE_DIR") == "" {
		t.Skip("set MYGO_TSX_GALLERY_EVIDENCE_DIR to capture block preview PNG evidence")
	}
	ins, tt := loadGallery(t, 1280, 1000)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("MyGo") && tt.HasExactText("saved: no") }, "gallery mount")
	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("tab Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-uptime-status")
		return ok
	}, "Blocks nav ready")
	for _, group := range []string{"nav-group-Workspace & Team", "nav-group-AI & Developer", "nav-group-Desktop Chrome"} {
		if err := tt.Click(group); err != nil {
			t.Fatalf("expand %s: %v", group, err)
		}
	}
	tt.Frame()
	for _, page := range blockPageChecks[1:] {
		if err := tt.Click("nav-" + page.id); err != nil {
			t.Fatalf("nav %s: %v", page.id, err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText(page.summary) && !tt.HasText("This page is a TODO placeholder")
		}, "evidence page "+page.id)
		saveGalleryPng(t, tt, "block-"+page.id+".png")
	}
}

func TestBlocksPolishResiduals(t *testing.T) {
	ins, tt := loadGallery(t, 1280, 1600)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("MyGo") && tt.HasExactText("saved: no") }, "gallery mount")
	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("tab Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { _, ok := tt.Find("nav-uptime-status"); return ok }, "Blocks nav ready")
	for _, group := range []string{"nav-group-Workspace & Team", "nav-group-AI & Developer", "nav-group-Desktop Chrome"} {
		if err := tt.Click(group); err != nil {
			t.Fatalf("expand %s: %v", group, err)
		}
	}
	waitGallery(t, tt, ins, func() bool { _, ok := tt.Find("nav-command-notifications"); return ok }, "Blocks groups expanded")

	// Command notifications: Kbd token caps + direct NotificationCenter overlay.
	openBlockParity(t, tt, ins, "command-notifications", "Desktop command toolbar")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Cmd") && tt.HasExactText("Shift") && tt.HasExactText("P")
	}, "shortcut kbd tokens")
	if err := tt.Click("Activity inbox"); err != nil {
		t.Fatalf("open activity inbox: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		open := false
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RolePopup && a.Bounds.W > 0 && a.Bounds.H > 0 {
				open = true
				break
			}
		}
		return open && tt.HasExactText("Notifications") == false && tt.HasExactText("Activity inbox") && tt.HasText("2 unread")
	}, "activity inbox popover")
	saveGalleryPng(t, tt, "block-command-notifications-inbox.png")
	saveGalleryPng(t, tt, "block-command-notifications-inbox.png")
	if err := tt.Click("Close notifications"); err != nil {
		t.Fatalf("close activity inbox: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		for _, a := range tt.AccessAll() {
			if a.Role == ui.RolePopup && a.Bounds.W > 0 && a.Bounds.H > 0 {
				return false
			}
		}
		return true
	}, "activity inbox closed")

	// Auth onboarding: grouped 6-digit OTP with dash separator between [3,3].
	openBlockParity(t, tt, ins, "auth-onboarding", "Sign in to continue")
	if err := tt.Click("Use Passkey / SSO"); err != nil {
		t.Fatalf("use passkey: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Configure workspace") }, "onboarding setup")
	if err := tt.Click("Back"); err != nil {
		t.Fatalf("back: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Sign in to continue") }, "onboarding sign in")
	if err := tt.Click("Continue"); err != nil {
		t.Fatalf("continue: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Verify your email") }, "onboarding verify")
	d1, _ := tt.Find("Digit 1")
	d2, _ := tt.Find("Digit 2")
	d3, _ := tt.Find("Digit 3")
	d4, _ := tt.Find("Digit 4")
	if d4.X-(d3.X+d3.W) <= d2Gap(d1, d2) {
		t.Fatalf("expected wider gap between OTP groups, d1=%+v d2=%+v d3=%+v d4=%+v", d1, d2, d3, d4)
	}
	saveGalleryPng(t, tt, "block-auth-onboarding-otp-groups.png")
	saveGalleryPng(t, tt, "block-auth-onboarding-otp-groups.png")
	if err := tt.Click("Fill demo code"); err != nil {
		t.Fatalf("fill demo code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleTextField, "Digit 1")
		last, okLast := tt.AccessByRole(ui.RoleTextField, "Digit 6")
		return ok && okLast && info.Value == "4" && last.Value == "0"
	}, "otp grouped values")
	if err := tt.Click("Verify code"); err != nil {
		t.Fatalf("verify code: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Configure workspace") }, "otp verified")

	// Plan & billing / pricing calculator: animated counter settles to target and changes after cadence.
	openBlockParity(t, tt, ins, "plan-billing", "Subscription & quotas")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("$63") && tt.HasExactText("$23") }, "plan prices")
	if err := tt.Click("Monthly"); err != nil {
		t.Fatalf("monthly cadence: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("$79") && tt.HasExactText("$29") }, "monthly prices animated")
	saveGalleryPng(t, tt, "block-plan-billing-monthly.png")
	saveGalleryPng(t, tt, "block-plan-billing-monthly.png")
	openBlockParity(t, tt, ins, "pricing-calculator", "Pricing calculator")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("$244") }, "pricing annual price")
	if err := tt.Click("Monthly"); err != nil {
		t.Fatalf("pricing monthly: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("$305") }, "pricing monthly animated")
}

func d2Gap(a, b ui.Rect) float32 { return b.X - (a.X + a.W) }

// TestBlocksVisualAuditP1Parity guards the P1 visual-audit fixes: the
// DesktopShell split gives the table enough width for Status, TeamAccess drops
// the extra checkbox column while keeping row selection, AccountHealth weights
// the donut row like the reference, and AICopilot matches the reference
// two-lane chat thread (copy actions, reasoning disclosure, icon composer).
func TestBlocksVisualAuditP1Parity(t *testing.T) {
	ins, tt := loadGallery(t, 1440, 2600)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("MyGo") && tt.HasExactText("saved: no") }, "gallery mount")
	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("tab Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-account-health")
		return ok
	}, "Blocks nav ready")
	for _, group := range []string{"nav-group-Workspace & Team", "nav-group-AI & Developer", "nav-group-Desktop Chrome"} {
		if err := tt.Click(group); err != nil {
			t.Fatalf("expand %s: %v", group, err)
		}
	}

	// Account health: donut grows wider than the thresholds card.
	openBlockParity(t, tt, ins, "account-health", "Account health")
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("6 shown") && tt.HasText("Northstar Labs") }, "account health initial")
	var donut ui.AccessInfo
	donutFound := false
	for _, info := range tt.AccessAll() {
		if info.Name == "Account health" && info.Bounds.H > 200 && info.Bounds.W > 300 {
			donut = info
			donutFound = true
		}
	}
	share, shareOK := tt.AccessByRole(ui.RoleMeter, "Healthy share")
	if !donutFound || !shareOK {
		t.Fatalf("account health layout probes missing: donut=%v(%v) share=%v(%v)", donut, donutFound, share, shareOK)
	}
	if donut.Bounds.W < share.Bounds.W+60 {
		t.Fatalf("account health donut should be wider than thresholds card: donut=%v meter=%v", donut.Bounds, share.Bounds)
	}

	// Team access: no checkbox/select column, row click still selects.
	openBlockParity(t, tt, ins, "team-access", "Workspace members")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Elena Rostova") && tt.HasExactText("4 members") }, "team access initial")
	if _, ok := tt.AccessByRole(ui.RoleColumnHeader, "Select"); ok {
		t.Fatalf("team access must not render a Select checkbox column")
	}
	for _, info := range tt.AccessAll() {
		if strings.HasPrefix(info.Name, "Select row ") || info.Name == "Select all rows" {
			t.Fatalf("team access must not render row checkboxes: %+v", info)
		}
	}
	if err := tt.Click("Member: Sora Takahashi"); err != nil {
		t.Fatalf("select member row: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("1 selected") && tt.HasText("Bulk role") }, "team row click selection")

	// AI Copilot: two-lane bubbles, copy actions, collapsed reasoning and icon send.
	openBlockParity(t, tt, ins, "ai-copilot-panel", "AI Copilot")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("P95 climbed from 38 ms to 94 ms") && tt.HasExactText("32 tok") && tt.HasExactText("Reasoning")
	}, "copilot thread initial")
	if tt.HasText("Copilot · Hydrogen 4") {
		t.Fatalf("copilot author should use plain model name, got texts=%v", tt.Texts())
	}
	if tt.HasText("1. Inspected edge-router cache-control rules.") {
		t.Fatalf("reasoning should be collapsed by default")
	}
	copyButtons := 0
	for _, info := range tt.AccessAll() {
		if info.Role == ui.RoleButton && info.Name == "Copy message" && info.Bounds.W > 0 {
			copyButtons++
		}
	}
	if copyButtons < 2 {
		t.Fatalf("expected copy message buttons for both lanes, got %d", copyButtons)
	}
	if err := tt.Click("Toggle reasoning"); err != nil {
		t.Fatalf("toggle reasoning: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("1. Inspected edge-router cache-control rules.") }, "reasoning expanded")
	send, sendOK := tt.AccessByRole(ui.RoleButton, "Send message")
	if !sendOK || send.Bounds.W < 35 || send.Bounds.W > 37 || send.Bounds.H < 35 || send.Bounds.H > 37 {
		t.Fatalf("send button should be 36x36 icon control, got ok=%v bounds=%v", sendOK, send.Bounds)
	}
	if _, ok := tt.AccessByRole(ui.RoleTextField, "Chat message"); !ok {
		t.Fatalf("composer input should be labelled Chat message")
	}

	// Desktop shell: table pane fills the split, Status column and selected wash visible.
	openBlockParity(t, tt, ins, "desktop-shell-inspector", "Cluster Studio")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("api-prod-01") && tt.HasText("Inspector") }, "desktop shell initial")
	grid, gridOK := tt.AccessByRole(ui.RoleGrid, "Cluster nodes")
	if !gridOK || grid.Bounds.W < 350 {
		t.Fatalf("cluster table pane should fill the split (~420), got ok=%v bounds=%v", gridOK, grid.Bounds)
	}
	status, statusOK := tt.AccessByRole(ui.RoleColumnHeader, "Status")
	if !statusOK || status.Bounds.W < 40 {
		t.Fatalf("Status column should be visible, got ok=%v bounds=%v", statusOK, status.Bounds)
	}
	selectedCell, selectedOK := tt.AccessByRole(ui.RoleCell, "Node: api-prod-01")
	if !selectedOK || !selectedCell.Selected {
		t.Fatalf("selected cluster row should expose selected state, got ok=%v info=%+v", selectedOK, selectedCell)
	}
}
