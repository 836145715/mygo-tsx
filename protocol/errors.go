package protocol

import (
	"errors"
	"fmt"
	"time"
)

// Error codes reported by structured errors. They are stable strings suitable
// for host logs and AI repair loops.
const (
	CodeCompile     = "compile"
	CodeProtocol    = "protocol"
	CodeRuntime     = "runtime"
	CodeTimeout     = "timeout"
	CodeMemoryLimit = "memory_limit"
	CodeBridge      = "bridge"
	CodeRender      = "render"
	CodeArchive     = "archive"
	CodeClosed      = "closed"
	CodeHotUpdate   = "hot_update"
)

// ErrClosed is returned by Instance operations after Close.
var ErrClosed = errors.New("mygotsx: instance is closed")

// SourceLocation identifies a source file position (1-based line and column).
// CompileError.Location records the compile-time TSX/JS location reported by
// the compiler; RuntimeError.Location records a runtime-mapped location
// resolved from a JS stack frame through HMR source maps. Keeping separate
// fields preserves the distinction between compile diagnostics and runtime
// stack mapping, while both use the same shape for host logs and DevTools.
type SourceLocation struct {
	File   string `json:"file,omitempty"`
	Line   int    `json:"line,omitempty"`
	Column int    `json:"column,omitempty"`
}

// IsZero reports whether the location has no file or line information.
func (l SourceLocation) IsZero() bool { return l.File == "" && l.Line == 0 && l.Column == 0 }

// String formats the location as file:line:column (omitting missing parts).
func (l SourceLocation) String() string {
	if l.File == "" {
		if l.Line <= 0 {
			return ""
		}
		if l.Column > 0 {
			return fmt.Sprintf("%d:%d", l.Line, l.Column)
		}
		return fmt.Sprintf("%d", l.Line)
	}
	if l.Line <= 0 {
		return l.File
	}
	if l.Column > 0 {
		return fmt.Sprintf("%s:%d:%d", l.File, l.Line, l.Column)
	}
	return fmt.Sprintf("%s:%d", l.File, l.Line)
}

// StructuredError is implemented by every structured error type in this
// package. Code identifies the category (compile, protocol, runtime, ...).
type StructuredError interface {
	error
	Code() string
}

// ProtocolError reports a static metadata mismatch, a missing/invalid header
// or an unsupported protocol/engine version. It is returned before any
// untrusted module code is executed.
type ProtocolError struct {
	Reason           string
	ExpectedVersion  int
	ActualVersion    int
	MinEngineVersion string
	EngineVersion    string
	Source           string
	Err              error
}

func (e *ProtocolError) Code() string { return CodeProtocol }
func (e *ProtocolError) Error() string {
	if e == nil {
		return "<nil>"
	}
	if e.Reason != "" {
		if e.Err != nil {
			return "protocol error: " + e.Reason + ": " + e.Err.Error()
		}
		return "protocol error: " + e.Reason
	}
	return "protocol error"
}
func (e *ProtocolError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// CompileError reports a JavaScript/TypeScript syntax or linking error. It
// maps moejs syntax/resolve errors but never exposes moejs types.
type CompileError struct {
	File    string
	Line    int
	Column  int
	Message string
	Err     error
	// Location carries the same compile position in the unified
	// SourceLocation shape; compile locations are never source-map mapped.
	Location *SourceLocation
}

func (e *CompileError) Code() string { return CodeCompile }
func (e *CompileError) Error() string {
	if e == nil {
		return "<nil>"
	}
	loc := ""
	if e.File != "" {
		loc = e.File
		if e.Line > 0 {
			loc += fmt.Sprintf(":%d", e.Line)
			if e.Column > 0 {
				loc += fmt.Sprintf(":%d", e.Column)
			}
		}
		loc += ": "
	}
	if e.Message != "" {
		return "compile error: " + loc + e.Message
	}
	if e.Err != nil {
		return "compile error: " + loc + e.Err.Error()
	}
	return "compile error"
}
func (e *CompileError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// RuntimeError reports an uncaught JavaScript exception or an error raised
// by a module's top-level code or event callback.
type RuntimeError struct {
	Message string
	Stack   string
	Cause   error
	Phase   string
	// Location is the runtime-mapped TSX source location resolved from Stack
	// through HMR source maps (DevMode only). Stack remains the original JS
	// stack; MappedStack holds the stack with mapped frame locations, set only
	// when at least one frame mapped successfully.
	Location    *SourceLocation
	MappedStack string
}

func (e *RuntimeError) Code() string { return CodeRuntime }
func (e *RuntimeError) Error() string {
	if e == nil {
		return "<nil>"
	}
	msg := e.Message
	if msg == "" && e.Cause != nil {
		msg = e.Cause.Error()
	}
	if msg == "" {
		msg = "runtime error"
	}
	if e.Phase != "" {
		return "runtime error (" + e.Phase + "): " + msg
	}
	return "runtime error: " + msg
}
func (e *RuntimeError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Cause
}

// TimeoutError reports that a synchronous task exceeded EngineOptions.ExecTimeout
// (or a load context deadline).
type TimeoutError struct {
	Stage    string
	Duration time.Duration
	Err      error
}

func (e *TimeoutError) Code() string { return CodeTimeout }
func (e *TimeoutError) Error() string {
	if e == nil {
		return "<nil>"
	}
	stage := e.Stage
	if stage == "" {
		stage = "task"
	}
	if e.Duration > 0 {
		return fmt.Sprintf("timeout error (%s): exceeded %s", stage, e.Duration)
	}
	return fmt.Sprintf("timeout error (%s)", stage)
}
func (e *TimeoutError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// MemoryLimitError reports that JavaScript exceeded the configured memory
// limit. It mirrors the fields of moejs's memory limit error without exposing
// its type.
type MemoryLimitError struct {
	Limit     int64
	Allocated int64
	Live      int64
	Stack     string
	Err       error
}

func (e *MemoryLimitError) Code() string { return CodeMemoryLimit }
func (e *MemoryLimitError) Error() string {
	if e == nil {
		return "<nil>"
	}
	return fmt.Sprintf("memory limit error: limit %d bytes, live %d bytes, allocated %d bytes", e.Limit, e.Live, e.Allocated)
}
func (e *MemoryLimitError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// BridgeError reports an invalid handle, malformed operation or bad bridge
// argument.
type BridgeError struct {
	Op     string
	Handle uint32
	Reason string
	Err    error
}

func (e *BridgeError) Code() string { return CodeBridge }
func (e *BridgeError) Error() string {
	if e == nil {
		return "<nil>"
	}
	s := "bridge error"
	if e.Op != "" {
		s += " (" + e.Op + ")"
	}
	if e.Handle != 0 {
		s += fmt.Sprintf(" handle=%d", e.Handle)
	}
	if e.Reason != "" {
		s += ": " + e.Reason
	}
	if e.Err != nil {
		s += ": " + e.Err.Error()
	}
	return s
}
func (e *BridgeError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// RenderError reports a failure in the MyGo renderer or an unsupported
// widget/property.
type RenderError struct {
	NodeType string
	NodeID   uint32
	Prop     string
	Path     string // component path from root to the failing node, e.g. "Column > Row > Button"
	Message  string
	Err      error
}

func (e *RenderError) Code() string { return CodeRender }
func (e *RenderError) Error() string {
	if e == nil {
		return "<nil>"
	}
	s := "render error"
	if e.NodeType != "" {
		s += " [" + e.NodeType + "]"
	}
	if e.NodeID != 0 {
		s += fmt.Sprintf(" node=%d", e.NodeID)
	}
	if e.Prop != "" {
		s += " prop=" + e.Prop
	}
	if e.Path != "" {
		s += " at " + e.Path
	}
	if e.Message != "" {
		s += ": " + e.Message
	}
	if e.Err != nil {
		s += ": " + e.Err.Error()
	}
	return s
}
func (e *RenderError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// ReloadError wraps a failure from Instance.Reload with the reload stage,
// attempt number and last successful generation. It implements
// StructuredError by delegating Code() to the wrapped error and Unwrap()
// exposes the original structured error for errors.As/errors.Is.
type ReloadError struct {
	// Stage is one of the ReloadStage* constants describing where the reload
	// stopped (for example "meta", "compile", "session" or "mount").
	Stage string
	// Attempt is the monotonic reload attempt counter for the instance.
	Attempt uint64
	// Generation is the last successful session generation at the time of
	// the failure (the old generation is retained when rollback succeeds).
	Generation uint64
	Err        error
}

// Reload stages reported in ReloadError.Stage and Instance diagnostics.
const (
	ReloadStagePrecheck = "precheck"
	ReloadStageSource   = "source"
	ReloadStageArchive  = "archive"
	ReloadStageMeta     = "meta"
	ReloadStageModule   = "module"
	ReloadStageCompile  = "compile"
	ReloadStageState    = "state"
	ReloadStageSession  = "session"
	ReloadStageMount    = "mount"
	ReloadStageSwap     = "swap"
	ReloadStageCancel   = "cancel"
	ReloadStageClosed   = "closed"
)

// HotUpdateError wraps a failure from Session.ApplyHotUpdate /
// Instance.HotUpdate with the update stage and last successful HMR
// generation. It unwraps to the original structured error so errors.As still
// reaches *protocol.CompileError / *protocol.RuntimeError / *protocol.TimeoutError.
type HotUpdateError struct {
	// Stage is one of the HotUpdateStage* constants.
	Stage string
	// Generation is the last successful HMR generation when the update failed.
	Generation uint64
	Err        error
}

// HotUpdate stages reported in HotUpdateError.Stage and diagnostics.
const (
	HotUpdateStagePrecheck   = "precheck"
	HotUpdateStageSource     = "source"
	HotUpdateStageCapability = "capability"
	HotUpdateStageCompile    = "compile"
	HotUpdateStageScript     = "script"
	HotUpdateStageCancel     = "cancel"
	HotUpdateStageClosed     = "closed"
)

func (e *HotUpdateError) Code() string {
	if e == nil || e.Err == nil {
		return CodeHotUpdate
	}
	if code := CodeOf(e.Err); code != "" {
		return code
	}
	return CodeHotUpdate
}
func (e *HotUpdateError) Error() string {
	if e == nil {
		return "<nil>"
	}
	stage := e.Stage
	if stage == "" {
		stage = "unknown"
	}
	msg := "hot update failed (" + stage + ")"
	if e.Err != nil {
		msg += ": " + e.Err.Error()
	}
	return msg
}
func (e *HotUpdateError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// HotUpdateStageOf returns the hot-update stage of err when it wraps a
// HotUpdateError.
func HotUpdateStageOf(err error) string {
	var he *HotUpdateError
	if errors.As(err, &he) {
		return he.Stage
	}
	return ""
}

func (e *ReloadError) Code() string {
	if e == nil || e.Err == nil {
		return ""
	}
	return CodeOf(e.Err)
}
func (e *ReloadError) Error() string {
	if e == nil {
		return "<nil>"
	}
	stage := e.Stage
	if stage == "" {
		stage = "unknown"
	}
	msg := "reload failed"
	if stage != "" {
		msg += " (" + stage + ")"
	}
	if e.Err != nil {
		msg += ": " + e.Err.Error()
	}
	return msg
}
func (e *ReloadError) Unwrap() error {
	if e == nil {
		return nil
	}
	return e.Err
}

// ReloadStageOf returns the reload stage of err when it wraps a ReloadError.
func ReloadStageOf(err error) string {
	var re *ReloadError
	if errors.As(err, &re) {
		return re.Stage
	}
	return ""
}

// CodeOf returns the structured error code of err (or "" when err is not a
// StructuredError).
func CodeOf(err error) string {
	var se StructuredError
	if errors.As(err, &se) {
		return se.Code()
	}
	if errors.Is(err, ErrClosed) {
		return CodeClosed
	}
	return ""
}
