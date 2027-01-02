package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestFeedbackDisplayLabPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("badge", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "badge")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Healthy") && tt.HasExactText("Failed") && tt.HasExactText("Categorical Oklab tones")
		}, "badge mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("badge-anchor", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "badge-anchor")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Inbox") && tt.HasExactText("7") }, "badge-anchor mount")
		if err := tt.Click("Inbox"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("8") }, "badge-anchor add")
		closeLabPage(t, ins, tt)
	})

	t.Run("tag", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "tag")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Static tag") && tt.HasExactText("Beta") && tt.HasExactText("Production")
		}, "tag mount")
		if err := tt.Click("Remove"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Production") && tt.HasExactText("Zero-trust") && tt.HasExactText("us-east-1")
		}, "tag removed")
		closeLabPage(t, ins, tt)
	})

	t.Run("kbd", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "kbd")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Ctrl Shift P") && tt.HasExactText("ESC") && tt.HasExactText("Ctrl K")
		}, "kbd mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("status-dot", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "status-dot")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Live") && tt.HasExactText("Syncing") && tt.HasExactText("Offline")
		}, "status-dot mount")
		saveGalleryPng(t, tt, "status-dot-light.png")
		closeLabPage(t, ins, tt)
	})

	t.Run("alert", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "alert")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deployment completed") && tt.HasExactText("Certificate expires in 5 days")
		}, "alert mount")
		if err := tt.Click("Dismiss"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Certificate expires in 5 days") && tt.HasExactText("Deployment completed")
		}, "alert dismissed")
		closeLabPage(t, ins, tt)
	})

	t.Run("callout", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "callout")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Neutral by default") && tt.HasExactText("Check your Go version")
		}, "callout mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("banner", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "banner")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("v0.5.0 is available with unified native TitleBar") && tt.HasExactText("Read-only preview mode")
		}, "banner mount")
		if err := tt.Click("Dismiss"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return !tt.HasExactText("Read-only preview mode") && tt.HasExactText("v0.5.0 is available with unified native TitleBar")
		}, "banner dismissed")
		closeLabPage(t, ins, tt)
	})

	t.Run("toast-stack", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "toast-stack")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Show stack") && tt.HasExactText("Show success toast") &&
				tt.HasExactText("Toast with Undo") && tt.HasExactText("Error toast") &&
				!tt.HasExactText("Changes saved")
		}, "toast stack mount")
		if err := tt.Click("Show stack"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Changes saved") && tt.HasExactText("Sync paused") && tt.HasExactText("Link copied")
		}, "toast stack shown")
		if err := tt.Click("Show success toast"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Deployment #1 succeeded") }, "success toast")
		if err := tt.Click("Toast with Undo"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Archived 3 branches") }, "undo toast")
		if err := tt.Click("Error toast"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Connection timed out") }, "error toast")
		closeLabPage(t, ins, tt)
	})

	t.Run("progress-circle-and-spinner", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "progress-circle-and-spinner")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Build progress") && tt.HasExactText("72%") && tt.HasExactText("Memory") && tt.HasExactText("40%")
		}, "progress circle mount")
		if _, ok := tt.AccessByRole(ui.RoleProgress, "Build progress"); !ok {
			t.Fatalf("progress circle role missing; access=%v", tt.AccessAll())
		}
		if _, ok := tt.AccessByRole(ui.RoleProgress, "Memory"); !ok {
			t.Fatalf("progress circle Memory role missing; access=%v", tt.AccessAll())
		}
		saveGalleryPng(t, tt, "progress-circle-and-spinner-light.png")
		closeLabPage(t, ins, tt)
	})

	t.Run("skeleton-and-loading", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "skeleton-and-loading")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Toggle LoadingOverlay") && tt.HasExactText("Profile summary")
		}, "skeleton mount")
		if _, ok := tt.AccessByRole(ui.RoleSwitch, "Toggle LoadingOverlay"); !ok {
			t.Fatalf("loading switch missing; access=%v", tt.AccessAll())
		}
		saveGalleryPng(t, tt, "skeleton-and-loading-light.png")
		closeLabPage(t, ins, tt)
	})

	t.Run("empty-state-and-result", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "empty-state-and-result")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("No matching services") && tt.HasExactText("Workspace ready") && tt.HasExactText("Clear filters")
		}, "empty state mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("card-and-surface", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "card-and-surface")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("API credentials") && tt.HasExactText("Key prefix") && tt.HasExactText("arc_live_98a7")
		}, "card mount")
		if !tt.HasExactText("SurfaceMuted") || !tt.HasExactText("SurfaceRaised") {
			t.Fatalf("surface variants missing; texts=%v", tt.Texts())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("expandable-card", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "expandable-card")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("expanded: closed") }, "expandable mount")
		if tt.HasExactText("Model: UIArc default") {
			t.Fatalf("expandable card body should start hidden")
		}
		if err := tt.Click("Advanced settings"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("expanded: open") && tt.HasExactText("Model: UIArc default")
		}, "expandable opened")
		if err := tt.Focus("Advanced settings"); err != nil {
			t.Fatal(err)
		}
		tt.Key(0, ui.KeySpace)
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("expanded: closed") && !tt.HasExactText("Model: UIArc default")
		}, "expandable Space closed")
		closeLabPage(t, ins, tt)
	})

	t.Run("code-block-and-snippet", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "code-block-and-snippet")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("go run ./cmd/gallery") &&
				tt.HasExactText("main.go") &&
				tt.HasText("WhenReady")
		}, "code block mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("timeline", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "timeline")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("events: 4") &&
				tt.HasText("rollout reached 100% of edge regions") &&
				tt.HasText("promoted canary build #419") &&
				tt.HasText("flagged outdated transitive checksum") &&
				tt.HasText("signing macOS universal binary...") &&
				tt.HasExactText("v0.5.0-rc2") &&
				tt.HasExactText("14:30")
		}, "timeline mount")
		if err := tt.Click("Add event"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("events: 5") && tt.HasText("deployment started")
		}, "timeline added")
		closeLabPage(t, ins, tt)
	})

	t.Run("animated-counter", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "animated-counter")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("counter: 1280") && tt.HasText("1,280")
		}, "counter mount")
		if err := tt.Click("Increment"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("counter: 1400") && tt.HasText("1,400")
		}, "counter incremented")
		if err := tt.Click("Reset counter"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("counter: 1280") }, "counter reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("text-shimmer", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "text-shimmer")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("shimmer: active") && tt.HasText("Generating release notes")
		}, "text-shimmer mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("text-reveal", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "text-reveal")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("Crafted") && tt.HasText("Oklab") &&
				tt.HasText("Staggered word and line entrances") &&
				tt.HasText("Settle immediately under ReduceMotion")
		}, "text-reveal mount")
		if err := tt.Click("Replay reveal"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasText("Oklab") }, "text-reveal replay")
		closeLabPage(t, ins, tt)
	})

	t.Run("slot-text", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "slot-text")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Workers") && tt.HasExactText("128") &&
				tt.HasExactText("State") && tt.HasExactText("Queued")
		}, "slot-text mount")
		if err := tt.Click("+1 worker"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("129") }, "slot-text increment")
		if err := tt.Click("Next status"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Building") }, "slot-text status")
		closeLabPage(t, ins, tt)
	})

	t.Run("json-viewer", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "json-viewer")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Cluster status JSON") && tt.HasText("edge-gateway") && tt.HasText("4096")
		}, "json-viewer mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("markdown-view", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "markdown-view")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Architecture Overview") &&
				tt.HasText("MyGo beta.13") &&
				tt.HasText("Oklab light & dark palette") &&
				tt.HasText("Ready")
		}, "markdown-view mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("diff-viewer", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "diff-viewer")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Config diff") &&
				tt.HasExactText("server.go") &&
				tt.HasExactText("+12") &&
				tt.HasExactText("-4")
		}, "diff-viewer mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("log-viewer", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "log-viewer")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("Runtime logs") &&
				tt.HasText("loading Oklab theme tokens (Neutral)") &&
				tt.HasText("edge-gateway listening on 0.0.0.0:8443")
		}, "log-viewer mount")
		if err := tt.Click("Append info line"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("processed batch #6 in 12ms")
		}, "log-viewer appended")
		closeLabPage(t, ins, tt)
	})

	t.Run("chat-thread", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "chat-thread")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Session linked to workspace main") &&
				tt.HasText("Can we verify FollowEnd and streaming shimmer in the gallery?") &&
				tt.HasText("Sure! ScrollView.FollowEnd keeps the newest reply pinned")
		}, "chat-thread mount")
		sendBtn, ok := tt.AccessByRole(ui.RoleButton, "Send message")
		if !ok || !sendBtn.Disabled {
			t.Fatalf("chat send should start disabled: ok=%v btn=%+v", ok, sendBtn)
		}
		if _, ok := tt.AccessByRole(ui.RoleTextField, "Chat message"); !ok {
			t.Fatal("chat composer should be labelled Chat message")
		}
		if err := tt.Click("Simulate typing shimmer"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasText("Copilot is thinking...") }, "chat typing shimmer")
		if err := tt.Click("Chat message"); err != nil {
			t.Fatal(err)
		}
		tt.Type("Please verify the typing state")
		waitGallery(t, tt, ins, func() bool {
			b, ok := tt.AccessByRole(ui.RoleButton, "Send message")
			return ok && !b.Disabled
		}, "chat send enabled")
		if err := tt.Click("Send message"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("Please verify the typing state") && tt.HasExactText("Just now")
		}, "chat-thread sent")
		closeLabPage(t, ins, tt)
	})

	t.Run("comment-thread", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "comment-thread")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Component Review") &&
				tt.HasText("Aligned the surface tokens and 1px hairline guides") &&
				tt.HasExactText("Maintainer") &&
				tt.HasText("Nathan Brooks")
		}, "comment-thread mount")
		if err := tt.Click("Hide replies"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return !tt.HasText("Nathan Brooks") }, "comment replies hidden")
		if err := tt.Click("Show 1 reply"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasText("Nathan Brooks") }, "comment replies shown")
		if err := tt.Click("Add a comment..."); err != nil {
			t.Fatal(err)
		}
		tt.Type("Looks ready to merge from my side.")
		if err := tt.Click("Reply"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasText("Looks ready to merge from my side.")
		}, "comment reply added")
		closeLabPage(t, ins, tt)
	})

	t.Run("notification-center", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "notification-center")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("unread: 2")
		}, "notification-center mount")
		if err := tt.Click("Notifications"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Deploy finished") && tt.HasExactText("2 unread")
		}, "notification-center open")
		if err := tt.Click("Mark all read"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("unread: 0") && tt.HasExactText("0 unread")
		}, "notification-center mark all")
		if err := tt.Click("Close notifications"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			for _, a := range tt.AccessAll() {
				if a.Role == ui.RolePopup && a.Bounds.W > 0 && a.Bounds.H > 0 {
					return false
				}
			}
			return true
		}, "notification-center close")
		if err := tt.Click("Reset notifications"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("unread: 2") }, "notification-center reset")
		if err := tt.Click("Notifications"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("Deploy finished") }, "notification-center reopen")
		if err := tt.Click("Dismiss Deploy finished"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("unread: 1") && !tt.HasExactText("Deploy finished")
		}, "notification-center dismissed")
		closeLabPage(t, ins, tt)
	})

	t.Run("carousel", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "carousel")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Oklab Tokens") && tt.HasExactText("Native TitleBar") &&
				tt.HasExactText("TreeTable & Grid") && tt.HasExactText("Charts & Motion")
		}, "carousel mount")
		if info, ok := tt.AccessByRole(ui.RoleTab, "Slide 1 of 4"); !ok || !info.Selected {
			t.Fatalf("carousel initial dot missing/selected: %+v ok=%v", info, ok)
		}
		if err := tt.Click("Next slide"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleTab, "Slide 2 of 4")
			return ok && info.Selected
		}, "carousel next")
		if err := tt.Click("Previous slide"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			info, ok := tt.AccessByRole(ui.RoleTab, "Slide 1 of 4")
			return ok && info.Selected
		}, "carousel previous")
		closeLabPage(t, ins, tt)
	})

	t.Run("image-compare", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "image-compare")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("Daylight Surface") && tt.HasExactText("Midnight Surface") && tt.HasExactText("54%")
		}, "image-compare mount")
		handle, ok := tt.AccessByRole(ui.RoleSlider, "Before and after comparison")
		if !ok {
			t.Fatalf("image compare slider missing; access=%v", tt.AccessAll())
		}
		clickRole(t, tt, ins, ui.RoleSlider, "Before and after comparison")
		tt.Key(0, ui.KeyHome)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("0%") }, "image-compare home")
		tt.Key(0, ui.KeyEnd)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("100%") }, "image-compare end")
		tt.Key(ui.Shift, ui.KeyLeft)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("90%") }, "image-compare shift-left")
		handle, ok = tt.AccessByRole(ui.RoleSlider, "Before and after comparison")
		if !ok || handle.Now != 90 {
			t.Fatalf("image compare handle after Shift+Left = %+v ok=%v", handle, ok)
		}
		tt.ClickCount(handle.Bounds.Center(), 2)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("50%") }, "image-compare double-click reset")
		handle, ok = tt.AccessByRole(ui.RoleSlider, "Before and after comparison")
		if !ok {
			t.Fatalf("image compare handle missing after reset")
		}
		center := handle.Bounds.Center()
		tt.Drag(center, ui.Point{X: center.X - 80, Y: center.Y})
		waitGallery(t, tt, ins, func() bool { return !tt.HasExactText("50%") }, "image-compare drag handle")
		handle, ok = tt.AccessByRole(ui.RoleSlider, "Before and after comparison")
		if !ok || handle.Now >= 50 || handle.Now <= 0 {
			t.Fatalf("image compare handle after drag = %+v ok=%v", handle, ok)
		}
		tt.ClickCount(handle.Bounds.Center(), 2)
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("50%") }, "image-compare double-click after drag")
		closeLabPage(t, ins, tt)
	})
}
