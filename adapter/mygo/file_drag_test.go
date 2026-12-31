package mygo

import (
	"sync"
	"testing"

	"github.com/egoist/mygo/transfer"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

type recordedDragEvent struct {
	id      uint32
	event   string
	payload map[string]any
}

func TestAdapterFileDragRoutingCleanupAndARIA(t *testing.T) {
	a := NewAdapter(Options{DevMode: true, EnableHostActions: true})
	a.SetRoot(1)
	var mu sync.Mutex
	var events []recordedDragEvent
	a.SetOnEvent(func(id uint32, event string, payload map[string]any) {
		mu.Lock()
		events = append(events, recordedDragEvent{id: id, event: event, payload: payload})
		mu.Unlock()
	})
	snapshot := func() []recordedDragEvent {
		mu.Lock()
		defer mu.Unlock()
		return append([]recordedDragEvent(nil), events...)
	}
	applyOps(t, a,
		protocol.Op{Op: protocol.OpRegisterStyles, Styles: map[uint32]map[string]any{
			1: {"w": float64(240), "h": float64(140), "bg": "#ffffff"},
			2: {"w": float64(120), "h": float64(60), "bg": "#112233"},
		}},
		createNodeOp(1, "Column", map[string]any{"style": float64(1)}),
		createNodeOp(2, "Box", map[string]any{
			"role": "button", "label": "drop-zone", "focusable": true, "style": float64(2),
		}),
		insertChildOp(1, 2),
		protocol.Op{Op: protocol.OpAddEvent, ID: 2, Event: "filedragover", CbID: 7},
		protocol.Op{Op: protocol.OpAddEvent, ID: 2, Event: "datadragover", CbID: 8},
	)
	tt := ui.NewTester(func() { a.Render() }, 300, 200)
	defer tt.Close()
	tt.Frame()

	info, ok := tt.AccessByRole(ui.RoleButton, "drop-zone")
	if !ok {
		t.Fatalf("drop-zone missing from accessibility tree: %v", tt.AccessAll())
	}
	center := info.Bounds.Center()
	if !tt.DragFiles(center) {
		t.Fatal("DragFiles not accepted by root file drop target")
	}
	tt.Frame()
	got := snapshot()
	if len(got) != 1 || got[0].id != 2 || got[0].event != "filedragover" || got[0].payload["value"] != true {
		t.Fatalf("file drag enter events = %+v", got)
	}
	// Drag state does not alter ARIA role/label/bounds.
	after, ok := tt.AccessByRole(ui.RoleButton, "drop-zone")
	if !ok || after.Bounds.W <= 0 || after.Role != ui.RoleButton {
		t.Fatalf("drop-zone ARIA after dragover = %+v ok=%v", after, ok)
	}

	tt.DragFilesOut()
	tt.Frame()
	got = snapshot()
	if len(got) != 2 || got[1].event != "filedragover" || got[1].payload["value"] != false {
		t.Fatalf("file drag leave events = %+v", got)
	}

	// Data drag over/leave carries the offer shapes/operations and gates file
	// paths off by default unless host actions are enabled.
	if !tt.DragData(center, transfer.TextData("hello"), transfer.Copy) {
		t.Fatal("DragData not accepted by onDataDragOver node")
	}
	tt.Frame()
	got = snapshot()
	if len(got) != 3 || got[2].event != "datadragover" || got[2].payload["value"] != true {
		t.Fatalf("data drag enter events = %+v", got)
	}
	offer, ok := got[2].payload["offer"].(map[string]any)
	if !ok {
		t.Fatalf("data drag offer payload = %#v", got[2].payload["offer"])
	}
	formats, _ := offer["formats"].([]string)
	ops, _ := offer["operations"].([]string)
	suggested, _ := offer["suggested"].(string)
	if len(formats) != 1 || formats[0] != "text/plain" || len(ops) != 1 || ops[0] != "copy" || suggested != "" {
		t.Fatalf("data drag offer = %#v", offer)
	}
	tt.DragDataOut()
	tt.Frame()
	got = snapshot()
	if len(got) != 4 || got[3].event != "datadragover" || got[3].payload["value"] != false {
		t.Fatalf("data drag leave events = %+v", got)
	}

	// Removing the event handler runs the native cleanup immediately.
	applyOps(t, a, protocol.Op{Op: protocol.OpRemoveEvent, ID: 2, Event: "filedragover", CbID: 7})
	applyOps(t, a, protocol.Op{Op: protocol.OpRemoveEvent, ID: 2, Event: "datadragover", CbID: 8})
	tt.Frame()
	before := len(snapshot())
	tt.DragFiles(center)
	tt.DragFilesOut()
	tt.DragData(center, transfer.TextData("after"), transfer.Copy)
	tt.DragDataOut()
	tt.Frame()
	if after := snapshot(); len(after) != before {
		t.Fatalf("events delivered after handler removal: %+v", after[before:])
	}
	if tt.DragData(center, transfer.TextData("after"), transfer.Copy) {
		t.Fatal("node still accepts data drops after onDataDragOver cleanup")
	}
	tt.DragDataOut()

	// Removing a node with active handlers disposes cleanly and leaves no
	// callbacks behind; dragging again is ignored without panicking.
	applyOps(t, a, protocol.Op{Op: protocol.OpRemoveChild, Parent: 1, Child: 2})
	tt.Frame()
	before = len(snapshot())
	tt.DragFiles(center)
	tt.DragFilesOut()
	tt.Frame()
	if after := snapshot(); len(after) != before {
		t.Fatalf("events delivered after node disposal: %+v", after[before:])
	}
}

// TestAdapterDataDragFilesGatedByHostActions verifies that offer.files paths
// stay empty when host actions are disabled, matching host.onFileDrop's
// sandbox boundary.
func TestAdapterDataDragFilesGatedByHostActions(t *testing.T) {
	a := NewAdapter(Options{DevMode: true})
	rec := newRecord(2, "Box", 1)
	payload := a.dataDragPayload(rec, transfer.Offer{
		Formats:    []transfer.Format{transfer.FileList},
		Operations: transfer.Copy | transfer.Move,
		Suggested:  transfer.Move,
		Files:      []string{"/tmp/secret.txt"},
	}, true)
	offer := payload["offer"].(map[string]any)
	if files, _ := offer["files"].([]string); len(files) != 0 {
		t.Fatalf("disabled host actions leaked offer files: %v", files)
	}
	if ops, _ := offer["operations"].([]string); len(ops) != 2 || ops[0] != "copy" || ops[1] != "move" {
		t.Fatalf("operations = %#v", offer["operations"])
	}
	if offer["suggested"] != "move" {
		t.Fatalf("suggested = %#v, want move", offer["suggested"])
	}

	a.opts.EnableHostActions = true
	payload = a.dataDragPayload(rec, transfer.Offer{
		Formats:    []transfer.Format{transfer.FileList},
		Operations: transfer.Copy,
		Suggested:  transfer.Copy,
		Files:      []string{"/tmp/allowed.txt"},
	}, true)
	offer = payload["offer"].(map[string]any)
	if files, _ := offer["files"].([]string); len(files) != 1 || files[0] != "/tmp/allowed.txt" {
		t.Fatalf("enabled host actions files = %v", files)
	}
}
