package mygo

import (
	"github.com/egoist/mygo/transfer"
	"github.com/egoist/mygo/ui"
)

// dataDragDropFormats are the built-in transfer formats a node declaring
// onDataDragOver accepts as a drop target. MyGo only reports OnDataDragOver for
// elements that take data through OnDataDrop (and offers only the intersection
// of both format lists), so the adapter registers a permissive built-in drop
// target while the handler exists. Custom formats are not matched until the
// platform exposes a format-list prop.
var dataDragDropFormats = []transfer.Format{
	transfer.Text,
	transfer.HTML,
	transfer.URIList,
	transfer.FileList,
	transfer.PNG,
	transfer.Markdown,
}

// bindFileDragEvents attaches node-level OS drag events from MyGo:
//
//   - onFileDragOver -> Element.OnFileDragHover: passive enter/leave hover that
//     does not take files (MyGo's OnFileDragOver only fires on active
//     OnFileDrop targets, which would not reach ordinary component nodes like
//     a dropzone's browse button).
//   - onDataDragOver -> Element.OnDataDragOver (with the built-in OnDataDrop
//     target MyGo requires): forwards {value, offer}.
//
// Disposers remove the MyGo callbacks while the element still exists so a
// removed node is not left in the engine's hover/drop tables. The same
// cleanup runs when OpRemoveEvent removes the handler (and OpAddEvent on a
// built node forces a rebuild so a re-added handler is attached again).
func (a *Adapter) bindFileDragEvents(rec *NodeRecord, el ui.Element) ui.Element {
	if !el.Valid() {
		return el
	}
	registerCleanup := func(event string, fn func()) {
		once := false
		wrapped := func() {
			if once {
				return
			}
			once = true
			fn()
		}
		if rec.eventCleanups == nil {
			rec.eventCleanups = make(map[string]func())
		}
		rec.eventCleanups[event] = wrapped
		rec.disposers = append(rec.disposers, wrapped)
	}
	if _, ok := rec.events[nativeEventFiledragover]; ok {
		target := el
		el = el.OnFileDragHover(func(over bool) {
			a.dispatchEvent(rec, nativeEventFiledragover, map[string]any{
				"type":   nativeEventFiledragover,
				"target": rec.ID,
				"value":  over,
			})
		})
		registerCleanup(nativeEventFiledragover, func() {
			target.OnFileDragHover(nil)
		})
	}
	if _, ok := rec.events[nativeEventDatadragover]; ok {
		target := el
		opts := transfer.DropOptions{
			Formats:    dataDragDropFormats,
			Operations: transfer.Copy | transfer.Move,
		}
		el = el.
			OnDataDrop(opts, func(transfer.Drop) {}).
			OnDataDragOver(func(offer transfer.Offer, over bool) {
				a.dispatchEvent(rec, nativeEventDatadragover, a.dataDragPayload(rec, offer, over))
			})
		registerCleanup(nativeEventDatadragover, func() {
			target.OnDataDragOver(nil)
			target.OnDataDrop(transfer.DropOptions{}, nil)
		})
	}
	return el
}

// nativeEventNeedsRebind reports whether adding this event to an already built
// node must rebuild it: only drag events register native engine state in the
// adapter during build and have no live re-attach path.
func nativeEventNeedsRebind(event string) bool {
	return event == nativeEventFiledragover || event == nativeEventDatadragover
}

// dataDragPayload encodes a MyGo transfer.Offer for JS. File paths are only
// exposed when host actions (the fileDrop capability) are enabled, matching
// the sandbox boundary of host.onFileDrop.
func (a *Adapter) dataDragPayload(rec *NodeRecord, offer transfer.Offer, over bool) map[string]any {
	formats := make([]string, 0, len(offer.Formats))
	for _, f := range offer.Formats {
		formats = append(formats, string(f))
	}
	files := []string{}
	if a.opts.EnableHostActions && len(offer.Files) > 0 {
		files = append(files, offer.Files...)
	}
	return map[string]any{
		"type":   nativeEventDatadragover,
		"target": rec.ID,
		"value":  over,
		"offer": map[string]any{
			"formats":    formats,
			"operations": operationNames(offer.Operations),
			"suggested":  operationName(offer.Suggested),
			"files":      files,
		},
	}
}

func operationName(op transfer.Operation) string {
	if op&transfer.Copy != 0 {
		return "copy"
	}
	if op&transfer.Move != 0 {
		return "move"
	}
	return ""
}

func operationNames(ops transfer.Operation) []string {
	out := make([]string, 0, 2)
	if ops&transfer.Copy != 0 {
		out = append(out, "copy")
	}
	if ops&transfer.Move != 0 {
		out = append(out, "move")
	}
	return out
}
