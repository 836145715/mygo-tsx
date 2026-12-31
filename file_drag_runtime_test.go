package mygotsx_test

import (
	"testing"
	"time"

	"github.com/egoist/mygo/transfer"
	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// TestFileDragOverStateDrivesComponentAndKeepsDropPath verifies the node-level
// OS file drag hover event: Tester.DragFiles/DragFilesOut reaches a component
// node through onFileDragOver, its signal updates the style/text in time for
// the frame, and the existing host.onFileDrop sandbox drop path still delivers
// dropped paths.
func TestFileDragOverStateDrivesComponentAndKeepsDropPath(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second, DevMode: true, EnableHostActions: true})
	tsx := `
import { signal, host, onCleanup, Column, Box, Text } from "@mygo-tsx/core";
export default function App() {
  const over = signal(false);
  const dropped = signal("none");
  const files = signal("");
  const dataLog = signal("");
  const append = (sig: any, item: string) => sig.set(sig.get() === "" ? item : sig.get() + "," + item);
  try {
    if (host.capabilities().fileDrop) {
      const off = host.onFileDrop((event: any) => dropped.set(event.paths.join(",")));
      onCleanup(off);
    }
  } catch (_) {}
  return (
    <Column style={{ p: 12, gap: 8, w: 280, h: 180, bg: "#ffffff" }}>
      <Box
        label="drop-zone"
        role="button"
        focusable
        style={() => ({ w: 140, h: 64, bg: over.get() ? "#ff0000" : "#0000ff" })}
        onFileDragOver={(e) => {
          over.set(Boolean(e.value));
          append(files, e.value ? "in" : "out");
        }}
        onDataDragOver={(e) => {
          const offer = e.offer;
          append(dataLog, (e.value ? "in" : "out") + ":" + (offer ? offer.formats.join("+") : ""));
        }}
      />
      <Text>{() => "over:" + over.get()}</Text>
      <Text>{() => "files:" + files.get()}</Text>
      <Text>{() => "dropped:" + dropped.get()}</Text>
      <Text>{() => "data:" + dataLog.get()}</Text>
    </Column>
  );
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	defer closeAndDone(t, ins, tt)
	waitMountTexts(t, tt, ins, "over:false", "files:", "dropped:none", "data:")

	zone, ok := tt.AccessByRole(ui.RoleButton, "drop-zone")
	if !ok {
		t.Fatalf("drop-zone missing from accessibility tree: %v", tt.AccessAll())
	}
	center := zone.Bounds.Center()
	assertPixel(t, tt, int(center.X), int(center.Y), 0, 0, 255, 12, "drop-zone default blue")

	if !tt.DragFiles(center) {
		t.Fatal("DragFiles was not accepted by the adapter file-drop root")
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("over:true") && tt.HasExactText("files:in")
	}, "node file drag enter")
	assertPixel(t, tt, int(center.X), int(center.Y), 255, 0, 0, 12, "drop-zone dragover red")

	// Accessibility tree is unchanged by the drag state binding.
	zoneAfter, ok := tt.AccessByRole(ui.RoleButton, "drop-zone")
	if !ok || zoneAfter.Bounds.W <= 0 || zoneAfter.Bounds.H <= 0 {
		t.Fatalf("drop-zone ARIA after dragover = %+v ok=%v", zoneAfter, ok)
	}

	tt.DragFilesOut()
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("over:false") && tt.HasExactText("files:in,out")
	}, "node file drag leave")
	assertPixel(t, tt, int(center.X), int(center.Y), 0, 0, 255, 12, "drop-zone back to blue")

	// Dragging over then dropping clears the hover state and still delivers
	// paths through the existing host.onFileDrop subscription.
	tt.DragFiles(center)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("over:true") }, "second file drag enter")
	if !tt.DropFiles(center, "/tmp/a.txt", "/tmp/b.txt") {
		t.Fatal("DropFiles was not accepted by the adapter file-drop root")
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("over:false") &&
			tt.HasExactText("dropped:/tmp/a.txt,/tmp/b.txt") &&
			tt.HasExactText("files:in,out,in,out")
	}, "file drop clears hover and preserves host.onFileDrop")

	// Node-level data drag offer/leave events.
	if !tt.DragData(center, transfer.TextData("hello"), transfer.Copy) {
		t.Fatal("DragData was not accepted by the onDataDragOver drop target")
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("data:in:text/plain")
	}, "data drag enter")
	tt.DragDataOut()
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("data:in:text/plain,out:text/plain")
	}, "data drag leave")
	tt.Frame()
}
