package mygotsx_test

import (
	"strings"
	"testing"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

func TestHostActionsDisabledByDefaultInTSX(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{})
	tsx := `
import { signal, Column, Text, Button, host } from "@mygo-tsx/core";
export default function App() {
  const msg = signal("init");
  const caps = host.capabilities();
  const run = () => {
    host.clipboard.writeText("x").then(
      () => msg.set("ok"),
      (e) => msg.set("err:" + String((e as any)?.message ?? e)),
    );
    host.openURL("https://example.com").then(
      () => msg.set("open-ok"),
      (e) => msg.set("open-err:" + String((e as any)?.message ?? e)),
    );
  };
  return (
    <Column>
      <Text>{() => "caps:" + caps.available + ":" + caps.clipboard + ":" + caps.window}</Text>
      <Button onClick={run}>Run</Button>
      <Text>{() => msg.get()}</Text>
    </Column>
  );
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("caps:false:false:false") }, "disabled capabilities")
	if err := tt.Click("Run"); err != nil {
		t.Fatalf("Click Run: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		for _, text := range tt.Texts() {
			if strings.Contains(text, "host actions are disabled") {
				return true
			}
		}
		return false
	}, "disabled host action clear error")
	closeAndDone(t, ins, tt)
}

func TestHostActionsGenericTSXFlow(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{EnableHostActions: true})
	tsx := `
import { signal, Column, Row, Text, Button, host } from "@mygo-tsx/core";
export default function App() {
  const prefs = host.window.preferences();
  const active = host.window.active();
  const zoom = host.window.zoom();
  const vibrancy = host.window.vibrancy();
  const hidden = host.window.hidden();
  const result = signal("idle");
  const drops = signal("none");
  let off: (() => void) | null = null;
  const errText = (e: any) => String(e && e.message ? e.message : e);
  const copy = () => {
    host.clipboard.writeText("hello")
      .then(() => host.clipboard.readText())
      .then((text) => result.set("clip:" + text), (e) => result.set("copyerr:" + errText(e)));
  };
  const open = () => {
    host.openURL("https://example.com/x")
      .then(() => result.set("opened"), (e) => result.set("openerr:" + errText(e)));
  };
  const badOpen = () => {
    host.openURL("javascript:alert(1)")
      .then(() => result.set("bad-ok"), (e) => result.set("bad:" + errText(e)));
  };
  const listen = () => {
    if (off) return;
    off = host.onFileDrop((event) => drops.set(event.paths.join(",")));
    drops.set("listening");
  };
  const stop = () => {
    if (off) {
      off();
      off = null;
    }
    drops.set("stopped");
  };
  const setZoom = () => {
    host.window.setZoom(2)
      .then((z) => result.set("zoom:" + z), (e) => result.set("zoomerr:" + errText(e)));
  };
  const info = () => {
    Promise.all([host.window.getPreferences(), host.window.isActive(), host.window.getZoom()]).then(
      (values) => {
        const p = values[0] as any;
        result.set("info:" + p.reduceMotion + ":" + p.highContrast + ":" + p.accent + ":" + p.textScale + ":" + values[1] + ":" + values[2]);
      },
      (e) => result.set("infoerr:" + errText(e)),
    );
  };
  const caps = host.capabilities();
  return (
    <Column style={{ p: 8, gap: 4 }}>
      <Text>{() => "caps:" + caps.clipboard + ":" + caps.openURL + ":" + caps.pickFiles + ":" + caps.fileDrop + ":" + caps.window}</Text>
      <Text>{() => "prefs:" + prefs.get().reduceMotion + ":" + prefs.get().highContrast + ":" + prefs.get().accent + ":" + prefs.get().textScale + ":" + prefs.get().pointer}</Text>
      <Text>{() => "win:" + active.get() + ":" + zoom.get() + ":" + vibrancy.get() + ":" + hidden.get()}</Text>
      <Row>
        <Button onClick={copy}>Copy</Button>
        <Button onClick={open}>Open</Button>
        <Button onClick={badOpen}>BadOpen</Button>
        <Button onClick={listen}>Listen</Button>
        <Button onClick={stop}>Stop</Button>
        <Button onClick={setZoom}>SetZoom</Button>
        <Button onClick={info}>Info</Button>
      </Row>
      <Text>{() => "result:" + result.get()}</Text>
      <Text>{() => "drops:" + drops.get()}</Text>
    </Column>
  );
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("caps:true:true:true:true:true") &&
			tt.HasExactText("prefs:false:false::1:fine") &&
			tt.HasExactText("win:true:1:false:false")
	}, "initial host capabilities and state")

	tt.SetPreferences(ui.Preferences{
		ReduceMotion: true,
		HighContrast: true,
		Accent:       s.RGB(219, 39, 119),
		TextScale:    1.5,
		Pointer:      ui.PointerCoarse,
	})
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("prefs:true:true:#db2777:1.5:coarse")
	}, "reactive preferences")

	tt.SetWindowActive(false)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("win:false:1:false:false") }, "reactive active=false")
	tt.SetVibrancy(true)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("win:false:1:true:false") }, "reactive vibrancy")
	tt.SetWindowHidden(true)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("win:false:1:true:true") }, "reactive hidden")
	tt.SetWindowHidden(false)
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("win:false:1:true:false") }, "reactive shown")

	if err := tt.Click("Copy"); err != nil {
		t.Fatalf("Click Copy: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("result:clip:hello") }, "clipboard write/read promise")
	if got := tt.Clipboard(); got != "hello" {
		t.Fatalf("clipboard = %q, want hello", got)
	}

	if err := tt.Click("Open"); err != nil {
		t.Fatalf("Click Open: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("result:opened") }, "openURL promise")
	opened := tt.OpenedURLs()
	if len(opened) != 1 || opened[0] != "https://example.com/x" {
		t.Fatalf("opened URLs = %v", opened)
	}

	if err := tt.Click("BadOpen"); err != nil {
		t.Fatalf("Click BadOpen: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		for _, text := range tt.Texts() {
			if strings.HasPrefix(text, "result:bad:") && strings.Contains(text, "unsupported url scheme") {
				return true
			}
		}
		return false
	}, "invalid URL rejected clearly")
	if got := tt.OpenedURLs(); len(got) != 1 {
		t.Fatalf("invalid URL reached system opener: %v", got)
	}

	if err := tt.Click("Listen"); err != nil {
		t.Fatalf("Click Listen: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("drops:listening") }, "file drop listener registered")
	if !tt.DropFiles(ui.Point{X: 40, Y: 40}, "/tmp/a.txt", "/tmp/b.txt") {
		t.Fatal("DropFiles not accepted by rendered adapter root")
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("drops:/tmp/a.txt,/tmp/b.txt") }, "file drop callback")
	if err := tt.Click("Stop"); err != nil {
		t.Fatalf("Click Stop: %v", err)
	}
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("drops:stopped") }, "file drop unsubscribe")
	tt.DropFiles(ui.Point{X: 40, Y: 40}, "/tmp/after.txt")
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("drops:stopped") }, "drop after unsubscribe ignored")

	if err := tt.Click("Info"); err != nil {
		t.Fatalf("Click Info: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("result:info:true:true:#db2777:1.5:false:1")
	}, "async window getters")

	if err := tt.Click("SetZoom"); err != nil {
		t.Fatalf("Click SetZoom: %v", err)
	}
	waitCond(t, tt, ins, func() bool {
		return tt.HasExactText("result:zoom:2") && tt.HasExactText("win:false:2:true:false")
	}, "setZoom resolved and reactive")
	closeAndDone(t, ins, tt)
}
