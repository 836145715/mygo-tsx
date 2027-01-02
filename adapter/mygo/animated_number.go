package mygo

import (
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/egoist/mygo/i18n"
	"github.com/egoist/mygo/ui"
)

// Numeric text interpolation for contentTransition.numeric.
//
// TSX signals only deliver whole target strings when JavaScript updates them.
// When a Text/Button/Badge with contentTransition.numeric receives numeric
// target text, the adapter interpolates the value on MyGo's native frame clock
// and formats intermediate text for display. No JavaScript frame loop or
// per-frame callback is involved; reduced motion and settle come from
// ui.Animated and the owner cleanup that disposes the animation.

// numericFormatSpec is the parsed contentTransition.format configuration.
// Pointer-like has* flags distinguish omitted fields (inferred from the
// displayed text) from explicit empty strings or zero values.
type numericFormatSpec struct {
	hasDecimals   bool
	decimals      int
	hasPrefix     bool
	prefix        string
	hasSuffix     bool
	suffix        string
	hasGrouping   bool
	grouping      bool
	hasGroupSep   bool
	groupSep      string
	hasDecimalSep bool
	decimalSep    string
	locale        string
}

func (s numericFormatSpec) isZero() bool {
	return !s.hasDecimals && !s.hasPrefix && !s.hasSuffix && !s.hasGrouping &&
		!s.hasGroupSep && !s.hasDecimalSep && s.locale == ""
}

// numericFormat is the resolved per-frame formatter: explicit options merged
// with what the current target text revealed.
type numericFormat struct {
	decimals   int
	prefix     string
	suffix     string
	grouping   bool
	groupSep   string
	decimalSep string
	locale     string
	useLocale  bool
}

func parseNumericFormatSpec(raw any) (numericFormatSpec, error) {
	var out numericFormatSpec
	m, ok := raw.(map[string]any)
	if !ok {
		return out, fmt.Errorf("expects an object, got %T", raw)
	}
	for k, v := range m {
		switch k {
		case "decimals":
			f, ok := propFloatAny(v)
			if !ok || math.IsNaN(f) || math.IsInf(f, 0) || f != math.Trunc(f) || f < 0 || f > 20 {
				return out, fmt.Errorf("decimals expects an integer between 0 and 20")
			}
			out.hasDecimals = true
			out.decimals = int(f)
		case "prefix":
			str, ok := v.(string)
			if !ok {
				return out, fmt.Errorf("prefix expects a string, got %T", v)
			}
			out.hasPrefix = true
			out.prefix = str
		case "suffix":
			str, ok := v.(string)
			if !ok {
				return out, fmt.Errorf("suffix expects a string, got %T", v)
			}
			out.hasSuffix = true
			out.suffix = str
		case "grouping":
			b, ok := v.(bool)
			if !ok {
				return out, fmt.Errorf("grouping expects a boolean, got %T", v)
			}
			out.hasGrouping = true
			out.grouping = b
		case "groupSeparator":
			str, ok := v.(string)
			if !ok || str == "" {
				return out, fmt.Errorf("groupSeparator expects a non-empty string")
			}
			out.hasGroupSep = true
			out.groupSep = str
		case "decimalSeparator":
			str, ok := v.(string)
			if !ok || str == "" {
				return out, fmt.Errorf("decimalSeparator expects a non-empty string")
			}
			out.hasDecimalSep = true
			out.decimalSep = str
		case "locale":
			str, ok := v.(string)
			if !ok {
				return out, fmt.Errorf("locale expects a string, got %T", v)
			}
			out.locale = str
		default:
			return out, fmt.Errorf("unknown format property %q", k)
		}
	}
	if out.hasGroupSep && out.hasDecimalSep && out.groupSep == out.decimalSep {
		return out, fmt.Errorf("groupSeparator and decimalSeparator must differ")
	}
	return out, nil
}

// localeNumberSeparators derives a locale's grouping and decimal separators
// from MyGo's CLDR-backed number formatter.
func localeNumberSeparators(locale string) (groupSep, decimalSep string, ok bool) {
	sample := i18n.FormatNumber(locale, 1234567.5, i18n.NumberOptions{
		MinFractionDigits: 1,
		MaxFractionDigits: 1,
		HalfEven:          true,
	})
	if !strings.ContainsAny(sample, "0123456789") {
		return "", "", false
	}
	var seps []string
	for i := 0; i < len(sample); {
		r, size := utf8.DecodeRuneInString(sample[i:])
		if r < '0' || r > '9' {
			seps = append(seps, sample[i:i+size])
		}
		i += size
	}
	if len(seps) == 0 {
		return "", "", false
	}
	decimalSep = seps[len(seps)-1]
	if len(seps) > 1 {
		groupSep = seps[0]
	}
	if groupSep == decimalSep {
		return "", "", false
	}
	return groupSep, decimalSep, true
}

func resolveNumericSeparators(base numericFormatSpec) (groupSep, decimalSep string) {
	groupSep, decimalSep = ",", "."
	if base.locale != "" {
		if g, d, ok := localeNumberSeparators(base.locale); ok {
			groupSep, decimalSep = g, d
		}
	}
	if base.hasGroupSep {
		groupSep = base.groupSep
	}
	if base.hasDecimalSep {
		decimalSep = base.decimalSep
	}
	return groupSep, decimalSep
}

// scanNumericToken finds the first signed numeric token in s. Separators are
// consumed only when followed by a digit, so suffix text such as " ms" is left
// intact.
func scanNumericToken(s, groupSep, decimalSep string) (start, end int, token string, ok bool) {
	hasSep := func(rest, sep string) bool {
		return sep != "" && strings.HasPrefix(rest, sep) && len(rest) > len(sep) &&
			rest[len(sep)] >= '0' && rest[len(sep)] <= '9'
	}
	for i := 0; i < len(s); {
		sign := s[i] == '+' || s[i] == '-'
		if (s[i] >= '0' && s[i] <= '9') || (sign && i+1 < len(s) && s[i+1] >= '0' && s[i+1] <= '9') {
			j := i
			if sign {
				j++
			}
			digits := 0
			for j < len(s) {
				if s[j] >= '0' && s[j] <= '9' {
					digits++
					j++
					continue
				}
				if hasSep(s[j:], decimalSep) {
					j += len(decimalSep)
					continue
				}
				if hasSep(s[j:], groupSep) {
					j += len(groupSep)
					continue
				}
				break
			}
			if digits > 0 {
				return i, j, s[i:j], true
			}
		}
		_, size := utf8.DecodeRuneInString(s[i:])
		if size <= 0 {
			size = 1
		}
		i += size
	}
	return 0, 0, "", false
}

func tokenGroupingValid(token, groupSep, decimalSep string) bool {
	if groupSep == "" || !strings.Contains(token, groupSep) {
		return true
	}
	t := token
	if t[0] == '+' || t[0] == '-' {
		t = t[1:]
	}
	if decimalSep != "" {
		if i := strings.Index(t, decimalSep); i >= 0 {
			t = t[:i]
		}
	}
	parts := strings.Split(t, groupSep)
	if len(parts) < 2 {
		return true
	}
	if len(parts[0]) < 1 || len(parts[0]) > 3 {
		return false
	}
	for i := 1; i < len(parts); i++ {
		if len(parts[i]) == 3 {
			continue
		}
		// Locale grouping such as en-IN uses 2-digit intermediate groups.
		if i < len(parts)-1 && len(parts[i]) == 2 {
			continue
		}
		return false
	}
	return true
}

func parseNumericTokenWithSeparators(token, groupSep, decimalSep string) (float64, bool) {
	if token == "" {
		return 0, false
	}
	if !tokenGroupingValid(token, groupSep, decimalSep) {
		return 0, false
	}
	t := token
	if t[0] == '+' {
		t = t[1:]
	} else if t[0] == '-' {
		t = t[1:]
		if t == "" {
			return 0, false
		}
	}
	if t == "" {
		return 0, false
	}
	if groupSep != "" && groupSep != decimalSep {
		t = strings.ReplaceAll(t, groupSep, "")
	}
	if decimalSep != "" && decimalSep != "." {
		if strings.Count(t, decimalSep) > 1 {
			return 0, false
		}
		t = strings.Replace(t, decimalSep, ".", 1)
	}
	if strings.Count(t, ".") > 1 {
		return 0, false
	}
	if t == "" || t == "." {
		return 0, false
	}
	for _, r := range t {
		if (r < '0' || r > '9') && r != '.' {
			return 0, false
		}
	}
	if token[0] == '-' {
		t = "-" + t
	}
	v, err := strconv.ParseFloat(t, 64)
	if err != nil || math.IsNaN(v) || math.IsInf(v, 0) {
		return 0, false
	}
	return v, true
}

func decimalsInToken(token, decimalSep string) int {
	if decimalSep == "" {
		return 0
	}
	i := strings.LastIndex(token, decimalSep)
	if i < 0 {
		return 0
	}
	n := 0
	for _, r := range token[i+len(decimalSep):] {
		if r < '0' || r > '9' {
			break
		}
		n++
	}
	return n
}

func hasTokenGrouping(token, groupSep string) bool {
	return groupSep != "" && strings.Contains(token, groupSep)
}

type numericSeparatorPair struct {
	group   string
	decimal string
}

// parseNumericText extracts the numeric target and the resolved display format
// from a formatted string such as "$49,585", "17.9 ms" or "1.234,50 €".
func parseNumericText(raw string, base numericFormatSpec) (float64, numericFormat, bool) {
	var zero numericFormat
	if strings.TrimSpace(raw) == "" {
		return 0, zero, false
	}
	groupSep, decimalSep := resolveNumericSeparators(base)
	start, end, token, ok := scanNumericToken(raw, groupSep, decimalSep)
	if !ok {
		return 0, zero, false
	}
	var candidates []numericSeparatorPair
	addCandidate := func(g, d string) {
		if g == d {
			return
		}
		for _, c := range candidates {
			if c.group == g && c.decimal == d {
				return
			}
		}
		candidates = append(candidates, numericSeparatorPair{group: g, decimal: d})
	}
	addCandidate(groupSep, decimalSep)
	if !base.hasGroupSep && !base.hasDecimalSep {
		// Fallbacks cover text whose separators differ from the default or the
		// requested locale while still parsing the displayed numeric target.
		addCandidate(",", ".")
		if strings.Contains(token, ".") && strings.Contains(token, ",") {
			addCandidate(".", ",")
		}
	}
	var value float64
	var chosen numericSeparatorPair
	parsed := false
	for _, c := range candidates {
		if v, ok := parseNumericTokenWithSeparators(token, c.group, c.decimal); ok {
			value, chosen, parsed = v, c, true
			break
		}
	}
	if !parsed {
		return 0, zero, false
	}
	out := numericFormat{
		groupSep:   chosen.group,
		decimalSep: chosen.decimal,
		locale:     base.locale,
		useLocale:  base.locale != "" && !base.hasGroupSep && !base.hasDecimalSep,
	}
	if base.hasGroupSep {
		out.groupSep = base.groupSep
	}
	if base.hasDecimalSep {
		out.decimalSep = base.decimalSep
	}
	if base.hasDecimals {
		out.decimals = base.decimals
	} else {
		out.decimals = decimalsInToken(token, chosen.decimal)
	}
	if base.hasGrouping {
		out.grouping = base.grouping
	} else if base.locale != "" {
		out.grouping = true
	} else {
		out.grouping = hasTokenGrouping(token, chosen.group)
	}
	if base.hasPrefix {
		out.prefix = base.prefix
	} else {
		out.prefix = raw[:start]
	}
	if base.hasSuffix {
		out.suffix = base.suffix
	} else {
		out.suffix = raw[end:]
	}
	return value, out, true
}

func roundsToZero(v float64, decimals int) bool {
	if decimals > 300 {
		return false
	}
	scale := math.Pow10(decimals)
	return math.RoundToEven(math.Abs(v)*scale) == 0
}

// formatFixedGrouped mirrors mygoui's formatGroupedFloat: explicit decimals,
// optional thousands grouping, separator customization, and no "-0".
func formatFixedGrouped(v float64, decimals int, grouping bool, groupSep, decimalSep string) string {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		v = 0
	}
	if decimals < 0 {
		decimals = 0
	}
	if decimalSep == "" {
		decimalSep = "."
	}
	neg := v < 0
	if neg {
		v = -v
	}
	raw := strconv.FormatFloat(v, 'f', decimals, 64)
	if neg && strings.Trim(raw, "0.") == "" {
		neg = false
	}
	intPart, fracPart, hasDot := strings.Cut(raw, ".")
	if grouping && groupSep != "" && len(intPart) > 3 {
		var b strings.Builder
		lead := len(intPart) % 3
		if lead == 0 {
			lead = 3
		}
		b.WriteString(intPart[:lead])
		for i := lead; i < len(intPart); i += 3 {
			b.WriteString(groupSep)
			b.WriteString(intPart[i : i+3])
		}
		intPart = b.String()
	}
	var out strings.Builder
	if neg {
		out.WriteByte('-')
	}
	out.WriteString(intPart)
	if hasDot {
		out.WriteString(decimalSep)
		out.WriteString(fracPart)
	}
	return out.String()
}

func formatNumericValue(v float64, f numericFormat) string {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		v = 0
	}
	if f.decimals < 0 {
		f.decimals = 0
	}
	var body string
	if f.useLocale && f.locale != "" {
		opts := i18n.NumberOptions{NoGrouping: !f.grouping, HalfEven: true}
		if f.decimals == 0 {
			opts.Integer = true
		} else {
			opts.MinFractionDigits = f.decimals
			opts.MaxFractionDigits = f.decimals
		}
		if v < 0 && roundsToZero(v, f.decimals) {
			v = 0
		}
		body = i18n.FormatNumber(f.locale, v, opts)
	} else {
		body = formatFixedGrouped(v, f.decimals, f.grouping, f.groupSep, f.decimalSep)
	}
	return f.prefix + body + f.suffix
}

type numericTextState struct {
	phase      *ui.Animated
	targetText *ui.Signal[string]
	base       numericFormatSpec
	rawAtRest  bool

	valid   bool
	from    float64
	to      float64
	format  numericFormat
	stopped bool
}

func isZeroAnimation(a ui.Animation) bool {
	return a.Duration == 0 && a.Delay == 0 && a.Spring == (ui.SpringOptions{}) &&
		a.Ease == nil && !a.NonMotion && !a.Oklab
}

// numericAnimation defaults contentTransition.numeric to mygoui's
// Spring.Smooth (a 400 ms, bounce 0 spring), matching headless.AnimatedNumber.
func numericAnimation(cfg *contentTransitionSpec) ui.Animation {
	if cfg.HasAnimation && !isZeroAnimation(cfg.Animation) {
		return cfg.Animation
	}
	return ui.Animation{Spring: ui.SpringOptions{Duration: 400 * time.Millisecond}}
}

func newNumericTextState(raw string, cfg *contentTransitionSpec) *numericTextState {
	st := &numericTextState{
		phase:      ui.NewAnimated(1, numericAnimation(cfg)),
		targetText: ui.NewSignal(raw),
		base:       cfg.Format,
		rawAtRest:  cfg.Format.isZero(),
	}
	if value, format, ok := parseNumericText(raw, cfg.Format); ok {
		st.valid = true
		st.from, st.to = value, value
		st.format = format
	}
	return st
}

func (st *numericTextState) currentValue() float64 {
	t := float64(st.phase.Peek())
	return st.from*(1-t) + st.to*t
}

func (st *numericTextState) get() string {
	raw := st.targetText.Get()
	if !st.valid {
		return raw
	}
	t := float64(st.phase.Get())
	if st.rawAtRest && (t == 1 || st.from == st.to) {
		return raw
	}
	return formatNumericValue(st.from*(1-t)+st.to*t, st.format)
}

// setTarget follows a JavaScript target text update. Unlike reference
// headless.AnimatedNumber, which watches a reactive value, the adapter hands
// updates in imperatively; the retarget sequence is the same: restart the
// phase from zero at the current interpolated value.
func (st *numericTextState) setTarget(raw string) {
	if st.stopped {
		return
	}
	value, format, ok := parseNumericText(raw, st.base)
	if !ok {
		st.valid = false
		st.phase.Stop()
		st.targetText.Set(raw)
		return
	}
	if !st.valid {
		st.valid = true
		st.from, st.to = value, value
		st.format = format
		st.targetText.Set(raw)
		return
	}
	if value == st.to {
		st.format = format
		st.targetText.Set(raw)
		return
	}
	from := st.currentValue()
	st.from, st.to = from, value
	st.format = format
	st.phase.Jump(0)
	st.phase.Set(1)
	st.targetText.Set(raw)
}

func (st *numericTextState) stop() {
	if st == nil || st.stopped {
		return
	}
	st.stopped = true
	st.phase.Stop()
}

func supportsNumericTextType(typ string) bool {
	switch typ {
	case "Text", "Button", "Badge":
		return true
	}
	return false
}

// ensureNumericTextState creates the native animated numeric binding for a
// text-bearing node when contentTransition.numeric is active.
func (a *Adapter) ensureNumericTextState(rec *NodeRecord) *numericTextState {
	if rec == nil || rec.numeric != nil {
		if rec == nil {
			return nil
		}
		return rec.numeric
	}
	if !supportsNumericTextType(rec.Type) {
		return nil
	}
	raw, ok := rec.props["contentTransition"]
	if !ok {
		return nil
	}
	cfg, err := parseContentTransition(raw)
	if err != nil || cfg == nil || !cfg.Numeric {
		return nil
	}
	st := newNumericTextState(propStringAny(rec.props["text"]), cfg)
	rec.numeric = st
	return st
}
