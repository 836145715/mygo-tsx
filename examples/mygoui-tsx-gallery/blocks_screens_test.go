package main

import (
	"testing"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

type galleryPageCheck struct {
	id      string
	summary string
}

var blockPageChecks = []galleryPageCheck{
	{"kpi-drilldown", "KPI cards that expand into a full detail chart with period comparison and a breakdown table, then fold back."},
	{"uptime-status", "Monitor thirty-day service health with per-region history segments and active incident views."},
	{"metric-explorer", "Inspect request rate, error rate and latency series with granularity controls and summary tiles."},
	{"account-health", "Triage accounts by health state with owner, adoption meters and quick state actions."},
	{"cohort-retention", "Compare weekly retention and revenue cohorts in a token-tinted heatmap grid."},
	{"usage-forecast", "Project metered usage against a growth assumption with horizon switching and forecast bars."},
	{"plan-billing", "Summarize the current subscription, usage limits and plan changes in a modal flow."},
	{"revenue-waterfall", "Break recurring revenue into new business, expansion, churn and net totals per period."},
	{"pricing-calculator", "Estimate monthly plan pricing from plan tier and seat count with trial activation."},
	{"team-access", "Manage workspace members, roles and invitations with an inline role editor and dialog."},
	{"workspace-settings", "Edit workspace identity, locale and security preferences with save and reset actions."},
	{"auth-onboarding", "Step through account creation and workspace setup with validation and completion summary."},
	{"notification-matrix", "Configure per-event notification channels in a compact checkbox matrix."},
	{"release-readiness", "Track a release checklist with progress, gated publish action and readiness status."},
	{"ai-copilot-panel", "Embed a contextual assistant with suggestions, conversation history and prompt input."},
	{"deployments-logs", "Browse deployments, filter failed releases and inspect monospace build logs."},
	{"api-keys-webhooks", "Reveal or mask API secrets, create new keys and configure webhook delivery."},
	{"prompt-studio", "Compose prompt templates with model choice, temperature slider and local preview output."},
	{"env-secrets-manager", "Manage encrypted environment variables per scope with reveal toggles and add form."},
	{"code-review-panel", "Review a pull request diff, approve or request changes and append review comments."},
	{"desktop-shell-inspector", "Preview desktop window chrome with toolbar tabs and a collapsible property inspector."},
	{"command-notifications", "Search a command palette, run commands and review the inline notification tray."},
}

var screenPageChecks = []galleryPageCheck{
	{"metrics-dashboard", "Full analytics dashboard with period switching, KPI tiles, trend chart and recent signals."},
	{"market-terminal", "Simulated market terminal with watchlist, chart ranges and a simulated buy ticket."},
	{"kanban-board", "Kanban board with Backlog, In progress and Done columns; clicking a card advances it."},
	{"project-overview", "Project hub with Overview, Milestones and Activity tabs, progress and interactive checklist."},
	{"gantt-timeline", "Six-week gantt timeline with selectable task rows, zoom toggle and progress advancement."},
	{"week-calendar", "Work-week calendar with day columns, selectable events and week navigation."},
	{"inbox-triage", "Support inbox triage with thread list, unread tracking and inline reply composer."},
	{"help-center", "Searchable help center with category filters, article reader and feedback actions."},
	{"team-directory", "Team directory with search, department filter, people grid and profile detail panel."},
	{"ai-workbench", "Multi-thread AI workbench with thread list, model select, conversation history and composer."},
	{"desktop-settings", "Desktop settings app with section nav, general/appearance/notifications/shortcuts panels and reset."},
	{"invoice-studio", "Invoice editor with client fields, editable line items, totals and status controls."},
}

func openPageDirect(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, pageID, marker string) {
	t.Helper()
	if err := tt.Click("nav-" + pageID); err != nil {
		t.Fatalf("click nav-%s: %v", pageID, err)
	}
	tt.Frame()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText(marker) && !tt.HasText("This page is a TODO placeholder")
	}, "page "+pageID)
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error on page %s: %v", pageID, err)
	}
}

func TestGalleryBlocksAndScreensPages(t *testing.T) {
	ins, tt := loadGallery(t, 1280, 1600)
	defer func() {
		if err := ins.Close(); err != nil {
			t.Fatalf("Close: %v", err)
		}
		tt.Frame()
		waitGalleryClose(t, ins)
	}()
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("MyGo") && tt.HasExactText("saved: no")
	}, "blocks/screens gallery mount")

	// Blocks: all 22 pages render real compositions without placeholder copy.
	if err := tt.Click("tab-Blocks"); err != nil {
		t.Fatalf("Click tab-Blocks: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-kpi-drilldown")
		return ok && tt.HasExactText(blockPageChecks[0].summary)
	}, "Blocks dataset selected")
	checkGroups(t, tt, map[string]string{
		"Analytics":          "6",
		"Commerce & Finance": "3",
		"Workspace & Team":   "5",
		"AI & Developer":     "6",
		"Desktop Chrome":     "2",
	})
	for _, group := range []struct{ nav, probe string }{
		{"nav-group-Workspace & Team", "nav-team-access"},
		{"nav-group-AI & Developer", "nav-ai-copilot-panel"},
		{"nav-group-Desktop Chrome", "nav-desktop-shell-inspector"},
	} {
		if err := tt.Click(group.nav); err != nil {
			t.Fatalf("expand %s: %v", group.nav, err)
		}
		waitGallery(t, tt, ins, func() bool {
			_, ok := tt.Find(group.probe)
			return ok
		}, "expanded "+group.nav)
	}
	for _, page := range blockPageChecks {
		openPageDirect(t, tt, ins, page.id, page.summary)
	}
	if tt.HasExactText("Progress: 0/22 Blocks implemented; this section is a navigation placeholder for a later slice.") {
		t.Fatalf("Blocks placeholder progress text should be gone")
	}

	// Key Block interactions.
	// KPI drilldown: period switching, card drilldown and segment drawer.
	openPageDirect(t, tt, ins, "kpi-drilldown", blockPageChecks[0].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Overview") && tt.HasExactText("Monthly recurring revenue") &&
			tt.HasExactText("€184.3k") && tt.HasExactText("2,418") && tt.HasExactText("118.5%") &&
			tt.HasExactText("1.9%") && tt.HasExactText("€76.4") && tt.HasExactText("22.3%")
	}, "KPI overview cards")
	if err := tt.Click("90 days"); err != nil {
		t.Fatalf("KPI range 90 days: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("+9.8%") && tt.HasExactText("+6.4%")
	}, "KPI 90-day deltas")
	if err := tt.Click("30 days"); err != nil {
		t.Fatalf("KPI range 30 days: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("+3.3%") }, "KPI 30-day delta restored")
	if err := tt.Click("Monthly recurring revenue"); err != nil {
		t.Fatalf("KPI card drilldown: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Back to overview") && tt.HasExactText("Monthly recurring revenue · 30 days") &&
			tt.HasExactText("KPI segment breakdown") && tt.HasExactText("North America")
	}, "KPI drilldown detail")
	if err := tt.Click("Compare"); err != nil {
		t.Fatalf("KPI Compare toggle: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Prior 30 days: €178.4k") &&
			tt.HasExactText("Monthly recurring revenue · Period comparison")
	}, "KPI compare overlay")
	clickKpiCell(t, tt, "Segment: North America")
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessNamed("Inspect segment")
		return ok && !info.Disabled
	}, "KPI segment selected")
	if err := tt.Click("Inspect segment"); err != nil {
		t.Fatalf("KPI inspect segment: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Segment detail drawer")
		return ok && tt.HasExactText("Segment breakdown") &&
			tt.HasExactText("Monthly recurring revenue · North America") &&
			tt.HasExactText("46.9%") && tt.HasExactText("1. Northstar Labs")
	}, "KPI segment drawer")
	closeKpiDrawer(t, tt, ins)
	if err := tt.Click("Back to overview"); err != nil {
		t.Fatalf("back to KPI overview: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Overview") && tt.HasExactText("Logo churn")
	}, "KPI overview restored")

	// Plan & billing dialog flow.
	openPageDirect(t, tt, ins, "plan-billing", blockPageChecks[6].summary)
	if err := tt.Click("Change plan"); err != nil {
		t.Fatalf("open plan dialog: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Change plan")
		return ok
	}, "plan dialog open")
	if err := tt.Click("Starter · $19 / seat"); err != nil {
		t.Fatalf("pick Starter plan: %v", err)
	}
	if err := tt.Click("Apply plan"); err != nil {
		t.Fatalf("apply plan: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("15 USD / seat / month") && tt.HasText("For small teams getting started")
	}, "plan applied")

	// Notification matrix checkbox updates count.
	openPageDirect(t, tt, ins, "notification-matrix", blockPageChecks[12].summary)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("9 channels on") }, "notification matrix initial count")
	if err := tt.Click("Weekly digest via Push"); err != nil {
		t.Fatalf("toggle notification cell: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("10 channels on") }, "notification matrix count updated")

	// Release readiness gating and publish.
	openPageDirect(t, tt, ins, "release-readiness", blockPageChecks[13].summary)
	if err := tt.Click("Migration tested"); err != nil {
		t.Fatalf("check migration: %v", err)
	}
	if err := tt.Click("Rollback plan posted"); err != nil {
		t.Fatalf("check rollback: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("4 / 4 ready")
	}, "release checklist complete")
	if err := tt.Click("Publish release"); err != nil {
		t.Fatalf("publish release: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Release v2.8 marked ready to ship")
	}, "release published")

	// AI Copilot suggestion appends deterministic reply.
	openPageDirect(t, tt, ins, "ai-copilot-panel", blockPageChecks[14].summary)
	if err := tt.Click("suggestion-Summarize this week's deploys"); err != nil {
		t.Fatalf("copilot suggestion: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Staging saw 6 deploys this week")
	}, "copilot reply appended")

	// Deployments filter and log selection.
	openPageDirect(t, tt, ins, "deployments-logs", blockPageChecks[15].summary)
	if err := tt.Click("Failed"); err != nil {
		t.Fatalf("failed deployments filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, failed := tt.Find("deployment-v2.7.9")
		_, ready := tt.Find("deployment-v2.8.1")
		return failed && !ready
	}, "failed deployments filtered")
	if err := tt.Click("deployment-v2.7.9"); err != nil {
		t.Fatalf("select failed deployment: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Inspecting v2.7.9 on Production") && tt.HasText("billing.spec.ts failed")
	}, "failed deployment logs")

	// API keys reveal and create.
	openPageDirect(t, tt, ins, "api-keys-webhooks", blockPageChecks[16].summary)
	if err := tt.Click("Reveal Production ingest"); err != nil {
		t.Fatalf("reveal api key: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("sk_live_7f2a9c41d8e2b6") && tt.HasExactText("Secret revealed")
	}, "api key revealed")
	if err := tt.Click("Create API key"); err != nil {
		t.Fatalf("create api key: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("New integration key") && tt.HasExactText("New API key created and revealed")
	}, "api key created")

	// Code review decision.
	openPageDirect(t, tt, ins, "code-review-panel", blockPageChecks[19].summary)
	if err := tt.Click("Approve pull request"); err != nil {
		t.Fatalf("approve pr: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Status: Approved") }, "pr approved")

	// Command palette run command appends notification.
	openPageDirect(t, tt, ins, "command-notifications", blockPageChecks[21].summary)
	if err := tt.Click("Run command"); err != nil {
		t.Fatalf("run command: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Ran: Open deployments") && tt.HasExactText("3 notices")
	}, "command ran")

	// Screens: all 12 pages render real compositions.
	if err := tt.Click("tab-Screens"); err != nil {
		t.Fatalf("Click tab-Screens: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-metrics-dashboard")
		return ok && tt.HasExactText(screenPageChecks[0].summary)
	}, "Screens dataset selected")
	checkGroups(t, tt, map[string]string{
		"Dashboards":          "2",
		"Projects":            "3",
		"Calendars":           "1",
		"Inbox & Support":     "2",
		"People & Operations": "1",
		"Workspace & AI":      "2",
		"Commerce":            "1",
	})
	for _, page := range screenPageChecks {
		openPageDirect(t, tt, ins, page.id, page.summary)
	}

	// Metrics dashboard period switching.
	openPageDirect(t, tt, ins, "metrics-dashboard", screenPageChecks[0].summary)
	if err := tt.Click("30d"); err != nil {
		t.Fatalf("dashboard period 30d: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("86,420") && tt.HasExactText("64.2M")
	}, "dashboard period updates")

	// Market terminal symbol switch and simulated order.
	openPageDirect(t, tt, ins, "market-terminal", screenPageChecks[1].summary)
	if err := tt.Click("symbol-AAPL"); err != nil {
		t.Fatalf("select AAPL: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("AAPL · Apple Inc")
	}, "market symbol detail")
	if err := tt.Click("Simulate buy order"); err != nil {
		t.Fatalf("simulate buy: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Bought 25 shares of AAPL")
	}, "simulated order confirmed")

	// Kanban card move and add task.
	openPageDirect(t, tt, ins, "kanban-board", screenPageChecks[2].summary)
	if err := tt.Click("task-Draft launch checklist"); err != nil {
		t.Fatalf("move kanban card: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Moved") && tt.HasText("Draft launch checklist") && tt.HasText("In progress")
	}, "kanban card moved")
	if err := tt.Click("Add task"); err != nil {
		t.Fatalf("add kanban task: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Review empty states")
	}, "kanban task added")

	// Project overview tabs and checklist.
	openPageDirect(t, tt, ins, "project-overview", screenPageChecks[3].summary)
	if err := tt.Click("Milestones"); err != nil {
		t.Fatalf("open milestones tab: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("Beta rollout")
		return ok
	}, "project milestones panel")
	if err := tt.Click("Beta rollout"); err != nil {
		t.Fatalf("toggle milestone: %v", err)
	}
	if err := tt.Click("Activity"); err != nil {
		t.Fatalf("open activity tab: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Priya Nair") && tt.HasText("moved Dashboard rebuild")
	}, "project activity panel")

	// Gantt selection and progress advancement.
	openPageDirect(t, tt, ins, "gantt-timeline", screenPageChecks[4].summary)
	if err := tt.Click("gantt-API groundwork"); err != nil {
		t.Fatalf("select gantt task: %v", err)
	}
	if err := tt.Click("Advance task progress"); err != nil {
		t.Fatalf("advance gantt task: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("API groundwork advanced to 100% complete")
	}, "gantt progress advanced")

	// Week calendar event selection and week navigation.
	openPageDirect(t, tt, ins, "week-calendar", screenPageChecks[5].summary)
	if err := tt.Click("calendar-Pairing session"); err != nil {
		t.Fatalf("select calendar event: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Pair on kanban drag interactions") && tt.HasText("Thu · 13:00")
	}, "calendar event detail")
	if err := tt.Click("Next week"); err != nil {
		t.Fatalf("next calendar week: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("+1 week") }, "calendar week advanced")

	// Inbox triage unread clearing and reply.
	openPageDirect(t, tt, ins, "inbox-triage", screenPageChecks[6].summary)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("2 unread") }, "inbox initial unread")
	if err := tt.Click("thread-Jonas Weber"); err != nil {
		t.Fatalf("open inbox thread: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("1 unread") && tt.HasText("Review feedback on PR #482")
	}, "inbox thread opened")
	if err := tt.Focus("Reply to thread"); err != nil {
		t.Fatalf("focus reply: %v", err)
	}
	tt.Type("Thanks, adding fallback test.")
	if err := tt.Click("Send reply"); err != nil {
		t.Fatalf("send reply: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Reply sent") && tt.HasText("Thanks, adding fallback test.")
	}, "inbox reply sent")

	// Help center search, selection and feedback.
	openPageDirect(t, tt, ins, "help-center", screenPageChecks[7].summary)
	if err := tt.Focus("Search help articles"); err != nil {
		t.Fatalf("focus help search: %v", err)
	}
	tt.Type("webhook")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("article-Verify webhook signatures")
		return ok
	}, "help search filtered")
	if err := tt.Click("article-Verify webhook signatures"); err != nil {
		t.Fatalf("open help article: %v", err)
	}
	if err := tt.Click("Helpful yes"); err != nil {
		t.Fatalf("helpful feedback: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Compute an HMAC") && tt.HasText("marked as helpful")
	}, "help article feedback")

	// Team directory search and message action.
	openPageDirect(t, tt, ins, "team-directory", screenPageChecks[8].summary)
	if err := tt.Focus("Search team directory"); err != nil {
		t.Fatalf("focus team search: %v", err)
	}
	tt.Type("Tokyo")
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("person-Kenji Sato")
		return ok
	}, "team search filtered")
	if err := tt.Click("person-Kenji Sato"); err != nil {
		t.Fatalf("select person: %v", err)
	}
	if err := tt.Click("Message teammate"); err != nil {
		t.Fatalf("message teammate: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Message composer opened for Kenji Sato")
	}, "team message action")

	// AI workbench send message.
	openPageDirect(t, tt, ins, "ai-workbench", screenPageChecks[9].summary)
	if err := tt.Focus("Workbench message"); err != nil {
		t.Fatalf("focus workbench message: %v", err)
	}
	tt.Type("milestone")
	if err := tt.Click("Send workbench message"); err != nil {
		t.Fatalf("send workbench message: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("I would keep Dashboard rebuild in review")
	}, "workbench response appended")

	// Desktop settings section navigation.
	openPageDirect(t, tt, ins, "desktop-settings", screenPageChecks[10].summary)
	if err := tt.Click("settings-Appearance"); err != nil {
		t.Fatalf("settings appearance: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Accent color") && tt.HasText("Interface scale")
	}, "settings appearance panel")
	if err := tt.Click("settings-Shortcuts"); err != nil {
		t.Fatalf("settings shortcuts: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Open command palette") && tt.HasText("Toggle preview panel")
	}, "settings shortcuts panel")

	// Invoice studio add line item and export.
	openPageDirect(t, tt, ins, "invoice-studio", screenPageChecks[11].summary)
	if err := tt.Click("Add invoice line item"); err != nil {
		t.Fatalf("add invoice item: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Support retainer") && tt.HasExactText("$6,048")
	}, "invoice item added and totals updated")
	if err := tt.Click("Download invoice PDF"); err != nil {
		t.Fatalf("download invoice: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Exported invoice #INV-2048 as PDF and marked Sent")
	}, "invoice exported")

	// Responsive check: a block and a screen page reflow at phone width.
	tt.Resize(360, 640)
	waitGallery(t, tt, ins, func() bool {
		_, nav := tt.Find("gallery-nav")
		return !nav
	}, "phone width compact drawer")
	openMobileScreenPage(t, tt, ins, "metrics-dashboard", screenPageChecks[0].summary)
	assertHorizontallyInside(t, tt, "page-content", 360)
	assertHorizontallyInside(t, tt, "preview-card", 360)
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error after blocks/screens test: %v", err)
	}
}

func openMobileScreenPage(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, pageID, marker string) {
	t.Helper()
	if err := tt.Click("Toggle sidebar"); err != nil {
		t.Fatalf("open mobile drawer: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, drawer := tt.Find("sidebar-drawer")
		return drawer
	}, "mobile drawer open for page "+pageID)
	if err := tt.Click("nav-" + pageID); err != nil {
		t.Fatalf("click mobile nav-%s: %v", pageID, err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, drawer := tt.Find("sidebar-drawer")
		return !drawer && tt.HasExactText(marker)
	}, "mobile page "+pageID)
}
