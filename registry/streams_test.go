package registry

import (
	"sync"
	"testing"
)

func TestStreamSubscribePushUnsubscribeAndClose(t *testing.T) {
	r := New()
	s := r.NewStream()
	if s.ID() != 1 {
		t.Fatalf("ID = %d", s.ID())
	}
	got, ok := r.LookupStream(1)
	if !ok || got != s {
		t.Fatal("LookupStream failed")
	}
	var mu sync.Mutex
	var received []string
	unsub := s.Subscribe(func(data []byte) {
		mu.Lock()
		received = append(received, string(data))
		mu.Unlock()
	})
	s.PushString("a")
	s.Push([]byte("b"))
	// Payloads are copied: mutating the caller's slice afterwards is safe.
	buf := []byte("c")
	s.Push(buf)
	buf[0] = 'Z'
	mu.Lock()
	if len(received) != 3 || received[0] != "a" || received[1] != "b" || received[2] != "c" {
		t.Fatalf("received = %v", received)
	}
	mu.Unlock()
	if s.Pushes() != 3 || s.Subscribers() != 1 {
		t.Fatalf("pushes=%d subs=%d", s.Pushes(), s.Subscribers())
	}
	// A panicking subscriber does not prevent other subscribers.
	s.Subscribe(func([]byte) { panic("bad subscriber") })
	s.Subscribe(func(data []byte) {
		mu.Lock()
		received = append(received, "d:"+string(data))
		mu.Unlock()
	})
	s.PushString("d")
	mu.Lock()
	foundDD := false
	for _, v := range received {
		if v == "d:d" {
			foundDD = true
		}
	}
	if !foundDD {
		t.Fatalf("second subscriber not called after panic: %v", received)
	}
	mu.Unlock()
	unsub()
	if s.Subscribers() != 2 {
		t.Fatalf("after unsubscribe subs=%d", s.Subscribers())
	}
	s.Close()
	s.PushString("ignored")
	if s.Subscribers() != 0 {
		t.Fatalf("closed stream still has subscribers")
	}
	if s.Pushes() != 4 {
		t.Fatalf("closed push counted: %d", s.Pushes())
	}
	if _, ok := r.LookupStream(2); ok {
		t.Fatal("unknown stream resolved")
	}
}

func TestStreamsArePerRegistryAndConcurrentPushSafe(t *testing.T) {
	r1, r2 := New(), New()
	s1, s2 := r1.NewStream(), r2.NewStream()
	if s1.ID() != 1 || s2.ID() != 1 {
		t.Fatalf("per-registry IDs = %d,%d", s1.ID(), s2.ID())
	}
	if s, ok := r2.LookupStream(s1.ID()); !ok || s == s1 {
		t.Fatal("registries returned the wrong stream")
	}
	var count int
	var mu sync.Mutex
	s1.Subscribe(func([]byte) {
		mu.Lock()
		count++
		mu.Unlock()
	})
	var wg sync.WaitGroup
	const n = 64
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			s1.PushString("x")
			_ = r1.NewStream() // New stream IDs are safe concurrently too
		}()
	}
	wg.Wait()
	mu.Lock()
	defer mu.Unlock()
	if count != n {
		t.Fatalf("count = %d, want %d", count, n)
	}
	// A separate engine/registry cannot observe s1's subscriber.
	if s2.Subscribers() != 0 {
		t.Fatal("stream isolation broken")
	}
}
