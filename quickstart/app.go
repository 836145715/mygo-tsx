package quickstart

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"sync/atomic"

	"github.com/egoist/mygo"

	mygotsx "mygotsx"
	"mygotsx/devbridge"
)

// App is a loaded quickstart session: the Engine and Instance created by a
// Prepare* call. Run* wrappers create, run and close it for the common
// single-window case; tests and advanced hosts can keep it, drive
// Instance.Render via ui.NewTester, attach their own window/menu, and close it
// explicitly.
type App struct {
	// Engine is the engine that owns the loaded Instance.
	Engine *mygotsx.Engine
	// Instance is the loaded UI instance.
	Instance *mygotsx.Instance

	opts      Options
	closeOnce sync.Once
	closeErr  error
	closed    atomic.Bool
	runMu     sync.Mutex
	started   bool
	runLoop   func(createWindow func()) error // test hook
}

// Run opens the MyGo window with Instance.Content, runs the MyGo application
// loop until exit, stops the optional Dev watcher and closes the Instance. It
// returns any startup/run/close error instead of exiting.
func (a *App) Run() error {
	if a == nil || a.Instance == nil {
		return errors.New("quickstart: app is not prepared")
	}
	if a.closed.Load() {
		return errors.New("quickstart: app is already closed")
	}
	a.runMu.Lock()
	if a.started {
		a.runMu.Unlock()
		return errors.New("quickstart: App.Run already started")
	}
	a.started = true
	a.runMu.Unlock()

	createWindow := func() {
		win := mygo.NewWindow(mygo.WindowOptions{
			Title:          a.opts.Title,
			Width:          a.opts.Width,
			Height:         a.opts.Height,
			MinWidth:       a.opts.MinWidth,
			MinHeight:      a.opts.MinHeight,
			MaxWidth:       a.opts.MaxWidth,
			MaxHeight:      a.opts.MaxHeight,
			UseContentSize: a.opts.UseContentSize,
			Content:        a.Instance.Content(),
		})
		if a.opts.WindowSetup != nil {
			a.opts.WindowSetup(win)
		}
	}

	var stopDev func()
	if dev := a.opts.Dev; dev != nil {
		stopDev = a.startDevWatcher(dev)
	}

	loop := a.runLoop
	if loop == nil {
		loop = func(createWindow func()) error {
			mygo.App.WhenReady(createWindow)
			return mygo.App.Run()
		}
	}

	var runErr error
	func() {
		defer func() {
			if stopDev != nil {
				stopDev()
			}
			closeErr := a.Close()
			if runErr == nil {
				runErr = closeErr
			}
		}()
		runErr = loop(createWindow)
	}()
	return runErr
}

// Close closes the loaded Instance and invokes Options.OnClose once. It is
// idempotent and returns the first close error.
func (a *App) Close() error {
	if a == nil {
		return nil
	}
	a.closeOnce.Do(func() {
		a.closed.Store(true)
		if a.Instance != nil {
			if err := a.Instance.Close(); err != nil {
				a.closeErr = fmt.Errorf("quickstart: close instance: %w", err)
			}
		}
		if a.opts.OnClose != nil {
			a.opts.OnClose()
		}
	})
	return a.closeErr
}

func (a *App) startDevWatcher(dev *DevOptions) func() {
	parent := a.opts.Context
	if parent == nil {
		parent = context.Background()
	}
	ctx, cancel := context.WithCancel(parent)
	host := &devbridge.Host{Instance: a.Instance, ReloadTimeout: dev.ReloadTimeout}
	if dev.OnResult != nil || a.opts.OnError != nil {
		host.OnResult = func(res devbridge.Result) {
			if dev.OnResult != nil {
				dev.OnResult(res)
			}
			if res.Err != nil && a.opts.OnError != nil {
				a.opts.OnError(res.Err)
			}
		}
	}
	watcher := &devbridge.FileWatcher{
		Path:     dev.Manifest,
		Interval: dev.Interval,
		OnEvent: func(ev devbridge.Event) {
			_ = host.Apply(ctx, ev)
		},
	}
	done := make(chan struct{})
	go func() {
		defer close(done)
		_ = watcher.Run(ctx)
	}()
	var once sync.Once
	return func() {
		once.Do(func() {
			cancel()
			<-done
		})
	}
}
