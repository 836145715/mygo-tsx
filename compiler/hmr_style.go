package compiler

import (
	"fmt"
	"sort"
	"strings"
)

// hmrStyleSite is one extracted inline static style object literal inside a
// component segment. The spec source is preserved verbatim (validated as a
// pure literal object) so update scripts can carry it as a JS expression.
type hmrStyleSite struct {
	Key       string // component-local key: "<Component>#style<n>"
	Component string
	Start     int // inner object literal start in original source
	End       int // exclusive end
	Spec      string
	Hash      string
}

// isStaticStyleLiteral accepts only object/array literal values built from
// strings, numbers, booleans, null/undefined and nested literals. Dynamic
// expressions (identifiers, calls, getters, template substitutions) are not
// extracted and fall back to component-signature HMR.
func isStaticStyleLiteral(expr string) bool {
	i := 0
	ok := scanStaticStyleValue(expr, &i)
	if !ok {
		return false
	}
	i = skipTrivia(expr, i)
	return i == len(expr)
}

func skipStaticTrivia(src string, i int) int {
	for i < len(src) {
		c := src[i]
		if c == ' ' || c == '\t' || c == '\r' || c == '\n' {
			i++
			continue
		}
		if c == '/' && i+1 < len(src) && src[i+1] == '/' {
			i = skipLineComment(src, i+2)
			continue
		}
		if c == '/' && i+1 < len(src) && src[i+1] == '*' {
			i = skipBlockComment(src, i)
			continue
		}
		break
	}
	return i
}

func scanStaticStyleValue(src string, ip *int) bool {
	i := skipStaticTrivia(src, *ip)
	if i >= len(src) {
		return false
	}
	c := src[i]
	switch {
	case c == '{':
		i++
		for {
			i = skipStaticTrivia(src, i)
			if i >= len(src) {
				return false
			}
			if src[i] == '}' {
				*ip = i + 1
				return true
			}
			// key: quoted string or identifier
			if src[i] == '"' || src[i] == '\'' {
				end := skipQuoted(src, i, src[i])
				if end <= i+1 || end > len(src) || src[end-1] != src[i] {
					return false
				}
				i = end
			} else if isIdentStart(src[i]) || src[i] == '$' {
				_, end := readIdentifier(src, i)
				i = end
			} else {
				return false
			}
			i = skipStaticTrivia(src, i)
			if i >= len(src) || src[i] != ':' {
				return false
			}
			i++
			if !scanStaticStyleValue(src, &i) {
				return false
			}
			i = skipStaticTrivia(src, i)
			if i >= len(src) {
				return false
			}
			if src[i] == ',' {
				i++
				continue
			}
			if src[i] == '}' {
				*ip = i + 1
				return true
			}
			return false
		}
	case c == '[':
		i++
		for {
			i = skipStaticTrivia(src, i)
			if i >= len(src) {
				return false
			}
			if src[i] == ']' {
				*ip = i + 1
				return true
			}
			if !scanStaticStyleValue(src, &i) {
				return false
			}
			i = skipStaticTrivia(src, i)
			if i >= len(src) {
				return false
			}
			if src[i] == ',' {
				i++
				continue
			}
			if src[i] == ']' {
				*ip = i + 1
				return true
			}
			return false
		}
	case c == '"' || c == '\'':
		end := skipQuoted(src, i, c)
		if end <= i+1 || end > len(src) || src[end-1] != c {
			return false
		}
		*ip = end
		return true
	case c == '`':
		end := skipTemplate(src, i)
		if end <= i+1 || end > len(src) || src[end-1] != '`' {
			return false
		}
		// Reject template substitutions: their expressions would be dynamic.
		body := src[i+1 : end-1]
		if strings.Contains(body, "${") {
			return false
		}
		*ip = end
		return true
	case c == '-' && i+1 < len(src) && src[i+1] >= '0' && src[i+1] <= '9':
		i++
		fallthrough
	case c >= '0' && c <= '9':
		start := i
		for i < len(src) {
			ch := src[i]
			if (ch >= '0' && ch <= '9') || ch == '.' || ch == 'e' || ch == 'E' || ch == '+' || ch == '-' {
				i++
				continue
			}
			break
		}
		if i == start {
			return false
		}
		*ip = i
		return true
	case isIdentStart(c) || c == '$':
		word, end := readIdentifier(src, i)
		switch word {
		case "true", "false", "null", "undefined":
			*ip = end
			return true
		default:
			return false
		}
	default:
		return false
	}
}

func trimExprSpan(src string, start, end int) (int, int) {
	for start < end && (src[start] == ' ' || src[start] == '\t' || src[start] == '\r' || src[start] == '\n') {
		start++
	}
	for end > start && (src[end-1] == ' ' || src[end-1] == '\t' || src[end-1] == '\r' || src[end-1] == '\n') {
		end--
	}
	return start, end
}

func previousWordBefore(src string, pos int) string {
	i := pos - 1
	for i >= 0 && (src[i] == ' ' || src[i] == '\t' || src[i] == '\r' || src[i] == '\n') {
		i--
	}
	if i < 0 {
		return ""
	}
	end := i + 1
	for i >= 0 && (isIdentPart(src[i]) || src[i] == '$') {
		i--
	}
	return src[i+1 : end]
}

func isDeclKeyword(word string) bool {
	switch word {
	case "const", "let", "var", "function", "class", "return", "new", "typeof", "await", "yield":
		return true
	}
	return false
}

// scanStyleSites finds static style literals inside a component segment.
func scanStyleSites(src string, seg componentSegment) []hmrStyleSite {
	var sites []hmrStyleSite
	index := 0
	for i := seg.start; i < seg.end; {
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
		if isIdentStart(c) {
			word, end := readIdentifier(src, i)
			prev := byte(0)
			if i > 0 {
				prev = src[i-1]
			}
			if word == "style" && prev != '.' && prev != '$' && !isDeclKeyword(previousWordBefore(src, i)) {
				j := skipTrivia(src, end)
				if j < len(src) && src[j] == '=' {
					j = skipTrivia(src, j+1)
					if j < len(src) && src[j] == '{' {
						closeIdx := findBalancedFrom(src, j, '{', '}')
						if closeIdx > j {
							s, e := trimExprSpan(src, j+1, closeIdx)
							if s < e && src[s] == '{' && src[e-1] == '}' {
								expr := src[s:e]
								if isStaticStyleLiteral(expr) {
									sites = append(sites, hmrStyleSite{
										Component: seg.name,
										Key:       fmt.Sprintf("%s#style%d", seg.name, index),
										Start:     s,
										End:       e,
										Spec:      expr,
										Hash:      shortContentHash(expr),
									})
									index++
								}
								i = closeIdx + 1
								continue
							}
						}
					}
				}
			}
			i = end
			continue
		}
		i++
	}
	return sites
}

func componentSourceWithStylePlaceholders(src string, seg componentSegment, sites []hmrStyleSite) string {
	var b strings.Builder
	last := seg.start
	for _, site := range sites {
		if site.Start < last || site.End > seg.end {
			continue
		}
		b.WriteString(src[last:site.Start])
		b.WriteString("__MYGO_HMR_STYLE__")
		last = site.End
	}
	b.WriteString(src[last:seg.end])
	return b.String()
}

// scanModuleMetadata extends scanModuleComponents with extracted static style
// sites. Component hashes ignore extracted style literal contents so style-only
// edits keep every component signature stable; adding/removing a style literal
// or editing uncovered/dynamic expressions still changes the component hash.
func scanModuleMetadata(src string) (map[string]string, string, []hmrStyleSite) {
	segments := scanComponentSegments(src)
	components := make(map[string]string, len(segments))
	var allSites []hmrStyleSite
	sitesBySeg := make([][]hmrStyleSite, len(segments))
	for i, seg := range segments {
		sites := scanStyleSites(src, seg)
		sitesBySeg[i] = sites
		allSites = append(allSites, sites...)
	}
	var outside strings.Builder
	last := 0
	for i, seg := range segments {
		if seg.start < last {
			continue
		}
		outside.WriteString(src[last:seg.start])
		components[seg.name] = shortContentHash(componentSourceWithStylePlaceholders(src, seg, sitesBySeg[i]))
		last = seg.end
	}
	outside.WriteString(src[last:])
	sort.SliceStable(allSites, func(i, j int) bool { return allSites[i].Start < allSites[j].Start })
	return components, shortContentHash(outside.String()), allSites
}

func styleSiteEdits(moduleID string, sites []hmrStyleSite) []stateEdit {
	edits := make([]stateEdit, 0, len(sites))
	for _, site := range sites {
		fullKey := moduleID + "#" + site.Key
		edits = append(edits, stateEdit{
			start: site.Start,
			end:   site.End,
			repl:  fmt.Sprintf("__mygo_hmr_style(%q)", fullKey),
		})
	}
	return edits
}
