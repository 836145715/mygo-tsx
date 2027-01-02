package mygo

import (
	"strings"
	"testing"
)

func TestParseLiveOpacitySpec(t *testing.T) {
	spec, err := parseLiveOpacitySpec(map[string]any{
		"from":      float64(0),
		"to":        float64(1),
		"duration":  float64(240),
		"easing":    []any{0.16, 1, 0.3, 1},
		"delay":     float64(40),
		"nonMotion": true,
		"restart":   "r1",
	})
	if err != nil {
		t.Fatalf("parse liveOpacity: %v", err)
	}
	if spec.from != 0 || spec.to != 1 {
		t.Fatalf("from/to = %v/%v, want 0/1", spec.from, spec.to)
	}
	if spec.timing.anim.Duration.Milliseconds() != 240 || spec.timing.anim.Delay.Milliseconds() != 40 || !spec.timing.anim.NonMotion {
		t.Fatalf("timing = %+v", spec.timing.anim)
	}
	if spec.restartKey != `s:"r1"` {
		t.Fatalf("restartKey = %q", spec.restartKey)
	}
	// Omitted from defaults to the visible base opacity (1).
	spec, err = parseLiveOpacitySpec(map[string]any{"to": float64(0.25)})
	if err != nil {
		t.Fatalf("parse default from: %v", err)
	}
	if spec.from != 1 || spec.to != 0.25 {
		t.Fatalf("default from = %v/%v, want 1/0.25", spec.from, spec.to)
	}
	// Different restart scalar types produce distinct tokens, and absent stays empty.
	k0, _ := parseLiveOpSpecRestart(map[string]any{"to": float64(1), "restart": float64(0)})
	k1, _ := parseLiveOpSpecRestart(map[string]any{"to": float64(1), "restart": float64(1)})
	kFalse, _ := parseLiveOpSpecRestart(map[string]any{"to": float64(1), "restart": false})
	kNull, _ := parseLiveOpSpecRestart(map[string]any{"to": float64(1), "restart": nil})
	absent, _ := parseLiveOpSpecRestart(map[string]any{"to": float64(1)})
	if k0 == k1 || k0 == kFalse || kFalse == kNull || absent != "" {
		t.Fatalf("restart keys must be distinct: 0=%q 1=%q false=%q null=%q absent=%q", k0, k1, kFalse, kNull, absent)
	}

	bad := []struct {
		name string
		spec any
		want string
	}{
		{"not object", "opaque", "expects an object"},
		{"missing to", map[string]any{"from": float64(0)}, "to is required"},
		{"bad to", map[string]any{"to": "opaque"}, "to expects a finite number"},
		{"bad from", map[string]any{"from": "clear", "to": float64(1)}, "from expects a finite number"},
		{"unknown option", map[string]any{"to": float64(1), "wiggle": true}, "unknown liveOpacity option"},
		{"bad easing", map[string]any{"to": float64(1), "duration": float64(100), "easing": "swirl"}, "unknown easing"},
		{"negative duration", map[string]any{"to": float64(1), "duration": float64(-1)}, "must not be negative"},
		{"bad restart", map[string]any{"to": float64(1), "restart": map[string]any{}}, "restart expects"},
		{"bad jump", map[string]any{"to": float64(1), "jump": "yes"}, "expected boolean"},
	}
	for _, tc := range bad {
		t.Run(tc.name, func(t *testing.T) {
			_, err := parseLiveOpacitySpec(tc.spec)
			if err == nil {
				t.Fatalf("invalid spec accepted: %#v", tc.spec)
			}
			if !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("error = %v, want substring %q", err, tc.want)
			}
		})
	}
}

func parseLiveOpSpecRestart(m map[string]any) (string, error) {
	spec, err := parseLiveOpacitySpec(m)
	return spec.restartKey, err
}

func TestParseLivePoseSpec(t *testing.T) {
	spec, err := parseLivePoseSpec(map[string]any{
		"from":    map[string]any{"y": float64(8)},
		"to":      map[string]any{"y": float64(0)},
		"spring":  "smooth",
		"delay":   float64(20),
		"restart": float64(1),
	})
	if err != nil {
		t.Fatalf("parse livePose: %v", err)
	}
	if spec.mask != livePoseY {
		t.Fatalf("mask = %b, want Y only", spec.mask)
	}
	if spec.from.y != 8 || spec.to.y != 0 || spec.from.x != 0 || spec.from.scale != 1 {
		t.Fatalf("pose values = from %+v to %+v", spec.from, spec.to)
	}
	if spec.timing.anim.Spring.Duration.Milliseconds() != 400 || spec.timing.anim.Delay.Milliseconds() != 20 {
		t.Fatalf("timing = %+v", spec.timing.anim)
	}
	if spec.restartKey != "n:1" {
		t.Fatalf("restartKey = %q", spec.restartKey)
	}
	// Channels default to identity for omitted sides and can combine x/y/scale/rotate.
	spec, err = parseLivePoseSpec(map[string]any{
		"from": map[string]any{"y": float64(2), "scale": float64(0.5), "rotate": float64(15)},
		"to":   map[string]any{"x": float64(12), "y": float64(0), "scale": float64(1.25)},
		"jump": true,
	})
	if err != nil {
		t.Fatalf("parse multi-channel: %v", err)
	}
	if spec.mask != livePoseX|livePoseY|livePoseScale|livePoseRotate {
		t.Fatalf("mask = %b, want all channels", spec.mask)
	}
	if spec.from.x != 0 || spec.to.y != 0 || spec.to.rotate != 0 || spec.to.x != 12 || spec.from.scale != 0.5 || spec.to.scale != 1.25 {
		t.Fatalf("unexpected merged values: from %+v to %+v", spec.from, spec.to)
	}
	if !spec.jump {
		t.Fatal("jump flag not parsed")
	}

	bad := []struct {
		name string
		spec any
		want string
	}{
		{"not object", "nope", "expects an object"},
		{"no channels", map[string]any{}, "at least one pose channel"},
		{"empty maps", map[string]any{"from": map[string]any{}, "to": map[string]any{}}, "at least one pose channel"},
		{"unknown channel", map[string]any{"to": map[string]any{"spin": float64(1)}}, "unknown pose property"},
		{"bad channel type", map[string]any{"from": map[string]any{"y": "down"}, "to": map[string]any{"y": float64(0)}}, "expects a finite number"},
		{"bad from", map[string]any{"from": "down", "to": map[string]any{"y": float64(0)}}, "expects an object"},
		{"unknown option", map[string]any{"to": map[string]any{"y": float64(0)}, "bogus": true}, "unknown livePose option"},
		{"negative delay", map[string]any{"to": map[string]any{"y": float64(0)}, "delay": float64(-5)}, "delay must not be negative"},
		{"duration and spring", map[string]any{"to": map[string]any{"y": float64(0)}, "duration": float64(100), "spring": "smooth"}, "use either duration or spring"},
	}
	for _, tc := range bad {
		t.Run(tc.name, func(t *testing.T) {
			_, err := parseLivePoseSpec(tc.spec)
			if err == nil {
				t.Fatalf("invalid spec accepted: %#v", tc.spec)
			}
			if !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("error = %v, want substring %q", err, tc.want)
			}
		})
	}
}
