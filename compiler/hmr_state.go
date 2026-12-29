package compiler

import (
	"fmt"
	"regexp"
	"sort"
	"strings"
)

// hmrStateInstrumentation wraps top-level `signal(...)` calls imported by name
// from @mygo-tsx/core with __mygo_hmr_state(siteId, () => ...) calls. The HMR
// runtime keeps the returned signal across module re-evaluations when the
// module's initHash and dependency hashes are unchanged, and resets it when
// the module initialization code or one of its dependencies changes.
//
// Only direct top-level calls are wrapped: calls inside function declarations,
// arrows, classes and component segments are left unchanged (component-local
// signal state still resets when a component rerenders). Namespace imports
// (core.signal) and computed/dynamic calls are not instrumented.

var hmrCoreNamedImportRE = regexp.MustCompile(`(?s)import\s+(?:[A-Za-z_$][A-Za-z0-9_$]*\s*,?\s*)?\{([^}]*)\}\s*from\s*["']@mygo-tsx/core["']`)

var hmrCoreAliasImportRE = regexp.MustCompile(`(?s)import\s+([A-Za-z_$][A-Za-z0-9_$]*)\s+from\s*["']@mygo-tsx/core["']`)

type stateEdit struct {
	start int
	end   int
	repl  string
}

func signalImportNames(src string) map[string]bool {
	names := map[string]bool{}
	for _, m := range hmrCoreNamedImportRE.FindAllStringSubmatch(src, -1) {
		for _, raw := range strings.Split(m[1], ",") {
			part := strings.TrimSpace(raw)
			if part == "" {
				continue
			}
			if strings.HasPrefix(part, "type ") {
				part = strings.TrimSpace(strings.TrimPrefix(part, "type "))
			}
			fields := strings.Fields(part)
			if len(fields) == 0 {
				continue
			}
			imported := fields[0]
			local := imported
			if len(fields) == 3 && fields[1] == "as" {
				local = fields[2]
			}
			if imported == "signal" {
				names[local] = true
			}
		}
	}
	// Default import rarely used for core; support alias only if pointed at
	// signal impossible, so ignore. Namespace imports are documented unsupported.
	_ = hmrCoreAliasImportRE
	return names
}

// skipTopLevelStatement advances past one top-level statement, skipping
// strings, comments and balanced delimiters. It stops at a top-level
// semicolon, a newline after some content, or EOF. Newlines inside balanced
// delimiters do not terminate the statement.
func skipTopLevelStatement(src string, pos int) int {
	paren, brace, bracket := 0, 0, 0
	seen := false
	for i := pos; i < len(src); i++ {
		c := src[i]
		switch {
		case c == '/' && i+1 < len(src) && src[i+1] == '/':
			i = skipLineComment(src, i+2) - 1
		case c == '/' && i+1 < len(src) && src[i+1] == '*':
			i = skipBlockComment(src, i) - 1
		case c == '\'' || c == '"':
			i = skipQuoted(src, i, c) - 1
			seen = true
		case c == '`':
			i = skipTemplate(src, i) - 1
			seen = true
		case c == '(':
			paren++
			seen = true
		case c == ')':
			if paren > 0 {
				paren--
			}
			seen = true
		case c == '{':
			brace++
			seen = true
		case c == '}':
			if brace > 0 {
				brace--
			}
			seen = true
			if paren == 0 && brace == 0 && bracket == 0 {
				// A top-level block closed; consume an immediately following
				// semicolon or let the next newline end the statement.
			}
		case c == '[':
			bracket++
			seen = true
		case c == ']':
			if bracket > 0 {
				bracket--
			}
			seen = true
		case c == ';' && paren == 0 && brace == 0 && bracket == 0:
			return i + 1
		case (c == '\n' || c == '\r') && paren == 0 && brace == 0 && bracket == 0 && seen:
			return i + 1
		default:
			if c != ' ' && c != '\t' {
				seen = true
			}
		}
	}
	return len(src)
}

// skipTypeAnnotation advances from just after a ':' in a variable declaration
// to the top-level '=' of the initializer (not the '=' of a '=>' arrow type).
func skipTypeAnnotation(src string, pos int) int {
	paren, brace, bracket, angle := 0, 0, 0, 0
	for i := pos; i < len(src); i++ {
		c := src[i]
		switch {
		case c == '/' && i+1 < len(src) && src[i+1] == '/':
			i = skipLineComment(src, i+2) - 1
		case c == '/' && i+1 < len(src) && src[i+1] == '*':
			i = skipBlockComment(src, i) - 1
		case c == '\'' || c == '"':
			i = skipQuoted(src, i, c) - 1
		case c == '`':
			i = skipTemplate(src, i) - 1
		case c == '(':
			paren++
		case c == ')':
			if paren > 0 {
				paren--
			}
		case c == '{':
			brace++
		case c == '}':
			if brace > 0 {
				brace--
			}
		case c == '[':
			bracket++
		case c == ']':
			if bracket > 0 {
				bracket--
			}
		case c == '<':
			angle++
		case c == '>' && angle > 0:
			angle--
		case c == '=' && paren == 0 && brace == 0 && bracket == 0 && angle == 0:
			if i+1 < len(src) && src[i+1] == '>' {
				i++
				continue
			}
			return i
		}
	}
	return len(src)
}

// advanceCallEnd consumes trailing trivia after a direct signal(...) call and
// returns the index of the next token plus whether a line break separated them.
func advanceExpressionEnd(src string, pos int) (int, bool, bool) {
	sawNewline := false
	i := pos
	for i < len(src) {
		c := src[i]
		if c == ' ' || c == '\t' || c == '\r' {
			i++
			continue
		}
		if c == '\n' {
			sawNewline = true
			i++
			continue
		}
		if c == '/' && i+1 < len(src) && src[i+1] == '/' {
			// Line comment stops before the newline; the loop consumes it next.
			i = skipLineComment(src, i+2)
			continue
		}
		if c == '/' && i+1 < len(src) && src[i+1] == '*' {
			end := skipBlockComment(src, i)
			if strings.IndexByte(src[i:end], '\n') >= 0 {
				sawNewline = true
			}
			i = end
			continue
		}
		break
	}
	if i >= len(src) {
		return i, sawNewline, true
	}
	c := src[i]
	switch {
	case c == ';':
		return i + 1, sawNewline, true
	case c == '\n' || c == '\r':
		return i, true, true
	case sawNewline:
		return i, true, true
	default:
		return i, sawNewline, false
	}
}

// parseStateCellDeclaration checks one top-level const/let/var declaration at
// kwEnd. It instruments only a single named declarator whose initializer is a
// direct signal(...) call and whose expression ends at that call.
func parseStateCellDeclaration(src string, declPos, kwEnd int, signalNames map[string]bool, siteID int) (stateEdit, int, bool) {
	i := skipTrivia(src, kwEnd)
	if i >= len(src) || !isIdentStart(src[i]) {
		return stateEdit{}, skipTopLevelStatement(src, declPos), false
	}
	_, end := readIdentifier(src, i)
	i = skipTrivia(src, end)
	if i < len(src) && src[i] == ':' {
		i = skipTypeAnnotation(src, i+1)
		i = skipTrivia(src, i)
	}
	if i >= len(src) || src[i] != '=' || (i+1 < len(src) && src[i+1] == '>') {
		return stateEdit{}, skipTopLevelStatement(src, declPos), false
	}
	i = skipTrivia(src, i+1)
	if i >= len(src) || !isIdentStart(src[i]) {
		return stateEdit{}, skipTopLevelStatement(src, declPos), false
	}
	callStart := i
	word, wordEnd := readIdentifier(src, i)
	if !signalNames[word] {
		return stateEdit{}, skipTopLevelStatement(src, declPos), false
	}
	j := skipTrivia(src, wordEnd)
	if j < len(src) && src[j] == '<' {
		gEnd := findBalancedFrom(src, j, '<', '>')
		if gEnd < 0 {
			return stateEdit{}, skipTopLevelStatement(src, declPos), false
		}
		j = skipTrivia(src, gEnd+1)
	}
	if j >= len(src) || src[j] != '(' {
		return stateEdit{}, skipTopLevelStatement(src, declPos), false
	}
	closeIdx := findBalancedFrom(src, j, '(', ')')
	if closeIdx < 0 {
		return stateEdit{}, skipTopLevelStatement(src, declPos), false
	}
	callEnd := closeIdx + 1
	next, _, ok := advanceExpressionEnd(src, callEnd)
	if !ok {
		return stateEdit{}, skipTopLevelStatement(src, declPos), false
	}
	call := src[callStart:callEnd]
	edit := stateEdit{
		start: callStart,
		end:   callEnd,
		repl:  fmt.Sprintf("__mygo_hmr_state(%d, () => %s)", siteID, call),
	}
	return edit, next, true
}

// stateCellEdits finds strict top-level `(const|let|var) x = signal(...)`
// declarations to wrap. Calls inside loops, conditionals, object methods,
// default parameters, arrays and arbitrary expressions are left unchanged.
func stateCellEdits(src string) []stateEdit {
	signalNames := signalImportNames(src)
	if len(signalNames) == 0 {
		return nil
	}
	segments := scanComponentSegments(src)
	segIdx := 0
	var edits []stateEdit
	siteID := 0
	for i := 0; i < len(src); {
		if segIdx < len(segments) {
			if i >= segments[segIdx].end {
				segIdx++
				continue
			}
			if i >= segments[segIdx].start {
				i = segments[segIdx].end
				continue
			}
		}
		i = skipTrivia(src, i)
		if i >= len(src) {
			break
		}
		if isIdentStart(src[i]) {
			word, end := readIdentifier(src, i)
			declWord := word
			afterKw := end
			if word == "export" {
				j := skipTrivia(src, end)
				if j < len(src) && isIdentStart(src[j]) {
					w2, e2 := readIdentifier(src, j)
					if w2 == "const" || w2 == "let" || w2 == "var" {
						declWord = w2
						afterKw = e2
					} else {
						i = skipTopLevelStatement(src, i)
						continue
					}
				} else {
					i = skipTopLevelStatement(src, i)
					continue
				}
			}
			if declWord == "const" || declWord == "let" || declWord == "var" {
				edit, next, ok := parseStateCellDeclaration(src, i, afterKw, signalNames, siteID)
				if ok {
					edits = append(edits, edit)
					siteID++
					i = next
					continue
				}
				if next <= i {
					next = i + 1
				}
				i = next
				continue
			}
		}
		next := skipTopLevelStatement(src, i)
		if next <= i {
			next = i + 1
		}
		i = next
	}
	return edits
}

func applyHMREdits(src string, edits []stateEdit, imports []string) string {
	if len(edits) == 0 && len(imports) == 0 {
		return src
	}
	sort.Slice(edits, func(a, b int) bool { return edits[a].start < edits[b].start })
	var b strings.Builder
	for _, imp := range imports {
		b.WriteString(imp)
		b.WriteString("\n")
	}
	last := 0
	for _, e := range edits {
		if e.start < last {
			continue
		}
		b.WriteString(src[last:e.start])
		b.WriteString(e.repl)
		last = e.end
	}
	b.WriteString(src[last:])
	return b.String()
}

// instrumentHMRStateCells returns src with top-level state cell wrappers
// injected and the internal __mygo_hmr_state import prepended when at least
// one call site is wrapped.
func instrumentHMRStateCells(src string) string {
	edits := stateCellEdits(src)
	if len(edits) == 0 {
		return src
	}
	return applyHMREdits(src, edits, []string{`import { __mygo_hmr_state } from "@mygo-tsx/core";`})
}

// instrumentHMRSource applies both top-level state-cell wrapping and static
// style-site extraction/replacement, injecting their internal core imports.
func instrumentHMRSource(src, moduleID string, sites []hmrStyleSite) string {
	stateEdits := stateCellEdits(src)
	styleEdits := styleSiteEdits(moduleID, sites)
	var imports []string
	if len(stateEdits) > 0 {
		imports = append(imports, `import { __mygo_hmr_state } from "@mygo-tsx/core";`)
	}
	if len(styleEdits) > 0 {
		imports = append(imports, `import { __mygo_hmr_style } from "@mygo-tsx/core";`)
	}
	edits := append(append([]stateEdit(nil), stateEdits...), styleEdits...)
	return applyHMREdits(src, edits, imports)
}
