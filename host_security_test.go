package mygotsx_test

import (
	"strings"
	"testing"
	"time"

	mygotsx "mygotsx"
)

// H-4: registered host modules that are not imported never expose capabilities
// on globalThis, and even imported bridge/host globals are already gone by the
// time the entry module body runs.
func TestUnimportedHostModuleNotExposedToEntry(t *testing.T) {
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})
	if err := eng.RegisterModule("host:unused", func(mygotsx.HostSession) (map[string]mygotsx.HostFunc, error) {
		return map[string]mygotsx.HostFunc{
			"secret": func(args []any) (any, error) { return "LEAKED", nil },
		}, nil
	}); err != nil {
		t.Fatal(err)
	}
	tsx := `
import { Column, Text } from "@mygo-tsx/core";
const bridgeLeak = typeof (globalThis as any).__mygo_host;
const named = Object.getOwnPropertyNames(globalThis).filter((k) =>
  k.indexOf("__mygo") === 0 || k.indexOf("__host") === 0 || k.indexOf("host_mod") >= 0);
const modLeak = typeof (globalThis as any).__mygo_host_mod_1;
export default function App() {
  return <Column><Text>{() => "leak:" + bridgeLeak + ":" + modLeak + " count:" + named.length}</Text></Column>;
}`
	ins, tt := loadTSX(t, eng, tsx, mygotsx.MountOptions{})
	waitCond(t, tt, ins, func() bool { return tt.HasExactText("leak:undefined:undefined count:0") }, "host globals hidden")
	if strings.Contains(strings.Join(tt.Texts(), "\n"), "LEAKED") {
		t.Fatalf("unused host capability leaked: %q", tt.Texts())
	}
	closeAndDone(t, ins, tt)
}
