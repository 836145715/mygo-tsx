package coretest

import (
	"path/filepath"
	"testing"

	"mygotsx/internal/corebuild"
)

func TestCoreSuites(t *testing.T) {
	root, err := corebuild.FindRoot(".")
	if err != nil {
		t.Fatal(err)
	}
	err = corebuild.RunTest(root, corebuild.TestOptions{
		Entry: filepath.Join("packages", "core", "test", "core.test.mjs"),
		Log:   func(line string) { t.Log(line) },
	})
	if err != nil {
		t.Fatal(err)
	}
}
