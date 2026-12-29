package mygotsx

import (
	"crypto/ed25519"
	"os"
	"path/filepath"

	"mygotsx/archive"
	"mygotsx/protocol"
)

// ModuleSource describes a compiled ES module artifact. Source bytes may be
// provided directly (FromBytes) or read from a file (FromFile / File). Meta
// optionally supplies static protocol metadata when the source has no magic
// comment; if both exist they must agree.
type ModuleSource struct {
	// Name is the module/filename used in errors and stack traces.
	Name string
	// Source is the module bytes. When nil and File is set, Load reads File.
	Source []byte
	// File is an optional path read at Load time when Source is nil.
	File string
	// Meta is optional static metadata (sidecar).
	Meta *protocol.Meta
	// Archive optionally holds a signed .mygopkg archive. When set, Load
	// verifies it against TrustedKeys, extracts ui.js and uses the manifest
	// metadata before compiling (Source/File are ignored).
	Archive []byte
	// TrustedKeys is the host-provided Ed25519 public key trust set used to
	// verify Archive. An empty set rejects the archive.
	TrustedKeys []ed25519.PublicKey
}

// FromArchiveBytes creates a ModuleSource from in-memory signed archive bytes.
// The archive is verified immediately; Load/Reload verify it again.
func FromArchiveBytes(data []byte, trustedKeys ...ed25519.PublicKey) (ModuleSource, error) {
	pkg, err := archive.Open(data, trustedKeys...)
	if err != nil {
		return ModuleSource{}, err
	}
	meta := &protocol.Meta{
		ProtocolVersion:  pkg.Manifest.ProtocolVersion,
		MinEngineVersion: pkg.Manifest.MinEngineVersion,
		ModuleID:         pkg.Manifest.ModuleID,
	}
	name := pkg.Manifest.ModuleID
	if name == "" {
		name = archive.EntryName
	}
	return ModuleSource{
		Name:        name,
		Source:      append([]byte(nil), pkg.Module...),
		Meta:        meta,
		Archive:     append([]byte(nil), data...),
		TrustedKeys: append([]ed25519.PublicKey(nil), trustedKeys...),
	}, nil
}

// FromPackageFile reads a .mygopkg archive from path, verifies its signature
// against trustedKeys and returns a ModuleSource suitable for Engine.Load /
// Instance.Reload.
func FromPackageFile(path string, trustedKeys ...ed25519.PublicKey) (ModuleSource, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return ModuleSource{}, &protocol.CompileError{File: path, Message: "cannot read package file", Err: err}
	}
	src, err := FromArchiveBytes(data, trustedKeys...)
	if err != nil {
		return ModuleSource{}, err
	}
	if src.Name == archive.EntryName || src.Name == "" {
		src.Name = filepath.Base(path)
	}
	src.File = path
	return src, nil
}

// FromBytes returns a ModuleSource from in-memory bytes with the default
// module name "ui.js".
func FromBytes(src []byte) ModuleSource {
	return ModuleSource{Name: "ui.js", Source: src}
}

// FromBytesNamed returns a ModuleSource from in-memory bytes with name.
func FromBytesNamed(name string, src []byte) ModuleSource {
	return ModuleSource{Name: name, Source: src}
}

// FromFile reads path and returns a ModuleSource named after its base name.
func FromFile(path string) (ModuleSource, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return ModuleSource{}, &protocol.CompileError{File: path, Message: "cannot read module file", Err: err}
	}
	name := filepath.Base(path)
	return ModuleSource{Name: name, Source: data, File: path}, nil
}

// readAndValidateSource resolves a ModuleSource (including archive
// verification and static metadata checks) into the module name, bytes and
// validated static metadata to compile. It does not execute any module code.
func (ins *Instance) readAndValidateSource(src ModuleSource) (string, []byte, protocol.Meta, error) {
	data := src.Source
	name := src.Name
	var override *protocol.Meta
	if len(src.Archive) > 0 {
		pkg, err := archive.Open(src.Archive, src.TrustedKeys...)
		if err != nil {
			return "", nil, protocol.Meta{}, err
		}
		data = pkg.Module
		name = src.Name
		if name == "" {
			if pkg.Manifest.ModuleID != "" {
				name = pkg.Manifest.ModuleID
			} else {
				name = archive.EntryName
			}
		}
		archMeta := protocol.Meta{
			ProtocolVersion:  pkg.Manifest.ProtocolVersion,
			MinEngineVersion: pkg.Manifest.MinEngineVersion,
			ModuleID:         pkg.Manifest.ModuleID,
		}
		if src.Meta != nil {
			if src.Meta.ProtocolVersion != 0 && src.Meta.ProtocolVersion != archMeta.ProtocolVersion {
				return "", nil, protocol.Meta{}, &protocol.ProtocolError{Reason: "ModuleSource.Meta conflicts with archive manifest", ExpectedVersion: archMeta.ProtocolVersion, ActualVersion: src.Meta.ProtocolVersion}
			}
			if src.Meta.MinEngineVersion != "" && archMeta.MinEngineVersion != "" && src.Meta.MinEngineVersion != archMeta.MinEngineVersion {
				return "", nil, protocol.Meta{}, &protocol.ProtocolError{Reason: "ModuleSource.Meta conflicts with archive manifest", MinEngineVersion: archMeta.MinEngineVersion, EngineVersion: src.Meta.MinEngineVersion}
			}
			if archMeta.MinEngineVersion == "" {
				archMeta.MinEngineVersion = src.Meta.MinEngineVersion
			}
			if archMeta.ModuleID == "" {
				archMeta.ModuleID = src.Meta.ModuleID
			}
		}
		override = &archMeta
	} else {
		if len(data) == 0 && src.File != "" {
			b, err := os.ReadFile(src.File)
			if err != nil {
				return "", nil, protocol.Meta{}, &protocol.CompileError{File: src.File, Message: "cannot read module file", Err: err}
			}
			data = b
		}
		override = src.Meta
	}
	if len(data) == 0 {
		return "", nil, protocol.Meta{}, &protocol.CompileError{File: src.Name, Message: "empty module source"}
	}
	meta, err := protocol.ValidateSource(data, override)
	if err != nil {
		return "", nil, protocol.Meta{}, err
	}
	if name == "" {
		name = "ui.js"
	}
	return name, data, meta, nil
}
