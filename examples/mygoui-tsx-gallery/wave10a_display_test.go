package main

import (
	"testing"
	"time"

	"mygotsx/internal/visualaccept"
)

// TestWave10AStatusDotLoopFramesChange guards the native keyframe loops that
// drive UIArcStatusDot pulse/breathe: the tester animation clock must advance
// real painted frames without any JS timer.
func TestWave10AStatusDotLoopFramesChange(t *testing.T) {
	uiPath := buildLabUI(t)
	ins, tt := openLabPage(t, uiPath, "status-dot")
	waitGallery(t, tt, ins, func() bool {
		return tt.HasExactText("Live") && tt.HasExactText("Syncing") && tt.HasExactText("Offline")
	}, "status-dot mount")
	tt.Frame()
	first := visualaccept.Capture(tt, "status-dot", "light", "loop-before")
	if !first.Meta.Animating {
		t.Fatal("status-dot pulse/breathe loops did not start")
	}
	tt.Advance(200 * time.Millisecond)
	tt.Frame()
	second := visualaccept.Capture(tt, "status-dot", "light", "loop-after")
	m := visualaccept.ImageDiff(first.Image, second.Image)
	if m.DiffRatio <= 0.0005 && m.MeanDiff <= 1e-6 && m.ChangedPixels < 8 {
		t.Fatalf("status-dot loop frames unchanged after 200ms: diff=%.6f mean=%.8f changed=%d", m.DiffRatio, m.MeanDiff, m.ChangedPixels)
	}
	closeLabPage(t, ins, tt)
}
