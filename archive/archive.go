// Package archive implements the .mygopkg plugin/interface archive format and
// Ed25519 signature verification for mygo-tsx.
//
// A .mygopkg is a ZIP file containing:
//
//	manifest.json    formatVersion, protocol compatibility, module/resource hashes
//	ui.js            the compiled single-file ESM module (required entry)
//	resources/...    optional resources listed in the manifest
//	signature.json   optional on disk, required for Verify / Engine.Load
//
// Security model:
//   - The archive carries no private key. Signing happens in the build/pack
//     tool with a host/author private key passed by the caller or CLI.
//   - Verification requires a host-provided trust set of Ed25519 public keys;
//     a signature made by any untrusted key is rejected.
//   - The signature covers the exact manifest.json bytes with a domain
//     separator; the manifest binds the SHA-256 and size of ui.js and every
//     resource, so altering any byte of the package (metadata, module or
//     resource) is rejected before any JavaScript executes.
//   - Read/Verify enforce bounded ZIP sizes/counts and safe relative paths
//     (no traversal, no duplicates, no unexpected entries).
package archive

import (
	"bytes"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"sort"
	"strings"
	"time"

	"archive/zip"

	"mygotsx/protocol"
)

const (
	// FormatVersion is the archive container/manifest format version.
	FormatVersion = 1
	// Extension is the conventional archive file suffix.
	Extension = ".mygopkg"
	// EntryName is the fixed compiled module entry inside an archive.
	EntryName = "ui.js"
	// ManifestName, SignatureName and ResourcesPrefix are the reserved ZIP
	// entry names.
	ManifestName    = "manifest.json"
	SignatureName   = "signature.json"
	ResourcesPrefix = "resources/"

	// Limits enforced while reading/writing archives.
	MaxArchiveFiles       = 1024
	MaxArchiveBytes       = 64 << 20 // total uncompressed payload
	MaxModuleBytes        = 32 << 20
	MaxResourceBytes      = 16 << 20
	MaxManifestBytes      = 1 << 20
	MaxSignatureBytes     = 4096
	MaxResources          = 256
	MaxPathLength         = 256
	signatureDomainPrefix = "mygo-tsx-package-v1\n"
)

// Error is the structured archive error (protocol code "archive").
type Error struct {
	Op     string // read, verify, sign, pack, ...
	Reason string
	Err    error
}

func (e *Error) Code() string { return protocol.CodeArchive }
func (e *Error) Error() string {
	if e == nil {
		return "<nil>"
	}
	s := "archive error"
	if e.Op != "" {
		s += " (" + e.Op + ")"
	}
	if e.Reason != "" {
		s += ": " + e.Reason
	}
	if e.Err != nil {
		s += ": " + e.Err.Error()
	}
	return s
}
func (e *Error) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// Manifest describes an archive's module and resources.
type Manifest struct {
	// FormatVersion must be FormatVersion (1).
	FormatVersion int `json:"formatVersion"`
	// ProtocolVersion is the mygo-tsx bridge protocol major version (must
	// match the engine's protocol.ProtocolVersion and the module header).
	ProtocolVersion int `json:"protocolVersion"`
	// MinEngineVersion is an optional minimum mygo-tsx engine semantic version.
	MinEngineVersion string `json:"minEngineVersion,omitempty"`
	// ModuleID optionally identifies the module/plugin.
	ModuleID string `json:"moduleId,omitempty"`
	// Name is a human-readable package name.
	Name string `json:"name,omitempty"`
	// Version is the package's own version string.
	Version string `json:"version,omitempty"`
	// Entry is the module entry (currently fixed to "ui.js").
	Entry string `json:"entry"`
	// ModuleSHA256 and ModuleSize bind the compiled module bytes.
	ModuleSHA256 string `json:"moduleSha256"`
	ModuleSize   int64  `json:"moduleSize"`
	// Resources lists optional resource files under resources/.
	Resources []ResourceEntry `json:"resources,omitempty"`
}

// ResourceEntry binds one optional resource.
type ResourceEntry struct {
	// Path is a slash-separated relative path within resources/ (not
	// including the "resources/" prefix).
	Path   string `json:"path"`
	SHA256 string `json:"sha256"`
	Size   int64  `json:"size"`
}

// Signature is stored in signature.json. PublicKey/KeyID are diagnostics; the
// public key must be present in the host-provided trusted key set.
type Signature struct {
	Algorithm string `json:"algorithm"` // "ed25519"
	KeyID     string `json:"keyId,omitempty"`
	PublicKey string `json:"publicKey"` // base64 raw 32-byte Ed25519 public key
	Signature string `json:"signature"` // base64 64-byte Ed25519 signature
}

// Package is a parsed or constructed archive.
type Package struct {
	Manifest  Manifest
	Module    []byte
	Resources map[string][]byte
	Signature *Signature

	// manifestRaw is the exact manifest JSON bytes that were read or that
	// Sign/Bytes will write; the signature covers these bytes.
	manifestRaw []byte
}

// CreateMeta configures a new archive.
type CreateMeta struct {
	ProtocolVersion  int
	MinEngineVersion string
	ModuleID         string
	Name             string
	Version          string
}

// Create builds an unsigned archive from a compiled module and optional
// resources. Resource keys are relative paths inside resources/ (for example
// "icons/save.svg"); ModuleID/Name/Version are optional metadata.
func Create(meta CreateMeta, module []byte, resources map[string][]byte) (*Package, error) {
	if len(module) == 0 {
		return nil, &Error{Op: "create", Reason: "module ui.js is empty"}
	}
	if len(module) > MaxModuleBytes {
		return nil, &Error{Op: "create", Reason: fmt.Sprintf("module exceeds %d bytes", MaxModuleBytes)}
	}
	header, _, err := protocol.ParseMeta(module)
	if err != nil {
		return nil, &Error{Op: "create", Reason: "invalid module metadata header", Err: err}
	}
	if meta.MinEngineVersion == "" {
		meta.MinEngineVersion = header.MinEngineVersion
	}
	if meta.ModuleID == "" {
		meta.ModuleID = header.ModuleID
	}
	if meta.ProtocolVersion == 0 {
		meta.ProtocolVersion = protocol.ProtocolVersion
	}
	if meta.ProtocolVersion != protocol.ProtocolVersion {
		return nil, &Error{Op: "create", Reason: fmt.Sprintf("unsupported protocolVersion %d (engine supports %d)", meta.ProtocolVersion, protocol.ProtocolVersion)}
	}
	if _, err := protocol.ValidateSource(module, &protocol.Meta{
		ProtocolVersion:  meta.ProtocolVersion,
		MinEngineVersion: meta.MinEngineVersion,
		ModuleID:         meta.ModuleID,
	}); err != nil {
		return nil, &Error{Op: "create", Reason: "module metadata invalid", Err: err}
	}
	modSum := sha256.Sum256(module)
	m := Manifest{
		FormatVersion:    FormatVersion,
		ProtocolVersion:  meta.ProtocolVersion,
		MinEngineVersion: meta.MinEngineVersion,
		ModuleID:         meta.ModuleID,
		Name:             meta.Name,
		Version:          meta.Version,
		Entry:            EntryName,
		ModuleSHA256:     hex.EncodeToString(modSum[:]),
		ModuleSize:       int64(len(module)),
	}
	resOut := make(map[string][]byte, len(resources))
	if len(resources) > MaxResources {
		return nil, &Error{Op: "create", Reason: fmt.Sprintf("too many resources (%d > %d)", len(resources), MaxResources)}
	}
	total := int64(len(module))
	for rawPath, data := range resources {
		clean, err := validateResourcePath(rawPath)
		if err != nil {
			return nil, &Error{Op: "create", Reason: "invalid resource path", Err: err}
		}
		if _, dup := resOut[clean]; dup {
			return nil, &Error{Op: "create", Reason: fmt.Sprintf("duplicate resource path %q", clean)}
		}
		if len(data) > MaxResourceBytes {
			return nil, &Error{Op: "create", Reason: fmt.Sprintf("resource %q exceeds %d bytes", clean, MaxResourceBytes)}
		}
		total += int64(len(data))
		if total > MaxArchiveBytes {
			return nil, &Error{Op: "create", Reason: fmt.Sprintf("archive payload exceeds %d bytes", MaxArchiveBytes)}
		}
		cp := append([]byte(nil), data...)
		resOut[clean] = cp
		sum := sha256.Sum256(cp)
		m.Resources = append(m.Resources, ResourceEntry{
			Path:   clean,
			SHA256: hex.EncodeToString(sum[:]),
			Size:   int64(len(cp)),
		})
	}
	sort.Slice(m.Resources, func(i, j int) bool { return m.Resources[i].Path < m.Resources[j].Path })
	if err := validateManifest(&m); err != nil {
		return nil, &Error{Op: "create", Reason: "invalid manifest", Err: err}
	}
	raw, err := json.Marshal(m)
	if err != nil {
		return nil, &Error{Op: "create", Reason: "marshal manifest", Err: err}
	}
	return &Package{Manifest: m, Module: append([]byte(nil), module...), Resources: resOut, manifestRaw: raw}, nil
}

// KeyID returns a short stable identifier derived from a public key.
func KeyID(pub ed25519.PublicKey) string {
	sum := sha256.Sum256(pub)
	return hex.EncodeToString(sum[:8])
}

func manifestBytes(p *Package) ([]byte, error) {
	if len(p.manifestRaw) > 0 {
		return p.manifestRaw, nil
	}
	raw, err := json.Marshal(p.Manifest)
	if err != nil {
		return nil, err
	}
	return raw, nil
}

func signingPayload(manifestRaw []byte) []byte {
	payload := make([]byte, 0, len(signatureDomainPrefix)+len(manifestRaw))
	payload = append(payload, signatureDomainPrefix...)
	payload = append(payload, manifestRaw...)
	return payload
}

// Sign attaches an Ed25519 signature over the manifest bytes. It does not
// persist or store the private key anywhere in the package.
func (p *Package) Sign(priv ed25519.PrivateKey) error {
	if p == nil {
		return &Error{Op: "sign", Reason: "nil package"}
	}
	if len(priv) != ed25519.PrivateKeySize {
		return &Error{Op: "sign", Reason: fmt.Sprintf("invalid Ed25519 private key length %d", len(priv))}
	}
	raw, err := manifestBytes(p)
	if err != nil {
		return &Error{Op: "sign", Reason: "marshal manifest", Err: err}
	}
	pub := priv.Public().(ed25519.PublicKey)
	sig := ed25519.Sign(priv, signingPayload(raw))
	p.Signature = &Signature{
		Algorithm: "ed25519",
		KeyID:     KeyID(pub),
		PublicKey: base64.StdEncoding.EncodeToString(pub),
		Signature: base64.StdEncoding.EncodeToString(sig),
	}
	return nil
}

// Bytes serializes the package into a deterministic ZIP archive.
func (p *Package) Bytes() ([]byte, error) {
	var buf bytes.Buffer
	if err := p.Write(&buf); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// Write writes the ZIP archive to w. Unsigned packages are allowed here so
// authors can inspect/build; Verify (and Engine.Load) rejects missing
// signatures.
func (p *Package) Write(w io.Writer) error {
	if p == nil {
		return &Error{Op: "write", Reason: "nil package"}
	}
	raw, err := manifestBytes(p)
	if err != nil {
		return &Error{Op: "write", Reason: "marshal manifest", Err: err}
	}
	if err := validateManifest(&p.Manifest); err != nil {
		return &Error{Op: "write", Reason: "invalid manifest", Err: err}
	}
	if len(raw) > MaxManifestBytes {
		return &Error{Op: "write", Reason: "manifest too large"}
	}
	zw := zip.NewWriter(w)
	add := func(name string, data []byte) error {
		h := &zip.FileHeader{Name: name, Method: zip.Deflate}
		h.SetModTime(time.Date(1980, 1, 1, 0, 0, 0, 0, time.UTC))
		f, err := zw.CreateHeader(h)
		if err != nil {
			return err
		}
		_, err = f.Write(data)
		return err
	}
	if err := add(ManifestName, raw); err != nil {
		zw.Close()
		return &Error{Op: "write", Reason: "write manifest", Err: err}
	}
	if p.Signature != nil {
		sigRaw, err := json.Marshal(p.Signature)
		if err != nil {
			zw.Close()
			return &Error{Op: "write", Reason: "marshal signature", Err: err}
		}
		if err := add(SignatureName, sigRaw); err != nil {
			zw.Close()
			return &Error{Op: "write", Reason: "write signature", Err: err}
		}
	}
	if err := add(EntryName, p.Module); err != nil {
		zw.Close()
		return &Error{Op: "write", Reason: "write module", Err: err}
	}
	paths := make([]string, 0, len(p.Resources))
	for k := range p.Resources {
		paths = append(paths, k)
	}
	sort.Strings(paths)
	for _, k := range paths {
		clean, err := validateResourcePath(k)
		if err != nil {
			zw.Close()
			return &Error{Op: "write", Reason: "invalid resource path", Err: err}
		}
		if err := add(ResourcesPrefix+clean, p.Resources[k]); err != nil {
			zw.Close()
			return &Error{Op: "write", Reason: "write resource " + k, Err: err}
		}
	}
	if err := zw.Close(); err != nil {
		return &Error{Op: "write", Reason: "close zip", Err: err}
	}
	return nil
}

// WriteFile writes the archive to path.
func (p *Package) WriteFile(path string) error {
	var buf bytes.Buffer
	if err := p.Write(&buf); err != nil {
		return err
	}
	if err := writeFileAtomic(path, buf.Bytes()); err != nil {
		return &Error{Op: "write", Reason: "write file", Err: err}
	}
	return nil
}

// Read parses a .mygopkg ZIP archive and validates its structure and manifest
// schema (but not file hashes or the signature; call Verify for that).
func Read(data []byte) (*Package, error) {
	if len(data) == 0 {
		return nil, &Error{Op: "read", Reason: "empty archive"}
	}
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, &Error{Op: "read", Reason: "not a valid zip archive", Err: err}
	}
	if len(zr.File) > MaxArchiveFiles {
		return nil, &Error{Op: "read", Reason: fmt.Sprintf("too many files (%d > %d)", len(zr.File), MaxArchiveFiles)}
	}
	seen := make(map[string]bool, len(zr.File))
	var manifestRaw, sigRaw []byte
	var module []byte
	resources := make(map[string][]byte)
	var total int64
	hasManifest, hasModule, hasSig := false, false, false
	for _, f := range zr.File {
		name := f.Name
		if name == "" || strings.Contains(name, "\\") || strings.HasPrefix(name, "/") || strings.Contains(name, ":") {
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("unsafe archive entry name %q", name)}
		}
		if f.FileInfo().IsDir() {
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("directory entry %q is not allowed", name)}
		}
		if f.Mode()&0o170000 == 0o120000 {
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("symlink entry %q is not allowed", name)}
		}
		clean := path.Clean(name)
		if clean != name || strings.HasPrefix(clean, "../") || clean == ".." || clean == "." {
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("unsafe archive entry name %q", name)}
		}
		if seen[name] {
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("duplicate archive entry %q", name)}
		}
		seen[name] = true
		var limit int64
		switch {
		case name == ManifestName:
			hasManifest = true
			limit = MaxManifestBytes
		case name == SignatureName:
			hasSig = true
			limit = MaxSignatureBytes
		case name == EntryName:
			hasModule = true
			limit = MaxModuleBytes
		case strings.HasPrefix(name, ResourcesPrefix):
			limit = MaxResourceBytes
		default:
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("unexpected archive entry %q", name)}
		}
		if f.UncompressedSize64 > uint64(limit) {
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("archive entry %q exceeds %d bytes", name, limit)}
		}
		total += int64(f.UncompressedSize64)
		if total > MaxArchiveBytes {
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("archive payload exceeds %d bytes", MaxArchiveBytes)}
		}
		rc, err := f.Open()
		if err != nil {
			return nil, &Error{Op: "read", Reason: "open archive entry " + name, Err: err}
		}
		// Read one extra byte beyond the limit to detect lying headers.
		b, err := io.ReadAll(io.LimitReader(rc, limit+1))
		rc.Close()
		if err != nil {
			return nil, &Error{Op: "read", Reason: "read archive entry " + name, Err: err}
		}
		if int64(len(b)) > limit {
			return nil, &Error{Op: "read", Reason: fmt.Sprintf("archive entry %q exceeds %d bytes", name, limit)}
		}
		switch {
		case name == ManifestName:
			manifestRaw = b
		case name == SignatureName:
			sigRaw = b
		case name == EntryName:
			module = b
		default:
			key := strings.TrimPrefix(name, ResourcesPrefix)
			if _, err := validateResourcePath(key); err != nil {
				return nil, &Error{Op: "read", Reason: "invalid resource path", Err: err}
			}
			resources[key] = b
		}
	}
	if !hasManifest {
		return nil, &Error{Op: "read", Reason: "missing manifest.json"}
	}
	if !hasModule {
		return nil, &Error{Op: "read", Reason: "missing ui.js entry"}
	}
	var m Manifest
	if err := decodeStrictJSON(manifestRaw, &m); err != nil {
		return nil, &Error{Op: "read", Reason: "invalid manifest.json", Err: err}
	}
	if err := validateManifest(&m); err != nil {
		return nil, &Error{Op: "read", Reason: "invalid manifest", Err: err}
	}
	if len(resources) > MaxResources {
		return nil, &Error{Op: "read", Reason: fmt.Sprintf("too many resources (%d > %d)", len(resources), MaxResources)}
	}
	pkg := &Package{
		Manifest:    m,
		Module:      module,
		Resources:   resources,
		manifestRaw: manifestRaw,
	}
	if hasSig {
		var sig Signature
		if err := decodeStrictJSON(sigRaw, &sig); err != nil {
			return nil, &Error{Op: "read", Reason: "invalid signature.json", Err: err}
		}
		pkg.Signature = &sig
	}
	return pkg, nil
}

// ReadFile reads and parses a .mygopkg file without verifying its signature.
func ReadFile(path string) (*Package, error) {
	data, err := readFile(path)
	if err != nil {
		return nil, &Error{Op: "read", Reason: "read file", Err: err}
	}
	return Read(data)
}

// Verify checks the package structure, manifest compatibility, file hashes and
// Ed25519 signature against the host-provided trusted public keys. A missing
// signature, tampered content or untrusted key is rejected.
func (p *Package) Verify(trusted ...ed25519.PublicKey) error {
	if p == nil {
		return &Error{Op: "verify", Reason: "nil package"}
	}
	raw, err := manifestBytes(p)
	if err != nil {
		return &Error{Op: "verify", Reason: "marshal manifest", Err: err}
	}
	var m Manifest
	if err := decodeStrictJSON(raw, &m); err != nil {
		return &Error{Op: "verify", Reason: "invalid manifest bytes", Err: err}
	}
	if err := validateManifest(&m); err != nil {
		return &Error{Op: "verify", Reason: "invalid manifest", Err: err}
	}
	if p.Signature == nil {
		return &Error{Op: "verify", Reason: "missing signature"}
	}
	if p.Signature.Algorithm != "ed25519" {
		return &Error{Op: "verify", Reason: fmt.Sprintf("unsupported signature algorithm %q", p.Signature.Algorithm)}
	}
	sig, err := base64.StdEncoding.DecodeString(p.Signature.Signature)
	if err != nil || len(sig) != ed25519.SignatureSize {
		return &Error{Op: "verify", Reason: "invalid signature encoding"}
	}
	pubRaw, err := base64.StdEncoding.DecodeString(p.Signature.PublicKey)
	if err != nil || len(pubRaw) != ed25519.PublicKeySize {
		return &Error{Op: "verify", Reason: "invalid signer public key encoding"}
	}
	pub := ed25519.PublicKey(pubRaw)
	if len(trusted) == 0 {
		return &Error{Op: "verify", Reason: "no trusted public keys configured"}
	}
	trustedOK := false
	for _, k := range trusted {
		if len(k) == ed25519.PublicKeySize && bytes.Equal(k, pub) {
			trustedOK = true
			break
		}
	}
	if !trustedOK {
		return &Error{Op: "verify", Reason: "untrusted public key"}
	}
	if !ed25519.Verify(pub, signingPayload(raw), sig) {
		return &Error{Op: "verify", Reason: "invalid signature (manifest or package was tampered)"}
	}
	// Now verify manifest metadata/hashes and module header compatibility.
	if err := protocol.Validate(protocol.Meta{
		ProtocolVersion:  m.ProtocolVersion,
		MinEngineVersion: m.MinEngineVersion,
		ModuleID:         m.ModuleID,
	}); err != nil {
		return &Error{Op: "verify", Reason: "manifest protocol compatibility", Err: err}
	}
	modSum := sha256.Sum256(p.Module)
	if int64(len(p.Module)) != m.ModuleSize || hex.EncodeToString(modSum[:]) != m.ModuleSHA256 {
		return &Error{Op: "verify", Reason: "ui.js hash/size does not match manifest"}
	}
	if _, err := protocol.ValidateSource(p.Module, &protocol.Meta{
		ProtocolVersion:  m.ProtocolVersion,
		MinEngineVersion: m.MinEngineVersion,
		ModuleID:         m.ModuleID,
	}); err != nil {
		return &Error{Op: "verify", Reason: "module metadata incompatible with manifest", Err: err}
	}
	listed := make(map[string]ResourceEntry, len(m.Resources))
	for _, r := range m.Resources {
		listed[r.Path] = r
		data, ok := p.Resources[r.Path]
		if !ok {
			return &Error{Op: "verify", Reason: fmt.Sprintf("missing resource %q listed in manifest", r.Path)}
		}
		sum := sha256.Sum256(data)
		if int64(len(data)) != r.Size || hex.EncodeToString(sum[:]) != r.SHA256 {
			return &Error{Op: "verify", Reason: fmt.Sprintf("resource %q hash/size does not match manifest", r.Path)}
		}
	}
	for key := range p.Resources {
		if _, ok := listed[key]; !ok {
			return &Error{Op: "verify", Reason: fmt.Sprintf("unexpected resource %q not listed in manifest", key)}
		}
	}
	return nil
}

// Open reads and verifies an archive in one step.
func Open(data []byte, trusted ...ed25519.PublicKey) (*Package, error) {
	p, err := Read(data)
	if err != nil {
		return nil, err
	}
	if err := p.Verify(trusted...); err != nil {
		return nil, err
	}
	return p, nil
}

func validateManifest(m *Manifest) error {
	if m.FormatVersion != FormatVersion {
		return fmt.Errorf("unsupported formatVersion %d (want %d)", m.FormatVersion, FormatVersion)
	}
	if m.ProtocolVersion == 0 {
		return errors.New("missing protocolVersion")
	}
	if m.Entry != EntryName {
		return fmt.Errorf("unsupported entry %q (want %q)", m.Entry, EntryName)
	}
	if len(m.ModuleSHA256) != 64 {
		return errors.New("missing/invalid moduleSha256")
	}
	if m.ModuleSize <= 0 || m.ModuleSize > MaxModuleBytes {
		return fmt.Errorf("invalid moduleSize %d", m.ModuleSize)
	}
	if m.Resources == nil {
		return nil
	}
	if len(m.Resources) > MaxResources {
		return fmt.Errorf("too many resources (%d > %d)", len(m.Resources), MaxResources)
	}
	seen := make(map[string]bool, len(m.Resources))
	for i, r := range m.Resources {
		if _, err := validateResourcePath(r.Path); err != nil {
			return fmt.Errorf("resource %d: %w", i, err)
		}
		if seen[r.Path] {
			return fmt.Errorf("duplicate resource %q", r.Path)
		}
		seen[r.Path] = true
		if len(r.SHA256) != 64 {
			return fmt.Errorf("resource %q: invalid sha256", r.Path)
		}
		if r.Size < 0 || r.Size > MaxResourceBytes {
			return fmt.Errorf("resource %q: invalid size %d", r.Path, r.Size)
		}
	}
	return nil
}

func validateResourcePath(raw string) (string, error) {
	if raw == "" || len(raw) > MaxPathLength {
		return "", fmt.Errorf("resource path must be 1..%d chars: %q", MaxPathLength, raw)
	}
	if strings.ContainsAny(raw, "\\:") || strings.HasPrefix(raw, "/") || strings.HasPrefix(raw, ResourcesPrefix) {
		return "", fmt.Errorf("unsafe resource path %q", raw)
	}
	clean := path.Clean(raw)
	if clean != raw || clean == "." || clean == ".." || strings.HasPrefix(clean, "../") || strings.Contains(clean, "\x00") {
		return "", fmt.Errorf("unsafe resource path %q", raw)
	}
	return clean, nil
}

func decodeStrictJSON(data []byte, target any) error {
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	if err := dec.Decode(target); err != nil {
		return err
	}
	if dec.More() {
		return errors.New("trailing JSON data")
	}
	var extra any
	if err := dec.Decode(&extra); err != io.EOF {
		return errors.New("trailing JSON data")
	}
	return nil
}

func writeFileAtomic(path string, data []byte) error {
	dir := pathDir(path)
	if dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return err
		}
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		// Windows cannot always rename over an existing file; fall back to a
		// direct write, matching the CLI's manifest helper.
		_ = os.Remove(tmp)
		return os.WriteFile(path, data, 0o644)
	}
	return nil
}

func readFile(path string) ([]byte, error) {
	return os.ReadFile(path)
}

func pathDir(p string) string {
	for i := len(p) - 1; i >= 0; i-- {
		if p[i] == '/' || p[i] == '\\' {
			return p[:i]
		}
	}
	return ""
}
