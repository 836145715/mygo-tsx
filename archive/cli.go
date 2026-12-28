package archive

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

type multiFlag []string

func (m *multiFlag) String() string { return strings.Join(*m, ",") }
func (m *multiFlag) Set(v string) error {
	*m = append(*m, v)
	return nil
}

// RunCLI implements the `mygopkg` command: pack, verify and keygen. It never
// writes private keys into archives and has no implicit trust store; callers
// pass explicit public key files to verify.
func RunCLI(args []string, stdout, stderr io.Writer) int {
	if len(args) == 0 {
		printCLIUsage(stderr)
		return 2
	}
	switch args[0] {
	case "pack":
		return cliPack(args[1:], stdout, stderr)
	case "verify":
		return cliVerify(args[1:], stdout, stderr)
	case "keygen":
		return cliKeygen(args[1:], stdout, stderr)
	case "help", "-h", "--help":
		printCLIUsage(stdout)
		return 0
	default:
		fmt.Fprintf(stderr, "mygopkg: unknown command %q\n", args[0])
		printCLIUsage(stderr)
		return 2
	}
}

func printCLIUsage(w io.Writer) {
	fmt.Fprint(w, `mygopkg - mygo-tsx archive packer and Ed25519 verifier

Usage:
  mygopkg pack --module <dist/ui.js> --out <plugin.mygopkg>
               [--name <name>] [--version <ver>] [--module-id <id>]
               [--min-engine <semver>] [--resource <key=file> ...]
               [--key <private-key.pem>]
  mygopkg verify --package <plugin.mygopkg> --key <public-key.pem> [--key ...]
  mygopkg keygen [--private <private.pem>] [--public <public.pem>]

Notes:
  - Private keys are read only for pack and are never stored in the package.
  - verify requires at least one explicitly trusted public key.
  - Keys accept PKCS#8/PKIX PEM, or base64/hex raw Ed25519 key bytes.
`)
}

func cliPack(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("pack", flag.ContinueOnError)
	fs.SetOutput(stderr)
	modulePath := fs.String("module", "", "compiled ui.js path")
	outPath := fs.String("out", "", "output .mygopkg path")
	name := fs.String("name", "", "package name")
	version := fs.String("version", "", "package version")
	moduleID := fs.String("module-id", "", "module id")
	minEngine := fs.String("min-engine", "", "minimum engine semver")
	keyPath := fs.String("key", "", "Ed25519 private key file (optional)")
	var resources multiFlag
	fs.Var(&resources, "resource", "resource key=file (repeatable)")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	if *modulePath == "" || *outPath == "" {
		fmt.Fprintln(stderr, "mygopkg pack: --module and --out are required")
		return 2
	}
	mod, err := os.ReadFile(*modulePath)
	if err != nil {
		fmt.Fprintf(stderr, "mygopkg pack: read module: %v\n", err)
		return 1
	}
	res := make(map[string][]byte)
	for _, spec := range resources {
		key, file, ok := strings.Cut(spec, "=")
		if !ok || key == "" || file == "" {
			fmt.Fprintf(stderr, "mygopkg pack: --resource expects key=file, got %q\n", spec)
			return 2
		}
		data, err := os.ReadFile(file)
		if err != nil {
			fmt.Fprintf(stderr, "mygopkg pack: read resource %s: %v\n", file, err)
			return 1
		}
		res[key] = data
	}
	pkg, err := Create(CreateMeta{
		MinEngineVersion: *minEngine,
		ModuleID:         *moduleID,
		Name:             *name,
		Version:          *version,
	}, mod, res)
	if err != nil {
		fmt.Fprintf(stderr, "mygopkg pack: %v\n", err)
		return 1
	}
	if *keyPath != "" {
		priv, err := loadPrivateKeyFile(*keyPath)
		if err != nil {
			fmt.Fprintf(stderr, "mygopkg pack: private key: %v\n", err)
			return 1
		}
		if err := pkg.Sign(priv); err != nil {
			fmt.Fprintf(stderr, "mygopkg pack: sign: %v\n", err)
			return 1
		}
	} else {
		fmt.Fprintln(stderr, "mygopkg pack: warning: packing without --key (unsigned archive; verify will reject it)")
	}
	data, err := pkg.Bytes()
	if err != nil {
		fmt.Fprintf(stderr, "mygopkg pack: %v\n", err)
		return 1
	}
	if dir := filepath.Dir(*outPath); dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			fmt.Fprintf(stderr, "mygopkg pack: %v\n", err)
			return 1
		}
	}
	if err := writeFileAtomic(*outPath, data); err != nil {
		fmt.Fprintf(stderr, "mygopkg pack: write: %v\n", err)
		return 1
	}
	signed := pkg.Signature != nil
	fmt.Fprintf(stdout, "mygopkg: packed %s (%d bytes, %d resources, signed=%v)\n", *outPath, len(data), len(res), signed)
	return 0
}

func cliVerify(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("verify", flag.ContinueOnError)
	fs.SetOutput(stderr)
	pkgPath := fs.String("package", "", "archive path")
	var keys multiFlag
	fs.Var(&keys, "key", "trusted Ed25519 public key file (repeatable)")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	if *pkgPath == "" || len(keys) == 0 {
		fmt.Fprintln(stderr, "mygopkg verify: --package and at least one --key are required")
		return 2
	}
	data, err := os.ReadFile(*pkgPath)
	if err != nil {
		fmt.Fprintf(stderr, "mygopkg verify: read package: %v\n", err)
		return 1
	}
	trusted := make([]ed25519.PublicKey, 0, len(keys))
	for _, kp := range keys {
		pub, err := loadPublicKeyFile(kp)
		if err != nil {
			fmt.Fprintf(stderr, "mygopkg verify: public key %s: %v\n", kp, err)
			return 1
		}
		trusted = append(trusted, pub)
	}
	pkg, err := Open(data, trusted...)
	if err != nil {
		fmt.Fprintf(stderr, "mygopkg verify: %v\n", err)
		return 1
	}
	fmt.Fprintf(stdout, "mygopkg: verified %s (name=%q version=%q moduleId=%q format=%d protocol=%d minEngine=%q keyId=%s resources=%d)\n",
		*pkgPath, pkg.Manifest.Name, pkg.Manifest.Version, pkg.Manifest.ModuleID,
		pkg.Manifest.FormatVersion, pkg.Manifest.ProtocolVersion, pkg.Manifest.MinEngineVersion,
		pkg.Signature.KeyID, len(pkg.Resources))
	return 0
}

func cliKeygen(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("keygen", flag.ContinueOnError)
	fs.SetOutput(stderr)
	privPath := fs.String("private", "private.pem", "private key output path")
	pubPath := fs.String("public", "public.pem", "public key output path")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		fmt.Fprintf(stderr, "mygopkg keygen: %v\n", err)
		return 1
	}
	privDER, err := x509.MarshalPKCS8PrivateKey(priv)
	if err != nil {
		fmt.Fprintf(stderr, "mygopkg keygen: %v\n", err)
		return 1
	}
	pubDER, err := x509.MarshalPKIXPublicKey(pub)
	if err != nil {
		fmt.Fprintf(stderr, "mygopkg keygen: %v\n", err)
		return 1
	}
	if err := os.WriteFile(*privPath, pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: privDER}), 0o600); err != nil {
		fmt.Fprintf(stderr, "mygopkg keygen: write private key: %v\n", err)
		return 1
	}
	if err := os.WriteFile(*pubPath, pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: pubDER}), 0o644); err != nil {
		fmt.Fprintf(stderr, "mygopkg keygen: write public key: %v\n", err)
		return 1
	}
	fmt.Fprintf(stdout, "mygopkg: wrote %s and %s (keyId=%s)\n", *privPath, *pubPath, KeyID(pub))
	return 0
}

func loadPrivateKeyFile(path string) (ed25519.PrivateKey, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	return ParsePrivateKey(data)
}

func loadPublicKeyFile(path string) (ed25519.PublicKey, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	return ParsePublicKey(data)
}

// ParsePrivateKey accepts PKCS#8 PEM, raw 32-byte seed or 64-byte private key
// encoded as base64 or hex.
func ParsePrivateKey(data []byte) (ed25519.PrivateKey, error) {
	trimmed := strings.TrimSpace(string(data))
	if strings.Contains(trimmed, "-----BEGIN") {
		block, _ := pem.Decode(data)
		if block == nil {
			return nil, fmt.Errorf("invalid PEM data")
		}
		if k, err := x509.ParsePKCS8PrivateKey(block.Bytes); err == nil {
			if priv, ok := k.(ed25519.PrivateKey); ok {
				return priv, nil
			}
			return nil, fmt.Errorf("PEM key is %T, not Ed25519", k)
		}
		if block.Type == "ED25519 PRIVATE KEY" && len(block.Bytes) == ed25519.PrivateKeySize {
			return ed25519.PrivateKey(append([]byte(nil), block.Bytes...)), nil
		}
		if block.Type == "ED25519 PRIVATE KEY" && len(block.Bytes) == ed25519.SeedSize {
			return ed25519.NewKeyFromSeed(block.Bytes), nil
		}
		return nil, fmt.Errorf("unsupported private key PEM block %q", block.Type)
	}
	raw, err := decodeRawKey(trimmed)
	if err != nil {
		return nil, err
	}
	switch len(raw) {
	case ed25519.SeedSize:
		return ed25519.NewKeyFromSeed(raw), nil
	case ed25519.PrivateKeySize:
		return ed25519.PrivateKey(raw), nil
	default:
		return nil, fmt.Errorf("Ed25519 private key must be 32 or 64 bytes, got %d", len(raw))
	}
}

// ParsePublicKey accepts PKIX PEM or raw 32-byte Ed25519 public key encoded as
// base64 or hex.
func ParsePublicKey(data []byte) (ed25519.PublicKey, error) {
	trimmed := strings.TrimSpace(string(data))
	if strings.Contains(trimmed, "-----BEGIN") {
		block, _ := pem.Decode(data)
		if block == nil {
			return nil, fmt.Errorf("invalid PEM data")
		}
		if k, err := x509.ParsePKIXPublicKey(block.Bytes); err == nil {
			if pub, ok := k.(ed25519.PublicKey); ok {
				return pub, nil
			}
			return nil, fmt.Errorf("PEM key is %T, not Ed25519", k)
		}
		if len(block.Bytes) == ed25519.PublicKeySize {
			return ed25519.PublicKey(append([]byte(nil), block.Bytes...)), nil
		}
		return nil, fmt.Errorf("unsupported public key PEM block %q", block.Type)
	}
	raw, err := decodeRawKey(trimmed)
	if err != nil {
		return nil, err
	}
	if len(raw) != ed25519.PublicKeySize {
		return nil, fmt.Errorf("Ed25519 public key must be 32 bytes, got %d", len(raw))
	}
	return ed25519.PublicKey(raw), nil
}

func decodeRawKey(s string) ([]byte, error) {
	if b, err := base64.StdEncoding.DecodeString(s); err == nil && len(b) > 0 {
		return b, nil
	}
	if b, err := base64.RawStdEncoding.DecodeString(s); err == nil && len(b) > 0 {
		return b, nil
	}
	if b, err := hex.DecodeString(s); err == nil && len(b) > 0 {
		return b, nil
	}
	return nil, fmt.Errorf("key is neither PEM nor base64/hex")
}
