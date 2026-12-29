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
		if id != 0 {
			if _, err := a.compileStyleID(id); err != nil {
				if e := fail(err.Error()); e != nil {
					return true, e
				}
				id = 0
			}
		}
		rec.styleID().Set(id)
		return true, nil
	case "anchorStyle":
		if rec.Type != "Popover" && rec.Type != "PopoverBase" {
			return true, fail("anchorStyle is only supported on Popover/PopoverBase")
		}
		if err := a.applyAuxStyle(value, rec.anchorStyleID()); err != nil {
			return true, fail(err.Error())
		}
		return true, nil
	case "backdropStyle":
		if rec.Type != "DialogBase" {
			return true, fail("backdropStyle is only supported on DialogBase")
		}
		if err := a.applyAuxStyle(value, rec.backdropStyleID()); err != nil {
			return true, fail(err.Error())
		}
		return true, nil
	default:
		return false, nil
	}
}
