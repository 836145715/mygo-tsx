package main

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestFeedbackDisplayLabPages(t *testing.T) {
	uiPath := buildLabUI(t)

	t.Run("badge", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "badge")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("badges: 6 tones") && tt.HasExactText("Ready") }, "badge mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("badge-anchor", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "badge-anchor")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("badge: 2") }, "badge-anchor mount")
		if err := tt.Click("Add notification"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("badge: 3") }, "badge-anchor add")
		if err := tt.Click("Clear notifications"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("badge: 0") }, "badge-anchor clear")
		closeLabPage(t, ins, tt)
	})

	t.Run("tag", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "tag")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tags: Design, API, Release") }, "tag mount")
		if err := tt.Click("Remove Design"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("tags: API, Release") && !tt.HasExactText("Design")
		}, "tag removed")
		if err := tt.Click("Add tag"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tags: API, Release, Beta") }, "tag added")
		if err := tt.Click("Reset tags"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("tags: Design, API, Release") }, "tag reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("kbd", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "kbd")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("kbd: Ctrl + Shift + K") && tt.HasExactText("Ctrl") }, "kbd mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("status-dot", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "status-dot")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("status: 4 states") && tt.HasText("Online")
		}, "status-dot mount")
		if _, ok := tt.AccessByRole(ui.RoleStatus, "Online"); !ok {
			t.Fatalf("status role Online missing; access=%v", tt.AccessAll())
		}
		closeLabPage(t, ins, tt)
	})

	t.Run("alert", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "alert")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("alert: open") && tt.HasExactText("Low storage") }, "alert mount")
		if err := tt.Click("Dismiss"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("alert: closed") && !tt.HasExactText("Low storage")
		}, "alert dismissed")
		if err := tt.Click("Show alert"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("alert: open") && tt.HasExactText("Low storage") }, "alert restored")
		closeLabPage(t, ins, tt)
	})

	t.Run("callout", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "callout")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("callouts: 3") && tt.HasExactText("Design tip") && tt.HasExactText("surface") && tt.HasExactText("accent")
		}, "callout mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("banner", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "banner")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("banner: visible") }, "banner mount")
		if err := tt.Click("Dismiss banner"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("banner: dismissed") && !tt.HasExactText("v0.6 is available")
		}, "banner dismissed")
		if err := tt.Click("Restore banner"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("banner: visible") }, "banner restored")
		closeLabPage(t, ins, tt)
	})

	t.Run("toast-stack", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "toast-stack")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toasts: 2") && tt.HasExactText("Build finished")
		}, "toast stack mount")
		if err := tt.Click("Dismiss Build finished"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toasts: 1") && !tt.HasExactText("Build finished")
		}, "toast dismissed")
		if err := tt.Click("Push toast"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("toasts: 2") && tt.HasExactText("Deploy queued")
		}, "toast pushed")
		closeLabPage(t, ins, tt)
	})

	t.Run("progress-circle-and-spinner", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "progress-circle-and-spinner")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("circle: 65%") }, "progress circle mount")
		if _, ok := tt.AccessByRole(ui.RoleProgress, "Upload progress"); !ok {
			t.Fatalf("progress circle role missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Advance progress"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("circle: 90%") }, "progress circle advance")
		if err := tt.Click("Reset progress"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("circle: 0%") }, "progress circle reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("skeleton-and-loading", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "skeleton-and-loading")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("loading: on") && tt.HasExactText("Loading dashboard")
		}, "skeleton mount")
		if err := tt.Click("Toggle loading"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("loading: off") }, "loading toggled off")
		closeLabPage(t, ins, tt)
	})

	t.Run("empty-state-and-result", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "empty-state-and-result")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: empty") && tt.HasExactText("No projects found")
		}, "empty state mount")
		if err := tt.Click("Create project"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("view: success") && tt.HasExactText("Project created")
		}, "result shown")
		if err := tt.Click("View empty state"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("view: empty") }, "empty state restored")
		closeLabPage(t, ins, tt)
	})

	t.Run("card-and-surface", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "card-and-surface")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("card clicks: 0") && tt.HasExactText("Deployment")
		}, "card mount")
		if err := tt.Click("Interactive card"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("card clicks: 1") }, "card clicked")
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
			return tt.HasExactText("snippet: inline") && tt.HasText("UIArcCodeBlock") && tt.HasExactText("surfaceMuted")
		}, "code block mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("timeline", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "timeline")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("events: 2") && tt.HasExactText("Pull request opened")
		}, "timeline mount")
		if err := tt.Click("Add event"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("events: 3") && tt.HasExactText("Deployment started")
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
			return tt.HasExactText("reveal: words staggered") && tt.HasText("Design") && tt.HasText("alive")
		}, "text-reveal mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("slot-text", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "slot-text")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("slot text: 3 rows") && tt.HasExactText("Production cluster") && tt.HasExactText("Ready")
		}, "slot-text mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("json-viewer", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "json-viewer")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("json: 6 top-level keys") && tt.HasText("mygo-tsx") && tt.HasText("features")
		}, "json-viewer mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("markdown-view", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "markdown-view")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("markdown: rendered") &&
				tt.HasExactText("Release notes") &&
				tt.HasText("feedback, viewers and collaboration")
		}, "markdown-view mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("diff-viewer", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "diff-viewer")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("diff: +2 -1") && tt.HasText("control: 18") && tt.HasText("badge: 6")
		}, "diff-viewer mount")
		closeLabPage(t, ins, tt)
	})

	t.Run("log-viewer", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "log-viewer")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("logs: 3") && tt.HasText("Server listening on :8080")
		}, "log-viewer mount")
		if err := tt.Click("Add error"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("logs: 4") && tt.HasText("Disk almost full")
		}, "log-viewer added")
		if err := tt.Click("Reset logs"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("logs: 3") }, "log-viewer reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("chat-thread", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "chat-thread")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("messages: 3") && tt.HasText("The gallery looks great")
		}, "chat-thread mount")
		if err := tt.Click("Send message"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("messages: 4") && tt.HasText("feedback wave is ready")
		}, "chat-thread sent")
		if err := tt.Click("Reset chat"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("messages: 3") }, "chat-thread reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("comment-thread", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "comment-thread")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("comments: 2") && tt.HasText("dual line numbers")
		}, "comment-thread mount")
		if err := tt.Click("Add comment"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("comments: 3") && tt.HasText("ready to merge")
		}, "comment-thread added")
		if err := tt.Click("Reset comments"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("comments: 2") }, "comment-thread reset")
		closeLabPage(t, ins, tt)
	})

	t.Run("notification-center", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "notification-center")
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("unread: 2") && tt.HasExactText("Deploy finished")
		}, "notification-center mount")
		if err := tt.Click("Mark all read"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("unread: 0") && tt.HasExactText("All read")
		}, "notification-center mark all")
		if err := tt.Click("Reset notifications"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("unread: 2") }, "notification-center reset")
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
			return tt.HasExactText("slide: 1/3") && tt.HasExactText("Token-based theming")
		}, "carousel mount")
		if err := tt.Click("Next slide"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool {
			return tt.HasExactText("slide: 2/3") && tt.HasExactText("Native interactions")
		}, "carousel next")
		if err := tt.Click("First slide"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("slide: 1/3") }, "carousel first")
		if err := tt.Click("Previous slide"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("slide: 1/3") }, "carousel clamped at start")
		closeLabPage(t, ins, tt)
	})

	t.Run("image-compare", func(t *testing.T) {
		ins, tt := openLabPage(t, uiPath, "image-compare")
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("compare: 50%") }, "image-compare mount")
		if _, ok := tt.AccessByRole(ui.RoleSlider, "Compare position"); !ok {
			t.Fatalf("image compare slider missing; access=%v", tt.AccessAll())
		}
		if err := tt.Click("Show 25%"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("compare: 25%") }, "image-compare 25")
		if err := tt.Click("Show 75%"); err != nil {
			t.Fatal(err)
		}
		waitGallery(t, tt, ins, func() bool { return tt.HasExactText("compare: 75%") }, "image-compare 75")
		closeLabPage(t, ins, tt)
	})
}
