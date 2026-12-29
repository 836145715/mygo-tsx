package mygotsx

import (
	"context"
	"sync"

	"mygotsx/reconciler"
)

// ctxLock is a context-aware mutex used to serialize Load/Reload/Close on an
// Instance. A waiting Reload can give up when its context is canceled instead
// of blocking behind a long-running Close/Reload.
type ctxLock struct {
	ch chan struct{}
}

func newCtxLock() *ctxLock {
	ch := make(chan struct{}, 1)
	ch <- struct{}{}
	return &ctxLock{ch: ch}
}

func (l *ctxLock) Lock(ctx context.Context) error {
	if ctx == nil {
		ctx = context.Background()
	}
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-l.ch:
		if err := ctx.Err(); err != nil {
			l.ch <- struct{}{}
			return err
		}
		return nil
	}
}

func (l *ctxLock) LockBackground() { _ = l.Lock(context.Background()) }

func (l *ctxLock) Unlock() { l.ch <- struct{}{} }

// stagedDispatcher buffers Session callbacks (initial UI batches) until a
// Reload swap commits. It lets a new Session be created and mounted while the
// old Session is still live, so a failure during Swapping can discard the
// staged Session and keep the old Session and UI completely intact. On Commit
// every buffered callback is forwarded to the real UI dispatcher in FIFO order
// after the old Session's cleanup has been posted.
type stagedDispatcher struct {
	mu         sync.Mutex
	target     reconciler.Dispatcher
	queue      []func()
	forwarding bool
	aborted    bool
}

func newStagedDispatcher(target reconciler.Dispatcher) *stagedDispatcher {
	return &stagedDispatcher{target: target}
}

func (s *stagedDispatcher) Post(fn func()) {
	if fn == nil {
		return
	}
	s.mu.Lock()
	if s.aborted {
		s.mu.Unlock()
		return
	}
	if s.forwarding {
		target := s.target
		s.mu.Unlock()
		target.Post(fn)
		return
	}
	s.queue = append(s.queue, fn)
	s.mu.Unlock()
}

// Commit switches to passthrough and flushes queued callbacks in order while
// holding the lock so concurrent Post calls cannot overtake queued work.
func (s *stagedDispatcher) Commit() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.aborted {
		s.queue = nil
		return
	}
	s.forwarding = true
	for len(s.queue) > 0 {
		q := s.queue
		s.queue = nil
		for _, fn := range q {
			s.target.Post(fn)
		}
	}
}

// Abort discards all buffered callbacks and ignores later posts.
func (s *stagedDispatcher) Abort() {
	s.mu.Lock()
	s.aborted = true
	s.queue = nil
	s.mu.Unlock()
}

// stagedErrorRecorder captures errors from a Session that is being staged for
// a Reload swap without touching the live instance error state or error card.
type stagedErrorRecorder struct {
	mu  sync.Mutex
	err error
}

func (r *stagedErrorRecorder) record(err error) {
	if err == nil {
		return
	}
	r.mu.Lock()
	if r.err == nil {
		r.err = err
	}
	r.mu.Unlock()
}

func (r *stagedErrorRecorder) take() error {
	r.mu.Lock()
	defer r.mu.Unlock()
	err := r.err
	r.err = nil
	return err
}
