package main

import (
	"bytes"
	"runtime"
	"strings"
	"sync"
	"testing"
	"time"
)

// notifyWriter lets tests wait for specific progress/summary lines without
// fixed sleeps.
type notifyWriter struct {
	mu     sync.Mutex
	buf    bytes.Buffer
	notify chan struct{}
}

func newNotifyWriter() *notifyWriter {
	return &notifyWriter{notify: make(chan struct{}, 1)}
}

func (w *notifyWriter) Write(p []byte) (int, error) {
	w.mu.Lock()
	n, err := w.buf.Write(p)
	w.mu.Unlock()
	select {
	case w.notify <- struct{}{}:
	default:
	}
	return n, err
}

func (w *notifyWriter) String() string {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.buf.String()
}

func waitForOutput(t *testing.T, w *notifyWriter, substr string) {
	t.Helper()
	deadline := time.After(5 * time.Second)
	for {
		if strings.Contains(w.String(), substr) {
			return
		}
		select {
		case <-w.notify:
		case <-deadline:
			t.Fatalf("timed out waiting for output %q; got:\n%s", substr, w.String())
		}
	}
}

func TestResolveJobs(t *testing.T) {
	if got := resolveJobs(3); got != 3 {
		t.Fatalf("resolveJobs(3) = %d", got)
	}
	want := runtime.NumCPU()
	if want > 4 {
		want = 4
	}
	if want < 1 {
		want = 1
	}
	if got := resolveJobs(0); got != want {
		t.Fatalf("resolveJobs(0) = %d, want %d", got, want)
	}
}

func TestRunVerifyParallelIndependentStepsKeepSummaryOrder(t *testing.T) {
	secondStarted := make(chan struct{})
	releaseFirst := make(chan struct{})
	releaseSecond := make(chan struct{})
	first := step{name: "first", commandText: "check 1", check: func(string) (bool, string) {
		<-secondStarted
		<-releaseFirst
		return true, "first output"
	}}
	second := step{name: "second", commandText: "check 2", check: func(string) (bool, string) {
		close(secondStarted)
		<-releaseSecond
		return true, "second output"
	}}
	out := newNotifyWriter()
	codeCh := make(chan int, 1)
	go func() {
		codeCh <- runVerify(t.TempDir(), "fast", []step{first, second}, options{jobs: 2}, out)
	}()
	select {
	case <-secondStarted:
	case <-time.After(5 * time.Second):
		t.Fatalf("independent steps did not run concurrently:\n%s", out.String())
	}
	close(releaseSecond)
	waitForOutput(t, out, "PASS second")
	close(releaseFirst)
	if code := <-codeCh; code != 0 {
		t.Fatalf("code = %d\n%s", code, out.String())
	}
	text := out.String()
	if strings.Contains(text, "FAIL") {
		t.Fatalf("unexpected failure:\n%s", text)
	}
	summary := text[strings.Index(text, "=== verify summary ==="):]
	firstPos := strings.Index(summary, "PASS  first")
	secondPos := strings.Index(summary, "PASS  second")
	if firstPos < 0 || secondPos < 0 || firstPos > secondPos {
		t.Fatalf("summary order is not deterministic:\n%s", summary)
	}
	if !strings.Contains(text, "jobs=2") {
		t.Fatalf("output missing jobs count:\n%s", text)
	}
}

func TestRunVerifyExclusiveStepRunsAlone(t *testing.T) {
	firstStarted := make(chan struct{})
	releaseFirst := make(chan struct{})
	heavyStarted := make(chan struct{})
	releaseHeavy := make(chan struct{})
	tailStarted := make(chan struct{})
	first := step{name: "first", commandText: "check 1", check: func(string) (bool, string) {
		close(firstStarted)
		<-releaseFirst
		return true, ""
	}}
	heavy := step{name: "heavy", commandText: "heavy check", exclusive: true, check: func(string) (bool, string) {
		close(heavyStarted)
		<-releaseHeavy
		return true, ""
	}}
	tail := step{name: "tail", commandText: "check 3", check: func(string) (bool, string) {
		close(tailStarted)
		return true, ""
	}}
	out := newNotifyWriter()
	codeCh := make(chan int, 1)
	go func() {
		codeCh <- runVerify(t.TempDir(), "fast", []step{first, heavy, tail}, options{jobs: 4}, out)
	}()
	select {
	case <-firstStarted:
	case <-time.After(5 * time.Second):
		t.Fatalf("first step did not start:\n%s", out.String())
	}
	select {
	case <-heavyStarted:
		t.Fatalf("exclusive heavy step started while first was running:\n%s", out.String())
	default:
	}
	select {
	case <-tailStarted:
		t.Fatalf("tail step started before exclusive barrier:\n%s", out.String())
	default:
	}
	close(releaseFirst)
	select {
	case <-heavyStarted:
	case <-time.After(5 * time.Second):
		t.Fatalf("heavy step did not start after first finished:\n%s", out.String())
	}
	select {
	case <-tailStarted:
		t.Fatalf("tail step started while exclusive heavy step was running:\n%s", out.String())
	default:
	}
	close(releaseHeavy)
	if code := <-codeCh; code != 0 {
		t.Fatalf("code = %d\n%s", code, out.String())
	}
	select {
	case <-tailStarted:
	default:
		t.Fatalf("tail step did not start:\n%s", out.String())
	}
}

func TestRunVerifyFailFastStopsLaunchingInParallel(t *testing.T) {
	secondStarted := make(chan struct{})
	releaseSecond := make(chan struct{})
	thirdStarted := make(chan struct{})
	first := step{name: "fail-first", commandText: "check 1", check: func(string) (bool, string) {
		<-secondStarted
		return false, "boom"
	}}
	second := step{name: "pass-second", commandText: "check 2", check: func(string) (bool, string) {
		close(secondStarted)
		<-releaseSecond
		return true, "ok"
	}}
	third := step{name: "never-third", commandText: "check 3", check: func(string) (bool, string) {
		close(thirdStarted)
		return true, ""
	}}
	out := newNotifyWriter()
	codeCh := make(chan int, 1)
	go func() {
		codeCh <- runVerify(t.TempDir(), "fast", []step{first, second, third}, options{failFast: true, jobs: 2}, out)
	}()
	waitForOutput(t, out, "FAIL fail-first")
	close(releaseSecond)
	if code := <-codeCh; code != 1 {
		t.Fatalf("code = %d, want 1\n%s", code, out.String())
	}
	select {
	case <-thirdStarted:
		t.Fatalf("third step ran after fail-fast:\n%s", out.String())
	default:
	}
	text := out.String()
	for _, want := range []string{
		"PASS pass-second",
		"stopped early (--fail-fast); not run: never-third",
		"1 passed, 1 failed",
		"  fail-first: check 1",
	} {
		if !strings.Contains(text, want) {
			t.Fatalf("output missing %q:\n%s", want, text)
		}
	}
}
