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

func findArrowExprEnd(src string, pos int) int {
	paren, brace, bracket := 0, 0, 0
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
			} else if brace == 0 && bracket == 0 {
				return i
			}
		case c == '{':
			brace++
		case c == '}':
			if brace > 0 {
				brace--
			} else if paren == 0 && bracket == 0 {
				return i
			}
		case c == '[':
			bracket++
		case c == ']':
			if bracket > 0 {
				bracket--
			} else if paren == 0 && brace == 0 {
				return i
			}
		case paren == 0 && brace == 0 && bracket == 0 && (c == ';' || c == '\n' || c == ','):
			return i
		}
	}
	return len(src)
}

func findClassBodyEnd(src string, classPos int) int {
	for i := classPos; i < len(src); i++ {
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
		case c == '{':
			end := findBalancedFrom(src, i, '{', '}')
			if end < 0 {
				return len(src)
			}
			return end + 1
		}
	}
	return len(src)
}

// stateCellEdits finds top-level direct signal(...) calls to wrap.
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
		if segIdx < len(segments) && i >= segments[segIdx].start {
			if i < segments[segIdx].end {
				i = segments[segIdx].end
				continue
			}
			segIdx++
			continue
		}
		c := src[i]
		if c == '/' && i+1 < len(src) && src[i+1] == '/' {
			i = skipLineComment(src, i+2)
			continue
		}
		if c == '/' && i+1 < len(src) && src[i+1] == '*' {
			i = skipBlockComment(src, i)
			continue
		}
		if c == '\'' || c == '"' {
			i = skipQuoted(src, i, c)
			continue
		}
		if c == '`' {
			i = skipTemplate(src, i)
			continue
		}
		// Arrow function: skip its block or expression body so calls inside
		// helper/component arrows are not treated as module initialization.
		if c == '=' && i+1 < len(src) && src[i+1] == '>' {
			j := skipTrivia(src, i+2)
			var end int
			if j < len(src) && src[j] == '{' {
				bodyEnd := findBalancedFrom(src, j, '{', '}')
				if bodyEnd < 0 {
					end = len(src)
				} else {
					end = bodyEnd + 1
				}
			} else {
				end = findArrowExprEnd(src, j)
			}
			if end <= i {
				end = i + 2
			}
			i = end
			continue
		}
		if isIdentStart(c) {
			word, end := readIdentifier(src, i)
			if word == "function" {
				fnEnd := findFunctionBodyEnd(src, i)
				if fnEnd > i {
					i = fnEnd
					continue
				}
			}
			if word == "class" {
				classEnd := findClassBodyEnd(src, i)
				if classEnd > i {
					i = classEnd
					continue
				}
			}
			if signalNames[word] {
				prev := byte(0)
				if i > 0 {
					prev = src[i-1]
				}
				if prev != '.' {
					j := skipTrivia(src, end)
					if j < len(src) && src[j] == '<' {
						if gEnd := findBalancedFrom(src, j, '<', '>'); gEnd >= 0 {
							j = skipTrivia(src, gEnd+1)
						}
					}
					if j < len(src) && src[j] == '(' {
						closeIdx := findBalancedFrom(src, j, '(', ')')
						if closeIdx >= 0 {
							call := src[i : closeIdx+1]
							edits = append(edits, stateEdit{
								start: i,
								end:   closeIdx + 1,
								repl:  fmt.Sprintf("__mygo_hmr_state(%d, () => %s)", siteID, call),
							})
							siteID++
							i = closeIdx + 1
							continue
						}
					}
				}
			}
			i = end
			continue
		}
		i++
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
