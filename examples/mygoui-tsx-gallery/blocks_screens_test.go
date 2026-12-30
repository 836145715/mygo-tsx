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
	{"uptime-status", "Service availability matrix with 30-day clickable status bars, day-level incident inspection, and expandable incident timeline."},
	{"metric-explorer", "Interactive telemetry workspace switching between metrics, Line/Bar visualizations, time ranges, and sortable bucket rows."},
	{"account-health", "Customer health distribution DonutChart, threshold UsageMeters, and FilterToolbar-driven DataTable with quick playbooks."},
	{"cohort-retention", "Interactive weekly retention heatmap with segment switching, curve view toggle, and cell-level retained count breakdown."},
	{"usage-forecast", "Metered billing spend forecast with interactive budget cap slider, growth scenarios, overage date prediction, and alert testing."},
	{"plan-billing", "Monthly/Annual AnimatedCounter pricing cards, quota UsageMeters, and recent invoices DataTable."},
	{"revenue-waterfall", "Quarterly MRR bridge with net new inflows, contraction/churn BarChart, and unit-economics PropertyList."},
	{"pricing-calculator", "Interactive seat and event-volume sliders, add-on switches, live AnimatedCounter tier pricing, and quote confirmation dialog."},
	{"team-access", "Searchable member directory with inline role Select, Popconfirm removal, and Invite member Dialog."},
	{"workspace-settings", "Form-validated SettingsSection cards with TagInput domains, switches, and dirty-state ConfirmMorph save bar."},
	{"auth-onboarding", "Three-step authentication and workspace setup wizard featuring inline validation and 6-digit OTPInput."},
	{"notification-matrix", "Event-by-channel permission grid with bulk column toggles, per-row muting, and dirty-state save bar with Undo."},
	{"release-readiness", "Pre-flight deployment checklist with gate status badges, blocker inspection, re-run remediation, and guarded ship dialog."},
	{"ai-copilot-panel", "Model and mode switcher, starter prompt chips, Two-Lane AIChatThread with tool approval gates, and DiffViewer + CodeBlock context."},
	{"deployments-logs", "Environment deployment cards with Snippet commit refs, ConfirmMorph rollbacks, LogViewer, and DiffViewer tabs."},
	{"api-keys-webhooks", "Masked token list with CopyButton and Popconfirm revocation, scoped Create key Dialog, and webhook toggles."},
	{"prompt-studio", "Interactive prompt template editor with model/temperature controls, variable interpolation, v1/v2 DiffViewer, and UseChat streaming output."},
	{"env-secrets-manager", "Scoped Dev/Staging/Prod secret table with masked reveal, clipboard copy, Undo delete, and bulk .env paste importer."},
	{"code-review-panel", "Multi-file PR review panel with file tabs, Unified/Split DiffViewer, inline comment replies, thread resolution, and approval gate."},
	{"desktop-shell-inspector", "Embedded Scaffold + TitleBar shell with Sidebar, SplitPane DataTable, live-linked PropertyList inspector, and StatusBar."},
	{"command-notifications", "Desktop Toolbar with ButtonGroup, live ShortcutRecorder, NotificationCenter inbox, and semantic ToastStack triggers."},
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

	// Plan & billing: switch plan and validate billing details dialog.
	openPageDirect(t, tt, ins, "plan-billing", blockPageChecks[6].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Subscription & quotas") && tt.HasExactText("$63") && tt.HasExactText("Team active")
	}, "plan billing initial state")
	if err := tt.Click("Select Starter"); err != nil {
		t.Fatalf("select Starter plan: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Starter active") && tt.HasText("Switched workspace plan to Starter")
	}, "plan applied")
	if err := tt.Click("Billing details"); err != nil {
		t.Fatalf("open billing dialog: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Billing details dialog")
		return ok
	}, "billing dialog open")
	if err := tt.Click("Save billing"); err != nil {
		t.Fatalf("save billing: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Updated billing details") }, "billing saved")

	// Notification matrix: toggle a cell, dirty state, reset and save with Undo.
	openPageDirect(t, tt, ins, "notification-matrix", blockPageChecks[12].summary)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Notification preferences synced") }, "notification matrix clean")
	if err := tt.Click("Weekly summary digest channel 1"); err != nil {
		t.Fatalf("toggle notification cell: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Pending matrix updates") }, "notification matrix dirty")
	if err := tt.Click("Reset defaults"); err != nil {
		t.Fatalf("reset defaults: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Notification preferences synced") }, "notification matrix reset")
	if err := tt.Click("Mute non-critical"); err != nil {
		t.Fatalf("mute non-critical: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Pending matrix updates") }, "notification matrix pending")
	if err := tt.Click("Save changes"); err != nil {
		t.Fatalf("save matrix: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Notification preferences saved") && tt.HasExactText("Undo")
	}, "notification matrix saved")
	if err := tt.Click("Undo"); err != nil {
		t.Fatalf("undo save: %v", err)
	}

	// Release readiness gates, re-run remediation and ship dialog.
	openPageDirect(t, tt, ins, "release-readiness", blockPageChecks[13].summary)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Blocked (2)") }, "release initial blockers")
	if err := tt.Click("Re-run"); err != nil {
		t.Fatalf("re-run failed gate: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Verified green on re-run") && tt.HasExactText("Blocked (1)")
	}, "release gate re-run passed")
	if err := tt.Click("Approve"); err != nil {
		t.Fatalf("approve pending gate: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Ship release") }, "release ready to ship")
	if err := tt.Click("Ship release"); err != nil {
		t.Fatalf("ship release: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Ship release confirmation")
		return ok
	}, "ship dialog open")
	if err := tt.Click("Confirm & ship"); err != nil {
		t.Fatalf("confirm ship: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Shipped v0.6.0-rc2 to production") && tt.HasExactText("Shipped")
	}, "release shipped")

	// AI Copilot: prompt chip, patch approval flow and artifact update.
	openPageDirect(t, tt, ins, "ai-copilot-panel", blockPageChecks[14].summary)
	if err := tt.Click("Summarize diff"); err != nil {
		t.Fatalf("copilot prompt chip: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Summarized 2 modified files")
	}, "copilot reply appended")
	if err := tt.Click("Patch"); err != nil {
		t.Fatalf("switch copilot mode: %v", err)
	}
	tt.Frame()
	if err := tt.Click("Explain latency spike"); err != nil {
		t.Fatalf("copilot patch prompt: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Needs approval") && tt.HasExactText("propose_patch") && tt.HasExactText("Approval required")
	}, "copilot patch awaiting approval")
	if err := tt.Click("Apply patch"); err != nil {
		t.Fatalf("apply patch: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Applied") && tt.HasText("Applied patch to health.go") && tt.HasText("Applied bounded 50ms probe timeout")
	}, "copilot patch applied")

	// Deployments: select canary, inspect config diff, emit log, rollback and redeploy.
	openPageDirect(t, tt, ins, "deployments-logs", blockPageChecks[15].summary)
	if err := tt.Click("Inspect canary"); err != nil {
		t.Fatalf("select canary deployment: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("replica #3 exceeded") }, "canary logs filtered")
	if err := tt.Click("Config diff"); err != nil {
		t.Fatalf("open config diff tab: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("canary_weight") }, "canary config diff")
	if err := tt.Click("Emit log event"); err != nil {
		t.Fatalf("emit log event: %v", err)
	}
	if err := tt.Click("Rollback"); err != nil {
		t.Fatalf("arm rollback: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Revert") }, "rollback armed")
	if err := tt.Click("Revert"); err != nil {
		t.Fatalf("confirm rollback: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Rolled back deployment prod-us-east") && tt.HasExactText("Rolled back")
	}, "deployment rolled back")
	if err := tt.Click("Redeploy"); err != nil {
		t.Fatalf("redeploy environment: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Redeployed prod-us-east") }, "deployment redeployed")

	// API keys: reveal, rotate, create with scope validation.
	openPageDirect(t, tt, ins, "api-keys-webhooks", blockPageChecks[16].summary)
	if err := tt.Click("Reveal"); err != nil {
		t.Fatalf("reveal api key: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("mgo_live_91f0c3a2b8f2a") }, "api key revealed")
	if err := tt.Click("Create key"); err != nil {
		t.Fatalf("open create key dialog: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Create API key dialog")
		return ok
	}, "create key dialog open")
	if err := tt.Click("Key label"); err != nil {
		t.Fatalf("focus key label: %v", err)
	}
	tt.Type("Staging Worker")
	if err := tt.Click("Generate key"); err != nil {
		t.Fatalf("generate key: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Created API key Staging Worker") && tt.HasText("One-time key secret generated")
	}, "api key created")

	// Prompt studio: switch versions, edit variables and stream output.
	openPageDirect(t, tt, ins, "prompt-studio", blockPageChecks[17].summary)
	if err := tt.Click("v1 (Prod)"); err != nil {
		t.Fatalf("select v1 prompt: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("v1 System prompt (Production)") }, "v1 system prompt")
	if err := tt.Click("Diff"); err != nil {
		t.Fatalf("select diff view: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("--- a/system_prompt.txt") || tt.HasText("You are a concise incident responder")
	}, "prompt diff view")
	if err := tt.Click("Run prompt"); err != nil {
		t.Fatalf("run prompt: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("[Hydrogen 4 · temp=0.3 · max=1024]") && tt.HasText("checkout p95 spike")
	}, "prompt streamed output")

	// Environment variables: filter, reveal, add and import.
	openPageDirect(t, tt, ins, "env-secrets-manager", blockPageChecks[18].summary)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Production") && tt.HasExactText("JWT_SIGNING_KEY") }, "env default scope")
	if err := tt.Click("Filter variables"); err != nil {
		t.Fatalf("focus variable filter: %v", err)
	}
	tt.Type("STRIPE")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("STRIPE_KEY") && !tt.HasExactText("JWT_SIGNING_KEY")
	}, "env filter applied")
	if err := tt.Click("Add variable"); err != nil {
		t.Fatalf("open add variable dialog: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Add environment variable dialog")
		return ok
	}, "add variable dialog open")
	if err := tt.Click("Save variable"); err != nil {
		t.Fatalf("validate empty add variable: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Enter a valid UPPER_SNAKE_CASE key.") }, "add variable validation")
	if err := tt.Click("Cancel"); err != nil {
		t.Fatalf("cancel add variable: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.AccessByRole(ui.RoleDialog, "Add environment variable dialog")
		return !ok
	}, "add variable dialog closed")
	if err := tt.Click("Import .env"); err != nil {
		t.Fatalf("open import dialog: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Preview: 3 valid keys · 0 duplicates · 0 invalid lines") }, "dotenv preview")
	if err := tt.Click("Import into environment"); err != nil {
		t.Fatalf("import .env: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Imported 3 keys into Production") }, "dotenv imported")

	// Code review: resolve threads then approve PR.
	openPageDirect(t, tt, ins, "code-review-panel", blockPageChecks[19].summary)
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("2 open threads") }, "code review open threads")
	if err := tt.Click("Resolve"); err != nil {
		t.Fatalf("resolve thread: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("1 open threads") }, "code review thread resolved")
	if err := tt.Click("router_test.go (+5/-0)"); err != nil {
		t.Fatalf("select router_test file: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Add a canceled-context assertion") }, "router_test thread shown")
	if err := tt.Click("Resolve"); err != nil {
		t.Fatalf("resolve second thread: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("All threads resolved") }, "all threads resolved")
	if err := tt.Click("Approve PR"); err != nil {
		t.Fatalf("approve PR: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Approved") && tt.HasText("Approved PR #418")
	}, "pr approved")

	// Desktop shell: switch sections, drain node and view metrics.
	openPageDirect(t, tt, ins, "desktop-shell-inspector", blockPageChecks[20].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Cluster Studio") && tt.HasText("api-prod-01") && tt.HasText("Inspector")
	}, "desktop shell nodes")
	if err := tt.Click("Drain node"); err != nil {
		t.Fatalf("drain node: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Draining api-prod-01") && tt.HasExactText("Draining")
	}, "node drained")
	if err := tt.Click("Overview"); err != nil {
		t.Fatalf("open overview section: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Fleet CPU") && tt.HasText("48.2%") }, "overview section")
	if err := tt.Click("Metrics"); err != nil {
		t.Fatalf("open metrics section: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Cluster utilization") }, "metrics section")
	if err := tt.Click("Security"); err != nil {
		t.Fatalf("open security section: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Cluster security controls") }, "security section")

	// Command & notifications: push, filter, mark read, toast and sync.
	openPageDirect(t, tt, ins, "command-notifications", blockPageChecks[21].summary)
	if err := tt.Click("Push notification"); err != nil {
		t.Fatalf("push notification: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Build #145 completed") }, "notification pushed")
	if err := tt.Click("Mark all read"); err != nil {
		t.Fatalf("mark all read: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("0") }, "notifications read")
	if err := tt.Click("Info toast"); err != nil {
		t.Fatalf("info toast: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Indexing workspace symbols") && tt.HasText("Background worker active")
	}, "info toast shown")
	if err := tt.Click("Sync"); err != nil {
		t.Fatalf("sync toolbar action: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Synchronized Workspace ready") }, "sync toast")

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
