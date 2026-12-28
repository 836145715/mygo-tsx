package mygotsx_test

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
	"mygotsx/archive"
	"mygotsx/protocol"
)

func makeSignedModuleArchive(t *testing.T, module string, resources map[string][]byte) (ed25519.PublicKey, ed25519.PrivateKey, []byte) {
	t.Helper()
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	pkg, err := archive.Create(archive.CreateMeta{
		ModuleID:         "archive.counter",
		Name:             "Archive Counter",
		Version:          "0.3.0",
		MinEngineVersion: "0.1.0",
	}, []byte(module), resources)
	if err != nil {
		t.Fatalf("archive.Create: %v", err)
	}
	if err := pkg.Sign(priv); err != nil {
		t.Fatalf("Sign: %v", err)
	}
	data, err := pkg.Bytes()
	if err != nil {
		t.Fatalf("Bytes: %v", err)
	}
	return pub, priv, data
}

func rewriteArchiveEntry(t *testing.T, data []byte, name string, fn func([]byte) []byte) []byte {
	t.Helper()
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		t.Fatal(err)
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for _, f := range zr.File {
		rc, err := f.Open()
		if err != nil {
			t.Fatal(err)
		}
		var b bytes.Buffer
		_, _ = b.ReadFrom(rc)
		rc.Close()
		if f.Name == name {
			b.Reset()
			b.Write(fn(b.Bytes()))
		}
		fw, err := zw.Create(f.Name)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = fw.Write(b.Bytes())
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestArchiveModuleSourceLoadRenderAndReload(t *testing.T) {
	pub, _, data := makeSignedModuleArchive(t, fixtureModule, map[string][]byte{"docs/readme.txt": []byte("resource text")})
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: 2 * time.Second})

	ctx := context.Background()
	src := mygotsx.ModuleSource{
		Name:        "archive-counter.mygopkg",
		Archive:     data,
		TrustedKeys: []ed25519.PublicKey{pub},
	}
	ins, err := eng.Load(ctx, src, mygotsx.MountOptions{ID: "archive-1"})
	if err != nil {
		t.Fatalf("Load archive: %v", err)
	}
	tt := ui.NewTester(func() { ins.Render() }, 400, 300)
	defer tt.Close()
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("count: 0") }, "archive module initial UI")
	if err := tt.Click("Increment"); err != nil {
		t.Fatalf("click increment: %v", err)
	}
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("count: 1") }, "archive module click")
	if stats := ins.Stats(); stats.AppliedOps == 0 || stats.Builds == 0 {
		t.Fatalf("stats not populated: %+v", stats)
	}

	// Reload from the same archive source works (re-verified, fresh session).
	if err := ins.Reload(ctx, src); err != nil {
		t.Fatalf("Reload archive: %v", err)
	}
	waitFrameUntil(t, tt, ins, func() bool { return tt.HasExactText("count: 0") }, "reloaded archive module")

	// A tampered archive passed to Reload is rejected and leaves the running
	// module intact.
	tampered := rewriteArchiveEntry(t, data, archive.EntryName, func(b []byte) []byte {
		return append(append([]byte(nil), b...), []byte("\n// tampered\n")...)
	})
	badSrc := mygotsx.ModuleSource{Archive: tampered, TrustedKeys: []ed25519.PublicKey{pub}}
	err = ins.Reload(ctx, badSrc)
	if err == nil {
		t.Fatal("Reload accepted tampered archive")
	}
	if protocol.CodeOf(err) != protocol.CodeArchive {
		t.Fatalf("Reload tampered code = %q (%v), want archive", protocol.CodeOf(err), err)
	}
	// Old session still rendered after rejected reload.
	tt.Frame()
	if !tt.HasExactText("count: 0") {
		t.Fatalf("old module lost after rejected reload: %q", tt.Texts())
	}

	// FromArchiveBytes / FromPackageFile produce verified ModuleSources.
	fromBytes, err := mygotsx.FromArchiveBytes(data, pub)
	if err != nil {
		t.Fatalf("FromArchiveBytes: %v", err)
	}
	ins2, err := eng.Load(ctx, fromBytes, mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("Load FromArchiveBytes: %v", err)
	}
	tt2 := ui.NewTester(func() { ins2.Render() }, 400, 300)
	waitFrameUntil(t, tt2, ins2, func() bool { return tt2.HasExactText("count: 0") }, "FromArchiveBytes render")

	dir := t.TempDir()
	pkgPath := filepath.Join(dir, "plugin"+archive.Extension)
	if err := os.WriteFile(pkgPath, data, 0o644); err != nil {
		t.Fatal(err)
	}
	fromFile, err := mygotsx.FromPackageFile(pkgPath, pub)
	if err != nil {
		t.Fatalf("FromPackageFile: %v", err)
	}
	ins3, err := eng.Load(ctx, fromFile, mygotsx.MountOptions{})
	if err != nil {
		t.Fatalf("Load FromPackageFile: %v", err)
	}
	tt3 := ui.NewTester(func() { ins3.Render() }, 400, 300)
	waitFrameUntil(t, tt3, ins3, func() bool { return tt3.HasExactText("count: 0") }, "FromPackageFile render")

	// Resources are exposed through the archive API and verified.
	opened, err := archive.Open(data, pub)
	if err != nil {
		t.Fatalf("archive.Open: %v", err)
	}
	if string(opened.Resources["docs/readme.txt"]) != "resource text" {
		t.Fatalf("resource = %q", opened.Resources["docs/readme.txt"])
	}

	for _, c := range []*mygotsx.Instance{ins, ins2, ins3} {
		_ = c.Close()
	}
	for _, tst := range []*ui.Tester{tt, tt2, tt3} {
		tst.Frame()
	}
	<-ins.Done()
	<-ins2.Done()
	<-ins3.Done()
	tt.Close()
	tt2.Close()
	tt3.Close()
}

func TestArchiveModuleSourceRejectionsBeforeExecution(t *testing.T) {
	pub, _, data := makeSignedModuleArchive(t, fixtureModule, nil)
	wrongPub, _, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	eng := mygotsx.NewEngine(mygotsx.EngineOptions{ExecTimeout: time.Second})
	ctx := context.Background()

	// Untrusted key.
	_, err = eng.Load(ctx, mygotsx.ModuleSource{Archive: data, TrustedKeys: []ed25519.PublicKey{wrongPub}}, mygotsx.MountOptions{})
	if err == nil || protocol.CodeOf(err) != protocol.CodeArchive || !strings.Contains(err.Error(), "untrusted") {
		t.Fatalf("untrusted key err = %v (code %q)", err, protocol.CodeOf(err))
	}
	// No trusted keys.
	_, err = eng.Load(ctx, mygotsx.ModuleSource{Archive: data}, mygotsx.MountOptions{})
	if err == nil || protocol.CodeOf(err) != protocol.CodeArchive || !strings.Contains(err.Error(), "no trusted public keys") {
		t.Fatalf("no keys err = %v (code %q)", err, protocol.CodeOf(err))
	}
	// Missing signature.
	unsigned, err := archive.Create(archive.CreateMeta{ModuleID: "u"}, []byte(fixtureModule), nil)
	if err != nil {
		t.Fatal(err)
	}
	unsignedBytes, err := unsigned.Bytes()
	if err != nil {
		t.Fatal(err)
	}
	_, err = eng.Load(ctx, mygotsx.ModuleSource{Archive: unsignedBytes, TrustedKeys: []ed25519.PublicKey{pub}}, mygotsx.MountOptions{})
	if err == nil || protocol.CodeOf(err) != protocol.CodeArchive || !strings.Contains(err.Error(), "missing signature") {
		t.Fatalf("missing signature err = %v (code %q)", err, protocol.CodeOf(err))
	}
	// Tampered module.
	tampered := rewriteArchiveEntry(t, data, archive.EntryName, func(b []byte) []byte {
		return append(append([]byte(nil), b...), []byte("\n// tampered\n")...)
	})
	_, err = eng.Load(ctx, mygotsx.ModuleSource{Archive: tampered, TrustedKeys: []ed25519.PublicKey{pub}}, mygotsx.MountOptions{})
	if err == nil || protocol.CodeOf(err) != protocol.CodeArchive {
		t.Fatalf("tampered err = %v (code %q)", err, protocol.CodeOf(err))
	}
	// Helpers reject too.
	if _, err := mygotsx.FromArchiveBytes(data, wrongPub); err == nil || protocol.CodeOf(err) != protocol.CodeArchive {
		t.Fatalf("FromArchiveBytes untrusted err = %v", err)
	}
	if _, err := mygotsx.FromArchiveBytes(tampered, pub); err == nil || protocol.CodeOf(err) != protocol.CodeArchive {
		t.Fatalf("FromArchiveBytes tampered err = %v", err)
	}
	// An apparently valid signature from a different key must not unlock a
	// package signed by someone else (swap key/signature rejection covered by
	// ed25519.Verify; sanity check wrong key against signed pkg).
	otherPub, _, _ := func() (ed25519.PublicKey, ed25519.PrivateKey, ed25519.PrivateKey) {
		p, priv, err := ed25519.GenerateKey(rand.Reader)
		if err != nil {
			t.Fatal(err)
		}
		return p, priv, nil
	}()
	pkg, err := archive.Read(data)
	if err != nil {
		t.Fatal(err)
	}
	verifyErr := pkg.Verify(otherPub)
	if verifyErr == nil {
		t.Fatal("Verify accepted untrusted key")
	}
	var ae *archive.Error
	if !errors.As(verifyErr, &ae) {
		t.Fatalf("err = %T, want *archive.Error", verifyErr)
	}
}
