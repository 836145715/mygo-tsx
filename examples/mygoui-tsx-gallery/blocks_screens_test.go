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
	{"kpi-drilldown", "Drill into workspace KPIs across time ranges with metric selection and breakdown bars."},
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
	{"metrics-dashboard", "Product analytics app with site sidebar, clickable KPI cards, baseline comparison chart, and breakdown tabs."},
	{"market-terminal", "Brokerage trading desk where the watchlist switches tickers, updating the dual-series chart and live order ticket."},
	{"kanban-board", "Issue tracker with project navigation, live search and priority filters, column movement, and a New issue dialog."},
	{"project-overview", "Project workspace combining live milestone completion, interactive task checkboxes, Timeline, and team roster."},
	{"gantt-timeline", "Project roadmap application with horizontal GPU FadeEdges timeline, zoom scale switcher, Timeline/List toggle, and task schedule Drawer."},
	{"week-calendar", "Desktop scheduling workspace with mini Calendar picker, calendar layer toggles, 5-day time grid, RSVP drawer, and event creation dialog."},
	{"inbox-triage", "Three-pane customer triage workspace with unread/starred/archived queues, channel filters, ChatThread reply/note modes, and Undo archive."},
	{"help-center", "Knowledge base studio with instant article search, category filtering, MarkdownView reader, inline editor, and helpfulness voting."},
	{"team-directory", "Organization directory with office timezone and department filters, Cards/Table toggle, member profile Drawer, and Invite dialog."},
	{"ai-workbench", "Three-pane AI engineering studio with per-thread Sessions, Two-Lane AIChatThread, code artifacts, and real Tool trace / Token budget."},
	{"desktop-settings", "Native desktop preferences app with searchable categories, ShortcutRecorder bindings, TagInput, and Save bar."},
	{"invoice-studio", "Interactive billing studio with editable line items, currency and tax-rate controls, live WYSIWYG invoice preview, and payment recording."},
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
		return tt.HasExactText("mygoui-tsx Gallery") && tt.HasExactText("saved: no")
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
	// KPI drilldown: range and metric selection.
	openPageDirect(t, tt, ins, "kpi-drilldown", blockPageChecks[0].summary)
	if err := tt.Click("90d"); err != nil {
		t.Fatalf("KPI range 90d: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("16.8k") && tt.HasExactText("+18.3% vs prior quarter")
	}, "KPI range updates")
	if err := tt.Click("Churn risk accounts"); err != nil {
		t.Fatalf("KPI metric row: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("84 · target 61%")
	}, "KPI metric detail")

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

	// Screens: all 12 pages render real compositions using the reference app shells.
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

	// Sanity interactions are exercised in depth by screens_parity_test.go.
	openPageDirect(t, tt, ins, "metrics-dashboard", screenPageChecks[0].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("halden.io") && tt.HasExactText("Visitors") && tt.HasExactText("55,333")
	}, "metrics dashboard content")

	openPageDirect(t, tt, ins, "invoice-studio", screenPageChecks[11].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("INV-2026-104") && tt.HasExactText("Invoice editor")
	}, "invoice studio content")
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
