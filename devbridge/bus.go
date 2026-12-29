package devbridge

import (
	"errors"
	"sync"
)

// Handler receives a build result event. It is called synchronously by
// Publish; handlers should not block the builder (offload Reload/Apply to a
// host goroutine or queue when needed).
type Handler func(Event)

type handlerEntry struct {
	id int
	fn Handler
}

// Bus is a thread-safe in-process notification hub between a builder/dev
// server and one or more hosts. It offers both callback subscriptions
// (OnBuild) and buffered channel subscriptions (Subscribe).
type Bus struct {
	mu       sync.Mutex
	handlers []handlerEntry
	chans    map[int]chan Event
	nextID   int
	closed   bool
}

// NewBus creates an empty notification bus.
func NewBus() *Bus {
	return &Bus{
		chans: make(map[int]chan Event),
	}
}

// OnBuild registers a callback invoked for every published event. The returned
// function unsubscribes idempotently.
func (b *Bus) OnBuild(fn Handler) func() {
	if b == nil || fn == nil {
		return func() {}
	}
	b.mu.Lock()
	if b.closed {
		b.mu.Unlock()
		return func() {}
	}
	b.nextID++
	id := b.nextID
	b.handlers = append(b.handlers, handlerEntry{id: id, fn: fn})
	b.mu.Unlock()
	var once sync.Once
	return func() {
		once.Do(func() {
			b.mu.Lock()
			kept := b.handlers[:0]
			for _, h := range b.handlers {
				if h.id != id {
					kept = append(kept, h)
				}
			}
			b.handlers = kept
			b.mu.Unlock()
		})
	}
}

// Subscribe returns a buffered channel receiving published events and an
// idempotent unsubscribe/close function. buffer <= 0 defaults to 16. If a slow
// consumer fills the channel the oldest pending event is dropped so the
// publisher never blocks; the newest event is always kept. Publish never closes
// subscriber channels; unsubscribe does not close the channel either to avoid
// send-on-closed races, and callers should stop selecting after unsubscribing.
func (b *Bus) Subscribe(buffer int) (<-chan Event, func()) {
	if b == nil {
		ch := make(chan Event)
		close(ch)
		return ch, func() {}
	}
	if buffer <= 0 {
		buffer = 16
	}
	ch := make(chan Event, buffer)
	b.mu.Lock()
	if b.closed {
		b.mu.Unlock()
		return ch, func() {}
	}
	b.nextID++
	id := b.nextID
	b.chans[id] = ch
	b.mu.Unlock()
	var once sync.Once
	return ch, func() {
		once.Do(func() {
			b.mu.Lock()
			delete(b.chans, id)
			b.mu.Unlock()
		})
	}
}

// Publish validates and delivers ev to all callback and channel subscribers.
// Callback handlers run synchronously in registration order outside the bus
// lock; channel delivery is non-blocking with newest-event-wins coalescing.
func (b *Bus) Publish(ev Event) error {
	if b == nil {
		return errors.New("devbridge: nil bus")
	}
	if err := ev.Validate(); err != nil {
		return err
	}
	b.mu.Lock()
	if b.closed {
		b.mu.Unlock()
		return errors.New("devbridge: bus is closed")
	}
	handlers := make([]Handler, 0, len(b.handlers))
	for _, h := range b.handlers {
		handlers = append(handlers, h.fn)
	}
	for _, ch := range b.chans {
		select {
		case ch <- ev:
		default:
			select {
			case <-ch:
			default:
			}
			select {
			case ch <- ev:
			default:
			}
		}
	}
	b.mu.Unlock()
	for _, fn := range handlers {
		fn(ev)
	}
	return nil
}

// Close removes all subscriptions and rejects future publishes. Subscriber
// channels are left open for unsubscribe callers to drain safely.
func (b *Bus) Close() {
	if b == nil {
		return
	}
	b.mu.Lock()
	b.closed = true
	b.handlers = nil
	b.chans = nil
	b.mu.Unlock()
}
