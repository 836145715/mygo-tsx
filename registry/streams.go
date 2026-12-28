package registry

import "sync"

// Stream is an Engine-owned high-frequency data channel for custom widgets
// (the data plane). A host creates one with Engine.NewStream() / NewStream and
// passes its integer ID to TSX as a streamId / sourceId prop; the TSX side
// never sees the payloads. Go code calls Push/PushString from any goroutine;
// subscribers are invoked synchronously in the caller's goroutine (widgets
// normally wrap delivery with the UI dispatcher via SubscribeStream), so
// subscribers must not block and should not touch UI state without posting to
// the UI thread.
//
// A Stream is bound to the Engine that created it: a widget registered on
// another Engine cannot resolve its ID. IDs are per Engine and start at 1.
type Stream struct {
	id uint32

	mu      sync.Mutex
	subs    map[uint64]func([]byte)
	nextSub uint64
	closed  bool
	pushes  uint64
}

func newStream(id uint32) *Stream {
	return &Stream{id: id, subs: make(map[uint64]func([]byte))}
}

// ID returns the integer handle passed to widgets (streamId/sourceId).
func (s *Stream) ID() uint32 {
	if s == nil {
		return 0
	}
	return s.id
}

// Push delivers a copy of data to every current subscriber. Safe from any
// goroutine. Pushing to a closed stream is a no-op. Subscriber panics are
// recovered so one bad widget cannot crash the host.
func (s *Stream) Push(data []byte) {
	if s == nil {
		return
	}
	payload := append([]byte(nil), data...)
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return
	}
	s.pushes++
	type sub struct {
		id uint64
		fn func([]byte)
	}
	list := make([]sub, 0, len(s.subs))
	for id, fn := range s.subs {
		list = append(list, sub{id: id, fn: fn})
	}
	s.mu.Unlock()
	for _, item := range list {
		func() {
			defer func() { _ = recover() }()
			item.fn(payload)
		}()
	}
}

// PushString is Push for a string payload.
func (s *Stream) PushString(v string) { s.Push([]byte(v)) }

// Subscribe registers fn for future pushes and returns an idempotent
// unsubscribe function. Subscribers added after Close are ignored and get a
// no-op unsubscribe.
func (s *Stream) Subscribe(fn func([]byte)) func() {
	if s == nil || fn == nil {
		return func() {}
	}
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return func() {}
	}
	s.nextSub++
	id := s.nextSub
	s.subs[id] = fn
	s.mu.Unlock()
	var once sync.Once
	return func() {
		once.Do(func() {
			s.mu.Lock()
			delete(s.subs, id)
			s.mu.Unlock()
		})
	}
}

// Close drops all subscribers and makes future pushes no-ops. It does not
// invalidate the ID for new Streams (Engine IDs are monotonic).
func (s *Stream) Close() {
	if s == nil {
		return
	}
	s.mu.Lock()
	s.closed = true
	s.subs = make(map[uint64]func([]byte))
	s.mu.Unlock()
}

// Pushes returns the number of successful Push calls.
func (s *Stream) Pushes() uint64 {
	if s == nil {
		return 0
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.pushes
}

// Subscribers returns the current subscriber count.
func (s *Stream) Subscribers() int {
	if s == nil {
		return 0
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.subs)
}
