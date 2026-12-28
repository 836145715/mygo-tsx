package archive

import (
	"archive/zip"
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"mygotsx/protocol"
)

const testMeta = `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */` + "\n"
const testModule = testMeta + `import { createNode, batchCommit } from "__mygo_bridge";
export function __mygo_mount() { const r = createNode("Column", {}); batchCommit(); return r; }
`

func newKeys(t *testing.T) (ed25519.PublicKey, ed25519.PrivateKey) {
	t.Helper()
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	return pub, priv
}

func signedPackage(t *testing.T, priv ed25519.PrivateKey) (*Package, []byte) {
	t.Helper()
	pkg, err := Create(CreateMeta{
		ModuleID:         "test.plugin",
		Name:             "Test Plugin",
		Version:          "1.2.3",
		MinEngineVersion: "0.1.0",
	}, []byte(testModule), map[string][]byte{
		"icons/save.svg":   []byte(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`),
		"data/config.json": []byte(`{"ok":true}`),
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if err := pkg.Sign(priv); err != nil {
		t.Fatalf("Sign: %v", err)
	}
	data, err := pkg.Bytes()
	if err != nil {
		t.Fatalf("Bytes: %v", err)
	}
	return pkg, data
}

func TestArchiveCreateSignVerifyRoundTrip(t *testing.T) {
	pub, priv := newKeys(t)
	pkg, data := signedPackage(t, priv)
	// Deterministic bytes for the same inputs/signature.
	data2, err := pkg.Bytes()
	if err != nil {
		t.Fatalf("Bytes again: %v", err)
	}
	if !bytes.Equal(data, data2) {
		t.Fatal("archive bytes are not deterministic")
	}

	// Verify directly and through Read/Open.
	if err := pkg.Verify(pub); err != nil {
		t.Fatalf("Verify: %v", err)
	}
	opened, err := Open(data, pub)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	if string(opened.Module) != testModule {
		t.Fatalf("module mismatch: %q", opened.Module)
	}
	if opened.Manifest.ModuleID != "test.plugin" || opened.Manifest.Name != "Test Plugin" || opened.Manifest.Version != "1.2.3" {
		t.Fatalf("manifest = %+v", opened.Manifest)
	}
	if string(opened.Resources["icons/save.svg"]) != `<svg xmlns="http://www.w3.org/2000/svg"></svg>` {
		t.Fatalf("resource missing/altered: %v", opened.Resources)
	}
	if opened.Signature == nil || opened.Signature.Algorithm != "ed25519" || opened.Signature.KeyID != KeyID(pub) {
		t.Fatalf("signature = %+v", opened.Signature)
	}
	if opened.Manifest.FormatVersion != FormatVersion || opened.Manifest.Entry != EntryName {
		t.Fatalf("manifest format/entry = %+v", opened.Manifest)
	}

	// File API round trip.
	dir := t.TempDir()
	p := filepath.Join(dir, "plugin"+Extension)
	if err := pkg.WriteFile(p); err != nil {
		t.Fatalf("WriteFile: %v", err)
	}
	readBack, err := ReadFile(p)
	if err != nil {
		t.Fatalf("ReadFile: %v", err)
	}
	if err := readBack.Verify(pub); err != nil {
		t.Fatalf("Verify read file: %v", err)
	}
	// Unsigned Write is allowed for tooling.
	unsigned, err := Create(CreateMeta{ModuleID: "u"}, []byte(testModule), nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := unsigned.Bytes(); err != nil {
		t.Fatalf("unsigned Bytes: %v", err)
	}
	if err := unsigned.Verify(pub); err == nil || !strings.Contains(err.Error(), "missing signature") {
		t.Fatalf("unsigned Verify err = %v, want missing signature", err)
	}
}

func mutateZip(t *testing.T, data []byte, mutate func(*zip.Writer)) []byte {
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
		fw, err := zw.Create(f.Name)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = fw.Write(b.Bytes())
	}
	if mutate != nil {
		mutate(zw)
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func mustArchiveError(t *testing.T, err error, want string) {
	t.Helper()
	if err == nil {
		t.Fatalf("want archive error containing %q, got nil", want)
	}
	var ae *Error
	if !errors.As(err, &ae) {
		t.Fatalf("err = %T (%v), want *archive.Error", err, err)
	}
	if protocol.CodeOf(err) != protocol.CodeArchive {
		t.Fatalf("CodeOf = %q, want %q", protocol.CodeOf(err), protocol.CodeArchive)
	}
	if !strings.Contains(err.Error(), want) {
		t.Fatalf("err = %v, want substring %q", err, want)
	}
}

func TestArchiveRejectsUntrustedMissingAndTampered(t *testing.T) {
	pub, priv := newKeys(t)
	wrongPub, _ := newKeys(t)
	_, data := signedPackage(t, priv)

	// Untrusted public key.
	_, err := Open(data, wrongPub)
	mustArchiveError(t, err, "untrusted public key")

	// No trusted keys configured.
	pkg, _ := Read(data)
	mustArchiveError(t, pkg.Verify(), "no trusted public keys configured")

	// Missing signature.
	unsignedBytes := mutateZip(t, data, nil) // strip signature below
	unsignedPkg, err := Read(unsignedBytes)
	if err != nil {
		t.Fatal(err)
	}
	unsignedPkg.Signature = nil
	rawUnsigned, err := unsignedPkg.Bytes()
	if err != nil {
		t.Fatal(err)
	}
	_, err = Open(rawUnsigned, pub)
	mustArchiveError(t, err, "missing signature")

	// Tamper ui.js bytes while keeping manifest/signature.
	tamperedModuleData := mutateZip(t, data, nil)
	{
		zr, _ := zip.NewReader(bytes.NewReader(tamperedModuleData), int64(len(tamperedModuleData)))
		var buf bytes.Buffer
		zw := zip.NewWriter(&buf)
		for _, f := range zr.File {
			rc, _ := f.Open()
			var b bytes.Buffer
			_, _ = b.ReadFrom(rc)
			rc.Close()
			if f.Name == EntryName {
				b.Reset()
				b.WriteString(testModule + "\n// tampered\n")
			}
			fw, _ := zw.Create(f.Name)
			_, _ = fw.Write(b.Bytes())
		}
		zw.Close()
		tamperedModuleData = buf.Bytes()
	}
	_, err = Open(tamperedModuleData, pub)
	mustArchiveError(t, err, "ui.js hash/size does not match manifest")

	// Tamper a resource.
	var tamperedRes bytes.Buffer
	{
		zr, _ := zip.NewReader(bytes.NewReader(data), int64(len(data)))
		zw := zip.NewWriter(&tamperedRes)
		for _, f := range zr.File {
			rc, _ := f.Open()
			var b bytes.Buffer
			_, _ = b.ReadFrom(rc)
			rc.Close()
			if f.Name == ResourcesPrefix+"icons/save.svg" {
				b.Reset()
				b.WriteString("<svg></svg>")
			}
			fw, _ := zw.Create(f.Name)
			_, _ = fw.Write(b.Bytes())
		}
		zw.Close()
	}
	_, err = Open(tamperedRes.Bytes(), pub)
	mustArchiveError(t, err, "resource \"icons/save.svg\" hash/size does not match manifest")

	// Tamper manifest name field (invalidates signature; manifest schema still valid).
	var tamperedManifest bytes.Buffer
	{
		zr, _ := zip.NewReader(bytes.NewReader(data), int64(len(data)))
		zw := zip.NewWriter(&tamperedManifest)
		for _, f := range zr.File {
			rc, _ := f.Open()
			var b bytes.Buffer
			_, _ = b.ReadFrom(rc)
			rc.Close()
			if f.Name == ManifestName {
				var m Manifest
				_ = json.Unmarshal(b.Bytes(), &m)
				m.Name = "Evil"
				b.Reset()
				raw, _ := json.Marshal(m)
				b.Write(raw)
			}
			fw, _ := zw.Create(f.Name)
			_, _ = fw.Write(b.Bytes())
		}
		zw.Close()
	}
	_, err = Open(tamperedManifest.Bytes(), pub)
	mustArchiveError(t, err, "invalid signature")

	// Extra unexpected file.
	extra := mutateZip(t, data, func(zw *zip.Writer) {
		fw, _ := zw.Create("evil.js")
		_, _ = fw.Write([]byte("alert(1)"))
	})
	_, err = Open(extra, pub)
	mustArchiveError(t, err, "unexpected archive entry")

	// Path traversal resource.
	traversal := mutateZip(t, data, func(zw *zip.Writer) {
		fw, _ := zw.Create("resources/../evil.txt")
		_, _ = fw.Write([]byte("x"))
	})
	_, err = Open(traversal, pub)
	mustArchiveError(t, err, "unsafe archive entry name")

	// Archive with a missing listed resource.
	missingRes := mutateZip(t, data, nil)
	{
		zr, _ := zip.NewReader(bytes.NewReader(missingRes), int64(len(missingRes)))
		var buf bytes.Buffer
		zw := zip.NewWriter(&buf)
		for _, f := range zr.File {
			if f.Name == ResourcesPrefix+"data/config.json" {
				continue
			}
			rc, _ := f.Open()
			var b bytes.Buffer
			_, _ = b.ReadFrom(rc)
			rc.Close()
			fw, _ := zw.Create(f.Name)
			_, _ = fw.Write(b.Bytes())
		}
		zw.Close()
		missingRes = buf.Bytes()
	}
	_, err = Open(missingRes, pub)
	mustArchiveError(t, err, "missing resource \"data/config.json\"")

	// Bad archive format version and protocol.
	badFormatData := mutateZip(t, data, nil)
	{
		zr, _ := zip.NewReader(bytes.NewReader(badFormatData), int64(len(badFormatData)))
		var buf bytes.Buffer
		zw := zip.NewWriter(&buf)
		for _, f := range zr.File {
			rc, _ := f.Open()
			var b bytes.Buffer
			_, _ = b.ReadFrom(rc)
			rc.Close()
			if f.Name == ManifestName {
				var m Manifest
				_ = json.Unmarshal(b.Bytes(), &m)
				m.FormatVersion = 2
				b.Reset()
				raw, _ := json.Marshal(m)
				b.Write(raw)
			}
			fw, _ := zw.Create(f.Name)
			_, _ = fw.Write(b.Bytes())
		}
		zw.Close()
		badFormatData = buf.Bytes()
	}
	_, err = Read(badFormatData)
	mustArchiveError(t, err, "unsupported formatVersion")

	if _, err := Create(CreateMeta{ProtocolVersion: 99}, []byte(testModule), nil); err == nil {
		t.Fatal("Create accepted unsupported protocol version")
	}
	// Module source whose static header disagrees with CreateMeta min engine.
	if _, err := Create(CreateMeta{MinEngineVersion: "99.0.0"}, []byte(testModule), nil); err == nil {
		t.Fatal("Create accepted incompatible minEngineVersion")
	}
	// Invalid resource paths / module metadata at Create time.
	for _, p := range []string{"../x", "/abs", "a\\b", "resources/x", "a/../b"} {
		if _, err := Create(CreateMeta{}, []byte(testModule), map[string][]byte{p: []byte("x")}); err == nil {
			t.Fatalf("Create accepted unsafe resource path %q", p)
		}
	}
	if _, err := Create(CreateMeta{}, nil, nil); err == nil {
		t.Fatal("Create accepted empty module")
	}
}

func TestArchiveCLIPackVerifyKeygen(t *testing.T) {
	dir := t.TempDir()
	privPath := filepath.Join(dir, "priv.pem")
	pubPath := filepath.Join(dir, "pub.pem")
	var out, errBuf bytes.Buffer
	if code := RunCLI([]string{"keygen", "--private", privPath, "--public", pubPath}, &out, &errBuf); code != 0 {
		t.Fatalf("keygen exit %d: %s", code, errBuf.String())
	}
	privBytes, err := os.ReadFile(privPath)
	if err != nil {
		t.Fatal(err)
	}
	priv, err := ParsePrivateKey(privBytes)
	if err != nil {
		t.Fatalf("ParsePrivateKey: %v", err)
	}
	pubBytes, err := os.ReadFile(pubPath)
	if err != nil {
		t.Fatal(err)
	}
	pub, err := ParsePublicKey(pubBytes)
	if err != nil {
		t.Fatalf("ParsePublicKey: %v", err)
	}
	if !bytes.Equal(pub, priv.Public().(ed25519.PublicKey)) {
		t.Fatal("keygen public/private mismatch")
	}

	modPath := filepath.Join(dir, "ui.js")
	if err := os.WriteFile(modPath, []byte(testModule), 0o644); err != nil {
		t.Fatal(err)
	}
	resPath := filepath.Join(dir, "note.txt")
	if err := os.WriteFile(resPath, []byte("hello resource"), 0o644); err != nil {
		t.Fatal(err)
	}
	pkgPath := filepath.Join(dir, "plugin"+Extension)
	out.Reset()
	errBuf.Reset()
	if code := RunCLI([]string{
		"pack", "--module", modPath, "--out", pkgPath,
		"--name", "CLI Plugin", "--version", "0.2.0", "--module-id", "cli.plugin",
		"--min-engine", "0.1.0", "--resource", "notes/note.txt=" + resPath,
		"--key", privPath,
	}, &out, &errBuf); code != 0 {
		t.Fatalf("pack exit %d: %s", code, errBuf.String())
	}
	out.Reset()
	errBuf.Reset()
	if code := RunCLI([]string{"verify", "--package", pkgPath, "--key", pubPath}, &out, &errBuf); code != 0 {
		t.Fatalf("verify exit %d: %s", code, errBuf.String())
	}
	if !strings.Contains(out.String(), "verified") || !strings.Contains(out.String(), "CLI Plugin") {
		t.Fatalf("verify output = %q", out.String())
	}

	// Wrong trust key fails.
	var o2, e2 bytes.Buffer
	if code := RunCLI([]string{"keygen", "--private", filepath.Join(dir, "wpriv.pem"), "--public", filepath.Join(dir, "wpub.pem")}, &o2, &e2); code != 0 {
		t.Fatalf("wrong keygen failed: %s", e2.String())
	}
	errBuf.Reset()
	out.Reset()
	if code := RunCLI([]string{"verify", "--package", pkgPath, "--key", filepath.Join(dir, "wpub.pem")}, &out, &errBuf); code == 0 {
		t.Fatal("verify succeeded with untrusted key")
	}
	if !strings.Contains(errBuf.String(), "untrusted public key") {
		t.Fatalf("verify error = %q", errBuf.String())
	}

	// Tampered package entry fails.
	data, _ := os.ReadFile(pkgPath)
	tamperedData := mutateZip(t, data, func(zw *zip.Writer) {})
	{
		zr, _ := zip.NewReader(bytes.NewReader(tamperedData), int64(len(tamperedData)))
		var buf bytes.Buffer
		zw := zip.NewWriter(&buf)
		for _, f := range zr.File {
			rc, _ := f.Open()
			var b bytes.Buffer
			_, _ = b.ReadFrom(rc)
			rc.Close()
			if f.Name == EntryName {
				b.Reset()
				b.WriteString(testModule + "\n// tampered\n")
			}
			fw, _ := zw.Create(f.Name)
			_, _ = fw.Write(b.Bytes())
		}
		zw.Close()
		tamperedData = buf.Bytes()
	}
	tamperedPath := filepath.Join(dir, "tampered"+Extension)
	_ = os.WriteFile(tamperedPath, tamperedData, 0o644)
	out.Reset()
	errBuf.Reset()
	if code := RunCLI([]string{"verify", "--package", tamperedPath, "--key", pubPath}, &out, &errBuf); code == 0 {
		t.Fatal("verify accepted tampered package")
	}
	if !strings.Contains(errBuf.String(), "tampered") && !strings.Contains(errBuf.String(), "does not match") {
		t.Fatalf("tampered verify error = %q", errBuf.String())
	}

	// Unsigned pack is rejected by verify.
	unsignedPath := filepath.Join(dir, "unsigned"+Extension)
	out.Reset()
	errBuf.Reset()
	if code := RunCLI([]string{
		"pack", "--module", modPath, "--out", unsignedPath, "--module-id", "u",
	}, &out, &errBuf); code != 0 {
		t.Fatalf("unsigned pack failed: %s", errBuf.String())
	}
	if !strings.Contains(errBuf.String(), "unsigned") {
		t.Fatalf("expected unsigned warning, got %q", errBuf.String())
	}
	out.Reset()
	errBuf.Reset()
	if code := RunCLI([]string{"verify", "--package", unsignedPath, "--key", pubPath}, &out, &errBuf); code == 0 {
		t.Fatal("verify accepted unsigned package")
	}
	if !strings.Contains(errBuf.String(), "missing signature") {
		t.Fatalf("unsigned verify error = %q", errBuf.String())
	}
}
