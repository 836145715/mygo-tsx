package runtime

import (
	"context"
	"errors"
	"fmt"
	"runtime/debug"
	"strings"
	"time"

	"github.com/MoeForge/moejs"
	"github.com/MoeForge/moejs/eventloop"

	"mygotsx/protocol"
)

// MapError converts a moejs / eventloop / host error into a mygo-tsx
// structured error. It never returns moejs types outward.
func MapError(err error, stage string, timeout time.Duration) error {
	if err == nil {
		return nil
	}
	// Structured errors (ours or embedded in a returned host error) win.
	var structured protocol.StructuredError
	if errors.As(err, &structured) {
		return err
	}
	var be *protocol.BridgeError
	if errors.As(err, &be) {
		return be
	}
	var pe *protocol.ProtocolError
	if errors.As(err, &pe) {
		return pe
	}
	var ce *protocol.CompileError
	if errors.As(err, &ce) {
		return ce
	}
	var re *protocol.RenderError
	if errors.As(err, &re) {
		return re
	}
	if errors.Is(err, protocol.ErrClosed) {
		return protocol.ErrClosed
	}
	if errors.Is(err, moejs.ErrMemoryLimit) {
		var mle *moejs.MemoryLimitError
		if errors.As(err, &mle) {
			return &protocol.MemoryLimitError{
				Limit:     mle.Limit,
				Allocated: mle.Allocated,
				Live:      mle.Live,
				Stack:     mle.Stack,
				Err:       err,
			}
		}
		return &protocol.MemoryLimitError{Err: err}
	}
	var mle *moejs.MemoryLimitError
	if errors.As(err, &mle) {
		return &protocol.MemoryLimitError{
			Limit:     mle.Limit,
			Allocated: mle.Allocated,
			Live:      mle.Live,
			Stack:     mle.Stack,
			Err:       err,
		}
	}
	var ie *moejs.InterruptedError
	if errors.As(err, &ie) {
		if ie.Value != nil {
			if cause, ok := ie.Value.(error); ok {
				var te *protocol.TimeoutError
				if errors.As(cause, &te) {
					return te
				}
				if errors.Is(cause, context.DeadlineExceeded) || errors.Is(cause, context.Canceled) {
					return &protocol.TimeoutError{Stage: stage, Duration: timeout, Err: cause}
				}
				if errors.Is(cause, eventloop.ErrTerminated) {
					if stage == "close" {
						return protocol.ErrClosed
					}
					return &protocol.RuntimeError{Message: "session terminated", Phase: stage, Cause: cause}
				}
				if errors.Is(cause, moejs.ErrMemoryLimit) {
					return MapError(cause, stage, timeout)
				}
				if structured, ok := cause.(protocol.StructuredError); ok {
					_ = structured
					return cause
				}
				return &protocol.RuntimeError{Message: cause.Error(), Phase: stage, Cause: cause}
			}
			if s, ok := ie.Value.(string); ok {
				return &protocol.RuntimeError{Message: "interrupted: " + s, Phase: stage, Cause: err}
			}
		}
		if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) {
			return &protocol.TimeoutError{Stage: stage, Duration: timeout, Err: err}
		}
		return &protocol.RuntimeError{Message: "interrupted", Phase: stage, Cause: err}
	}
	if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) {
		return &protocol.TimeoutError{Stage: stage, Duration: timeout, Err: err}
	}
	var se *moejs.SyntaxError
	if errors.As(err, &se) {
		return &protocol.CompileError{
			File: se.File, Line: se.Line, Column: se.Column, Message: se.Message, Err: err,
			Location: &protocol.SourceLocation{File: se.File, Line: se.Line, Column: se.Column},
		}
	}
	var reErr *moejs.ResolveError
	if errors.As(err, &reErr) {
		return &protocol.CompileError{
			File:    reErr.File,
			Line:    reErr.Line,
			Column:  reErr.Column,
			Message: reErr.Error(),
			Err:     err,
			Location: &protocol.SourceLocation{
				File: reErr.File, Line: reErr.Line, Column: reErr.Column,
			},
		}
	}
	var exc *moejs.Exception
	if errors.As(err, &exc) {
		// A host function returning a structured error is thrown back to JS
		// as an Error that unwraps to it; prefer the structured type.
		if inner := exc.Unwrap(); inner != nil {
			var innerStructured protocol.StructuredError
			if errors.As(inner, &innerStructured) {
				return inner
			}
		}
		msg := exc.Message()
		if msg == "" {
			msg = exc.Error()
		}
		return &protocol.RuntimeError{Message: msg, Stack: exc.Stack, Cause: exc, Phase: stage}
	}
	var internal *moejs.InternalError
	if errors.As(err, &internal) {
		return &protocol.RuntimeError{
			Message: fmt.Sprintf("internal runtime panic: %v", internal.Value),
			Stack:   string(internal.Stack),
			Cause:   err,
			Phase:   stage,
		}
	}
	return &protocol.RuntimeError{Message: err.Error(), Cause: err, Phase: stage}
}

// enrichExceptionStack fills Exception.Stack from the runtime stack trace when
// moejs did not attach it, so RuntimeError.Stack carries the JS source
// locations needed by source-map lookup.
func enrichExceptionStack(rt *moejs.Runtime, err error) error {
	if err == nil || rt == nil {
		return err
	}
	var exc *moejs.Exception
	if !errors.As(err, &exc) || exc.Stack != "" {
		return err
	}
	func() {
		defer func() { _ = recover() }()
		if st := rt.StackTrace(exc); st != "" {
			exc.Stack = st
		}
	}()
	return err
}

// panicError converts a recovered panic into a structured RuntimeError.
func panicError(r any, stage string) error {
	if r == nil {
		return nil
	}
	if err, ok := r.(error); ok {
		var structured protocol.StructuredError
		if errors.As(err, &structured) {
			return err
		}
	}
	return &protocol.RuntimeError{
		Message: fmt.Sprintf("panic in %s: %v", stage, r),
		Stack:   string(debug.Stack()),
		Phase:   stage,
	}
}

func trimStack(s string) string {
	if len(s) > 8192 {
		return s[:8192] + "\n...(truncated)"
	}
	return strings.TrimSpace(s)
}
