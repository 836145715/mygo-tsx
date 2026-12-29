// Package protocol defines the versioned JS <-> Go bridge protocol for
// mygo-tsx: constants, operation structures, static module metadata and
// structured error types.
//
// This package contains no runtime logic and never imports MyGo or moejs so
// that it can be shared by the Go host, the runtime, the reconciler and the
// TypeScript toolchain's fixtures.
package protocol

// ProtocolVersion is the major bridge protocol version understood by this
// engine. Build artifacts declare it in their static metadata header; the
// engine refuses artifacts whose protocolVersion differs.
const ProtocolVersion = 1

// EngineVersion is the semantic version of the mygo-tsx engine used to check
// a build artifact's minEngineVersion.
const EngineVersion = "0.5.0"

// Limits enforced by the reconciler / bridge.
const (
	// MaxOpsPerBatch caps the number of operations accepted in one batchCommit.
	MaxOpsPerBatch = 10000
	// MaxNodesPerSession caps handle allocations in a single Session.
	MaxNodesPerSession = 200000
	// MaxStylesPerSession caps style registrations in a single Session.
	MaxStylesPerSession = 50000
	// MaxValueDepth caps nesting depth of JSON values carried in ops.
	MaxValueDepth = 64
)
