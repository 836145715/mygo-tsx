package mygo

func (a *Adapter) applyStyleProp(rec *NodeRecord, key string, value any, fail func(string) error) (bool, error) {
	switch key {
	case "style":
		id, err := toHandle(value)
		if err != nil {
			if e := fail(err.Error()); e != nil {
				return true, e
			}
			return true, nil
		}
		oldFlags := a.styleFlagsForID(rec.styleID().Peek())
		if id != 0 {
			if _, err := a.compileStyleID(id); err != nil {
				if e := fail(err.Error()); e != nil {
					return true, e
				}
				id = 0
			}
		}
		newFlags := a.styleFlagsForID(id)
		rec.styleID().Set(id)
		// Selectable/Unselectable are element methods in MyGo, not style
		// attributes; switching a node's style between flagged and unflagged
		// specs rebuilds the element so the methods are applied or dropped.
		if oldFlags != newFlags && rec.built {
			a.epoch.Set(a.epoch.Peek() + 1)
		}
		return true, nil
	case "anchorStyle":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Overlay" {
			return true, fail("anchorStyle is only supported on Popover/PopoverBase/Overlay")
		}
		if err := a.applyAuxStyle(value, rec.anchorStyleID()); err != nil {
			return true, fail(err.Error())
		}
		return true, nil
	case "backdropStyle":
		if rec.Type != "DialogBase" && rec.Type != "Overlay" && rec.Type != "Popover" && rec.Type != "PopoverBase" && rec.Type != "Portal" {
			return true, fail("backdropStyle is only supported on DialogBase/Overlay/Popover/Portal")
		}
		if err := a.applyAuxStyle(value, rec.backdropStyleID()); err != nil {
			return true, fail(err.Error())
		}
		return true, nil
	default:
		return false, nil
	}
}
