package main

import (
	"github.com/egoist/mygo/ui"

	mygotsx "mygotsx"
)

// registerStatusBadge registers the custom StatusBadge widget used by the
// workbench TSX; it is also shared by the headless test.
func registerStatusBadge(engine *mygotsx.Engine) error {
	return engine.RegisterWidget("StatusBadge", func(ctx mygotsx.WidgetContext) (func() mygotsx.Element, error) {
		text := ctx.PropSignal("text")
		return func() mygotsx.Element {
			return ui.Badge(func() string {
				v, _ := text.Get().(string)
				if v == "" {
					return "status"
				}
				return v
			})
		}, nil
	})
}
