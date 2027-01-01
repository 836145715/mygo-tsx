package main

import (
	"testing"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// clickScreenControl clicks the screen-owned control named name, skipping
// gallery shell controls that share the same accessible name (for example the
// shell Appearance action vs. the Desktop Settings Appearance category).
func clickScreenControl(t *testing.T, tt *ui.Tester, ins *mygotsx.Instance, name string) {
	t.Helper()
	all := tt.AccessAll()
	byID := make(map[uint64]ui.AccessInfo, len(all))
	for _, info := range all {
		byID[info.ID] = info
	}
	insideScreen := func(info ui.AccessInfo) bool {
		for p := info.ParentID; p != 0; p = byID[p].ParentID {
			switch byID[p].Name {
			case "Screen application", "Sidebar navigation", "Preferences sidebar":
				return true
			}
		}
		return false
	}
	best := ui.AccessInfo{}
	found := false
	for _, info := range all {
		if info.Name != name || info.Bounds.W == 0 || info.Bounds.H == 0 || !insideScreen(info) {
			continue
		}
		if !found || info.Bounds.Y > best.Bounds.Y {
			best = info
			found = true
		}
	}
	if !found {
		t.Fatalf("screen control %q missing; all=%v", name, tt.AccessAll())
	}
	tt.ClickAt(best.Bounds.Center())
	tt.Frame()
	if err := ins.Err(); err != nil {
		t.Fatalf("click screen control %q: %v", name, err)
	}
}

// TestScreensReferenceParity exercises all 12 Screens against the mygoui
// v0.6.0 reference content, shells, dialogs/drawers and key interactions.
func TestScreensReferenceParity(t *testing.T) {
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
	}, "screens parity gallery mount")
	if err := tt.Click("tab-Screens"); err != nil {
		t.Fatalf("tab-Screens: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("nav-metrics-dashboard")
		return ok && tt.HasExactText(screenPageChecks[0].summary)
	}, "Screens dataset")

	// 1. Metrics dashboard (halden.io).
	openPageDirect(t, tt, ins, "metrics-dashboard", screenPageChecks[0].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("halden.io") && tt.HasExactText("Visitors") &&
			tt.HasExactText("55,333") && tt.HasExactText("Chloe Nguyen") &&
			tt.HasExactText("Online now · 142") && tt.HasExactText("Top pages")
	}, "metrics dashboard reference content")
	saveGalleryPng(t, tt, "screen-metrics-dashboard.png")
	if err := tt.Click("90d"); err != nil {
		t.Fatalf("metrics 90d: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("148,920") && tt.HasExactText("432,140")
	}, "metrics period values")
	if err := tt.Click("Metric Page views"); err != nil {
		t.Fatalf("metrics kpi card: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Page views · 90d")
	}, "metrics chart metric switch")
	if err := tt.Click("Export"); err != nil {
		t.Fatalf("metrics export: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Export analytics report") && tt.HasExactText("Choose an export format for the active metric and timeframe.")
	}, "metrics export dialog")
	if err := tt.Click("Copy export"); err != nil {
		t.Fatalf("metrics copy export: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Copied CSV analytics export") }, "metrics export toast")
	if err := tt.Click("Goals"); err != nil {
		t.Fatalf("metrics goals nav: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Conversion goals") && tt.HasExactText("Paid checkout") }, "metrics goals view")
	if err := tt.Click("New goal"); err != nil {
		t.Fatalf("metrics new goal: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Create conversion goal") }, "metrics goal dialog")
	if err := tt.Click("Goal name"); err != nil {
		t.Fatalf("focus goal name: %v", err)
	}
	tt.Type("Invite sent")
	if err := tt.Click("Add goal"); err != nil {
		t.Fatalf("metrics add goal: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Invite sent") && !tt.HasExactText("Create conversion goal")
	}, "metrics goal added")
	tt.Frame()

	// 2. Market terminal (Individual).
	openPageDirect(t, tt, ins, "market-terminal", screenPageChecks[1].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Individual") && tt.HasExactText("NASDAQ · Market open") &&
			tt.HasExactText("Ava Mitchell") && tt.HasExactText("Trade NVDA")
	}, "market terminal content")
	saveGalleryPng(t, tt, "screen-market-terminal.png")
	if err := tt.Click("AAPL"); err != nil {
		t.Fatalf("market watchlist AAPL: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("AAPL · Apple Inc.") && tt.HasExactText("$268.14")
	}, "market symbol switch")
	if err := tt.Click("Buy 10 AAPL"); err != nil {
		t.Fatalf("market place order: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Buy 10 AAPL (Market @ $268.14 · Filled)")
	}, "market order toast")
	if err := tt.Click("Orders"); err != nil {
		t.Fatalf("market orders nav: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Orders & executions") && tt.HasExactText("ord-1")
	}, "market orders page")
	if err := tt.Click("Fill ord-1"); err != nil {
		t.Fatalf("market fill order: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Filled Sell 4 MSFT @ $545.00") }, "market fill toast")
	if err := tt.Click("Positions"); err != nil {
		t.Fatalf("market positions nav: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Total equity") && tt.HasExactText("Buying power")
	}, "market positions page")

	// 3. Kanban board (Larkspur).
	openPageDirect(t, tt, ins, "kanban-board", screenPageChecks[2].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Larkspur") && tt.HasExactText("Backlog") && tt.HasExactText("Todo") &&
			tt.HasExactText("In progress") && tt.HasExactText("In review") &&
			tt.HasText("CHK-221") && tt.HasExactText("Checkout v3")
	}, "kanban board content")
	saveGalleryPng(t, tt, "screen-kanban-board.png")
	{
		cardRect, okCard := tt.Find("CHK-221 Save cards for later with network tokens")
		laneRect, okLane := tt.Find("Kanban column Todo")
		if !okCard || !okLane {
			t.Fatalf("kanban drag targets missing card=%v lane=%v", okCard, okLane)
		}
		tt.Drag(cardRect.Center(), laneRect.Center())
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("Moved CHK-221 to Todo") && tt.HasText("CHK-221 Save cards for later with network tokens")
		}, "kanban drag moved card")
		saveGalleryPng(t, tt, "screen-kanban-board-dragged.png")
	}
	if err := tt.Click("CHK-221 Save cards for later with network tokens"); err != nil {
		t.Fatalf("kanban card open: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Issue details") && tt.HasText("Integrate Visa/MC network token provisioning with vault rotation.")
	}, "kanban issue drawer")
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Kanban issue drawer")
		return ok && info.Bounds.W >= 380 && info.Bounds.X >= 0 && info.Bounds.X+info.Bounds.W <= 1280
	}, "kanban issue drawer settled")
	if err := tt.Click("Apply title & notes"); err != nil {
		t.Fatalf("kanban apply: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Updated CHK-221") }, "kanban update toast")
	if err := tt.Click("Delete issue"); err != nil {
		t.Fatalf("kanban delete: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Deleted CHK-221") }, "kanban delete toast")
	if err := tt.Click("Undo"); err != nil {
		t.Fatalf("kanban undo delete: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("CHK-221") && tt.HasText("Save cards for later with network tokens")
	}, "kanban deleted card restored")
	if err := tt.Click("New issue"); err != nil {
		t.Fatalf("kanban new issue: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Create issue") }, "kanban create dialog")
	if err := tt.Click("Issue title"); err != nil {
		t.Fatalf("focus issue title: %v", err)
	}
	tt.Type("Test parity issue")
	if err := tt.Click("Create issue"); err != nil {
		t.Fatalf("kanban create issue: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Created CHK-225 in Todo") && tt.HasText("Test parity issue")
	}, "kanban issue created")
	if err := tt.Click("Share"); err != nil {
		t.Fatalf("kanban share: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Share board") && tt.HasExactText("Workspace members · Can edit")
	}, "kanban share dialog")
	if err := tt.Click("Copy board link"); err != nil {
		t.Fatalf("kanban copy link: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Copied board link") }, "kanban copy toast")

	// 4. Project overview (Tidewater).
	openPageDirect(t, tt, ins, "project-overview", screenPageChecks[3].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Tidewater") && tt.HasExactText("Checkout redesign") &&
			tt.HasExactText("Milestone tasks") && tt.HasExactText("Team") &&
			tt.HasExactText("Jasmine Brooks")
	}, "project overview content")
	saveGalleryPng(t, tt, "screen-project-overview.png")
	// Larger reference StatCards push the checklist lower in the 680px app frame; scroll the workspace body.
	clickBlockControl(t, tt, "Add Shop Pay & Link saved wallet autofill")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("3 / 5 completed") }, "project task toggle")
	if err := tt.Click("Activity"); err != nil {
		t.Fatalf("project activity tab: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Updated launch readiness checklist") && tt.HasText("Merged idempotency-v3 PR #418")
	}, "project activity tab content")
	if err := tt.Click("Share"); err != nil {
		t.Fatalf("project share: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Share project brief") && tt.HasExactText("Workspace read & comment")
	}, "project share dialog")
	if err := tt.Click("Copy project link"); err != nil {
		t.Fatalf("project copy link: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Copied Checkout redesign brief link") }, "project copy toast")
	if err := tt.Click("Mobile app 3.0"); err != nil {
		t.Fatalf("project mobile nav: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Native passkey onboarding") && tt.HasExactText("44 days")
	}, "project switch")

	// 5. Gantt timeline (Roadmap).
	openPageDirect(t, tt, ins, "gantt-timeline", screenPageChecks[4].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Roadmap") && tt.HasText("Express Apple Pay token bridge") &&
			tt.HasText("4 milestones") && tt.HasExactText("Avg completion")
	}, "gantt timeline content")
	saveGalleryPng(t, tt, "screen-gantt-timeline.png")
	if err := tt.Click("Inspect Express Apple Pay token bridge"); err != nil {
		t.Fatalf("gantt open task: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Task schedule") && tt.HasExactText("W1 – W3 (3w)") && tt.HasExactText("Maya Lin")
	}, "gantt task drawer")
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Task schedule drawer")
		return ok && info.Bounds.W >= 360 && info.Bounds.X >= 0 && info.Bounds.X+info.Bounds.W <= 1280
	}, "gantt task drawer settled")
	if err := tt.Click("Apply changes"); err != nil {
		t.Fatalf("gantt apply changes: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Updated Express Apple Pay token bridge") }, "gantt update toast")
	if err := tt.Click("New task"); err != nil {
		t.Fatalf("gantt new task: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("New roadmap task") }, "gantt new task dialog")
	if err := tt.Click("Task title"); err != nil {
		t.Fatalf("focus gantt title: %v", err)
	}
	tt.Type("Parity audit")
	if err := tt.Click("Add task"); err != nil {
		t.Fatalf("gantt add task: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Parity audit") && tt.HasText("5 milestones")
	}, "gantt task added")
	if err := tt.Click("iOS 4.2"); err != nil {
		t.Fatalf("gantt ios nav: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("SwiftUI sheet transition polish") }, "gantt project switch")

	// 6. Week calendar (Calendar).
	openPageDirect(t, tt, ins, "week-calendar", screenPageChecks[5].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Calendar") && tt.HasExactText("Oct 12–16") &&
			tt.HasExactText("Calendars") && tt.HasExactText("Architecture sync")
	}, "week calendar content")
	// The 5-day grid must fit the content column so Thu/Fri are not clipped.
	for _, day := range []string{"Mon", "Tue", "Wed", "Thu", "Fri"} {
		visible := false
		for _, info := range tt.AccessAll() {
			if info.Name == day && info.Bounds.W > 0 && info.Bounds.H > 0 {
				visible = true
				break
			}
		}
		if !visible {
			t.Fatalf("week calendar day %q clipped in current content width", day)
		}
	}
	saveGalleryPng(t, tt, "screen-week-calendar.png")
	if err := tt.Click("Next week"); err != nil {
		t.Fatalf("calendar next week: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Oct 19–23") }, "calendar next week range")
	{
		// The mini month calendar also has a Today button; click the screen
		// header's Today (topmost) rather than the sidebar calendar's.
		var top ui.AccessInfo
		found := false
		for _, info := range tt.AccessAll() {
			if info.Name != "Today" || info.Bounds.W == 0 || info.Bounds.H == 0 {
				continue
			}
			if !found || info.Bounds.Y < top.Bounds.Y {
				top = info
				found = true
			}
		}
		if !found {
			t.Fatalf("calendar today button missing; all=%v", tt.AccessAll())
		}
		tt.ClickAt(top.Bounds.Center())
		tt.Frame()
		if err := ins.Err(); err != nil {
			t.Fatalf("calendar today: %v", err)
		}
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Oct 12–16") }, "calendar today range")
	if err := tt.Click("Architecture sync"); err != nil {
		t.Fatalf("calendar open event: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Event details") && tt.HasExactText("Mon · 10:00 (60m)") && tt.HasExactText("Room 4B / Meet")
	}, "calendar event drawer")
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Calendar event details")
		return ok && info.Bounds.W >= 340 && info.Bounds.X >= 0 && info.Bounds.X+info.Bounds.W <= 1280
	}, "calendar event drawer settled")
	if err := tt.Click("Tentative"); err != nil {
		t.Fatalf("calendar rsvp tentative: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("60m · Tentative") }, "calendar rsvp updated")
	tt.Frame()
	if err := tt.Click("Delete event"); err != nil {
		t.Fatalf("calendar delete event: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Removed Architecture sync") }, "calendar delete toast")
	if err := tt.Click("Undo"); err != nil {
		t.Fatalf("calendar undo delete: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Architecture sync") }, "calendar event restored")
	if err := tt.Click("New event"); err != nil {
		t.Fatalf("calendar new event: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("New calendar event") }, "calendar event dialog")
	if err := tt.Click("Title"); err != nil {
		t.Fatalf("focus event title: %v", err)
	}
	tt.Type("Parity sync")
	if err := tt.Click("Create event"); err != nil {
		t.Fatalf("calendar create event: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Parity sync") && !tt.HasExactText("New calendar event")
	}, "calendar event created")
	tt.Frame()
	if err := tt.Click("Agenda"); err != nil {
		t.Fatalf("calendar agenda view: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Mon · 10:00 (60m) · Room 4B / Meet")
	}, "calendar agenda view")

	// 7. Inbox triage (Triage).
	openPageDirect(t, tt, ins, "inbox-triage", screenPageChecks[6].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Triage") && tt.HasExactText("Clara Lindqvist") &&
			tt.HasText("SSO metadata XML rotation failing on eu-west") &&
			tt.HasText("Nordic Freight (Enterprise)")
	}, "inbox triage content")
	saveGalleryPng(t, tt, "screen-inbox-triage.png")
	if err := tt.Click("Open Seat overage alert after adding CI bots"); err != nil {
		t.Fatalf("inbox open thread: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Kestrel Labs (Growth)") && tt.HasText("Do service accounts count toward billable seats")
	}, "inbox thread switched")
	if err := tt.Click("Mark unread"); err != nil {
		t.Fatalf("inbox mark unread: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Mark read") }, "inbox unread toggle")
	if err := tt.Click("Archive"); err != nil {
		t.Fatalf("inbox archive: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Updated Devon Brooks") && tt.HasText("Restore")
	}, "inbox archive toast")
	if err := tt.Click("Undo"); err != nil {
		t.Fatalf("inbox undo archive: %v", err)
	}
	// 8. Help center (Help Center).
	openPageDirect(t, tt, ins, "help-center", screenPageChecks[7].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Help Center") && tt.HasText("Quickstart: connect your first workspace") &&
			tt.HasText("API & webhooks") && tt.HasText("Getting started")
	}, "help center content")
	saveGalleryPng(t, tt, "screen-help-center.png")
	if err := tt.Click("Search help articles"); err != nil {
		t.Fatalf("focus help search: %v", err)
	}
	tt.Type("prorated")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("How prorated seat upgrades are calculated")
	}, "help search filtered")
	if err := tt.Click("How prorated seat upgrades are calculated"); err != nil {
		t.Fatalf("help open article: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Seats added mid-month are billed on a per-hour basis until the next invoice anchor date.")
	}, "help markdown article")
	if err := tt.Click("Helpful"); err != nil {
		t.Fatalf("help helpful: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("89 helpful") }, "help vote counted")
	if err := tt.Click("Edit"); err != nil {
		t.Fatalf("help edit mode: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		_, ok := tt.Find("Markdown article body")
		return tt.HasText("Markdown article body") && ok
	}, "help editor shown")
	if err := tt.Click("New article"); err != nil {
		t.Fatalf("help new article: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Create help article") }, "help new article dialog")
	if err := tt.Click("Article title"); err != nil {
		t.Fatalf("focus article title: %v", err)
	}
	tt.Type("Parity runbook")
	if err := tt.Click("Create draft"); err != nil {
		t.Fatalf("help create draft: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Parity runbook") && tt.HasText("New draft article.")
	}, "help draft created")

	// 9. Team directory (Directory).
	openPageDirect(t, tt, ins, "team-directory", screenPageChecks[8].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Directory") && tt.HasText("Maya Lin") && tt.HasText("Kenji Sato") &&
			tt.HasText("6 matching people")
	}, "team directory content")
	saveGalleryPng(t, tt, "screen-team-directory.png")
	if err := tt.Click("Search team"); err != nil {
		t.Fatalf("focus team search: %v", err)
	}
	tt.Type("Kenji")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("1 matching people") && tt.HasText("Kenji Sato")
	}, "team search filtered")
	if err := tt.Click("Profile Kenji Sato"); err != nil {
		t.Fatalf("team open profile: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Member profile") && tt.HasText("Tokyo (01:40 JST)") && tt.HasText("Site Reliability Lead")
	}, "team profile drawer")
	waitGallery(t, tt, ins, func() bool {
		info, ok := tt.AccessByRole(ui.RoleDialog, "Team member profile drawer")
		return ok && info.Bounds.W >= 340 && info.Bounds.X >= 0 && info.Bounds.X+info.Bounds.W <= 1280
	}, "team profile drawer settled")
	if err := tt.Click("Set Active"); err != nil {
		t.Fatalf("team set status: %v", err)
	}
	tt.Frame()
	if err := tt.Click("Close"); err != nil {
		t.Fatalf("team close profile: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("Member profile") }, "team profile closed")
	tt.Frame()
	if err := tt.Click("Invite member"); err != nil {
		t.Fatalf("team invite: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Invite team member") }, "team invite dialog")
	if err := tt.Click("Full name"); err != nil {
		t.Fatalf("focus invite name: %v", err)
	}
	tt.Type("Jordan Alvarez")
	if err := tt.Click("Send invite"); err != nil {
		t.Fatalf("team send invite: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Invited Jordan Alvarez to directory")
	}, "team invite toast")
	if err := tt.Click("Table"); err != nil {
		t.Fatalf("team table toggle: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Member") && tt.HasText("Role") && tt.HasText("Office") && tt.HasText("Status")
	}, "team table view")

	// 10. AI Workbench.
	openPageDirect(t, tt, ins, "ai-workbench", screenPageChecks[9].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("AI Workbench") && tt.HasText("Checkout latency trace") &&
			tt.HasText("trace_query") && tt.HasText("read_file") &&
			tt.HasExactText("Tool trace")
	}, "ai workbench content")
	saveGalleryPng(t, tt, "screen-ai-workbench.png")
	if err := tt.Click("Token budget"); err != nil {
		t.Fatalf("ai token budget tab: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Context window") && tt.HasText("Tool call budget") && tt.HasText("28400 / 14200")
	}, "ai token budget panel")
	if err := tt.Click("Tool trace"); err != nil {
		t.Fatalf("ai tool trace tab: %v", err)
	}
	if err := tt.Click("Message assistant"); err != nil {
		t.Fatalf("focus assistant message: %v", err)
	}
	tt.Type("Run benchmark")
	if err := tt.Click("Send"); err != nil {
		t.Fatalf("ai send: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("run_benchmark") && tt.HasText("Benchmark on pool_guard.go settled at 412 ns/op")
	}, "ai benchmark response")
	if err := tt.Click("Stage patch"); err != nil {
		t.Fatalf("ai stage patch: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Apply patch") && tt.HasText("Needs approval")
	}, "ai patch staged")
	if err := tt.Click("Apply patch"); err != nil {
		t.Fatalf("ai apply patch: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Applied patch to pool_guard.go") }, "ai apply toast")
	if err := tt.Click("New thread"); err != nil {
		t.Fatalf("ai new thread: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Started New session #1") && tt.HasText("New session #1")
	}, "ai thread created")
	if err := tt.Click("Rename"); err != nil {
		t.Fatalf("ai rename: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Rename session") }, "ai rename dialog")
	if err := tt.Click("Session title"); err != nil {
		t.Fatalf("focus session title: %v", err)
	}
	tt.Type("Renamed parity")
	if err := tt.Click("Save title"); err != nil {
		t.Fatalf("ai save title: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Renamed parity") && !tt.HasExactText("Rename session")
	}, "ai thread renamed")
	tt.Frame()

	// 11. Desktop Settings App (Preferences).
	openPageDirect(t, tt, ins, "desktop-settings", screenPageChecks[10].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Preferences") && tt.HasExactText("General") &&
			tt.HasText("Allowed workspace domains") && tt.HasText("acme.dev") &&
			tt.HasText("All preferences saved")
	}, "desktop settings content")
	saveGalleryPng(t, tt, "screen-desktop-settings.png")
	clickScreenControl(t, tt, ins, "Appearance")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Interface density") && tt.HasText("Font scale") && tt.HasText("Translucent sidebar")
	}, "settings appearance panel")
	if err := tt.Click("Shortcuts"); err != nil {
		t.Fatalf("settings shortcuts: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Open command palette") && tt.HasText("Toggle inspector") && tt.HasText("Cmd") && tt.HasText("K")
	}, "settings shortcuts panel")
	if err := tt.Click("Privacy"); err != nil {
		t.Fatalf("settings privacy: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Usage telemetry") && tt.HasText("Clear cache")
	}, "settings privacy panel")
	if err := tt.Click("Clear cache"); err != nil {
		t.Fatalf("settings clear cache: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Cleared 142 MB local cache") && tt.HasText("Local preview cache cleared")
	}, "settings cache toast")
	if err := tt.Click("Filter settings"); err != nil {
		t.Fatalf("focus settings filter: %v", err)
	}
	tt.Type("zzzz")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("No matching preferences") }, "settings empty filter")
	if err := tt.Click("Clear filter"); err != nil {
		t.Fatalf("settings clear filter: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Usage telemetry") }, "settings filter cleared")
	if err := tt.Click("General"); err != nil {
		t.Fatalf("settings general: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Allowed workspace domains") }, "settings general section")
	tt.Frame()
	if err := tt.Click("Workspace name"); err != nil {
		t.Fatalf("focus workspace name: %v", err)
	}
	tt.Type("X")
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Unsaved changes") }, "settings dirty state")
	if err := tt.Click("Save changes"); err != nil {
		t.Fatalf("settings save: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Preferences saved") && tt.HasText("All preferences saved")
	}, "settings saved")
	if err := tt.Click("Defaults"); err != nil {
		t.Fatalf("settings defaults: %v", err)
	}
	waitGallery(t, tt, ins, func() bool { return tt.HasText("Restored default preferences") }, "settings defaults toast")

	// 12. Invoice studio (Invoices).
	openPageDirect(t, tt, ins, "invoice-studio", screenPageChecks[11].summary)
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Invoices") && tt.HasExactText("INV-2026-104") &&
			tt.HasText("Nordic Freight AB") && tt.HasText("Invoice editor") &&
			tt.HasText("Live invoice preview") && tt.HasText("Total due")
	}, "invoice studio content")
	saveGalleryPng(t, tt, "screen-invoice-studio.png")
	if err := tt.Click("+ Add item"); err != nil {
		t.Fatalf("invoice add item: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Custom engineering hours")
	}, "invoice line added")
	if err := tt.Click("+ New draft"); err != nil {
		t.Fatalf("invoice new draft: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("INV-2026-105") && tt.HasText("Acme Workspace")
	}, "invoice new draft active")
	if err := tt.Click("Mark paid"); err != nil {
		t.Fatalf("invoice mark paid: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasText("Recorded payment for INV-2026-105")
	}, "invoice payment toast")
	if err := tt.Click("Export"); err != nil {
		t.Fatalf("invoice export: %v", err)
	}
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Invoice summary") && tt.HasText("INV-2026-105 · Acme Workspace")
	}, "invoice summary dialog")
	if err := tt.Click("Done"); err != nil {
		t.Fatalf("invoice close summary: %v", err)
	}
	if err := ins.Err(); err != nil {
		t.Fatalf("instance error after screens parity: %v", err)
	}
}
