package mygo

import (
	"errors"
	"fmt"
	"strings"

	s "github.com/egoist/mygo/style"
	"github.com/egoist/mygo/ui"

	"mygotsx/protocol"
)

func (a *Adapter) buildInlineError(msg string) ui.Element {
	el := ui.Column().
		Label("mygo-tsx-error-card").
		Style(s.Of(
			s.Padding(12), s.Gap(8),
			s.Background(s.Palette.Surface),
			s.BorderWidth(1), s.BorderColor(s.Palette.Danger),
			s.Radius(6),
		))
	el.Children(func() {
		ui.Text(msg)
	})
	return el
}

func (a *Adapter) buildErrorCard() {
	el := ui.Column().
		Label("mygo-tsx-error-card").
		Style(s.Of(
			s.Padding(12), s.Gap(8),
			s.Background(s.Palette.Surface),
			s.BorderWidth(1), s.BorderColor(s.Palette.Danger),
			s.Radius(6),
		))
	el.Children(func() {
		ui.Text("界面渲染错误").Style(s.Of(s.TextColor(s.Palette.Danger)))
		ui.Text(func() string { return a.errorText.Get() })
		ui.Show(func() bool { return a.errorDetail.Get() != "" }, func() {
			ui.Text(func() string { return a.errorDetail.Get() }).
				Style(s.Of(s.TextColor(s.Palette.TextMuted), s.FontSize(12), s.NoWrap(false)))
		})
		if a.onReload != nil {
			ui.Button("重新加载").Label("重新加载").OnClick(func() {
				if a.onReload != nil {
					a.onReload()
				}
			})
		}
	})
}

// formatErrorDetail renders structured error context for the native error
// overlay without changing the structured error returned by Instance.Err.
// In DevMode it includes category, node/component path/prop, compile location,
// runtime phase/stack excerpt, timeout/memory summaries and the latest
// successful/failed Reload generation and attempt counters. In Release mode it
// degrades to the category and a compact reload summary, omitting internal
// paths, props, phases and JS stacks.
func formatErrorDetail(err error, devMode bool, info ReloadInfo) string {
	if err == nil {
		return ""
	}
	lines := make([]string, 0, 12)
	if code := protocol.CodeOf(err); code != "" {
		lines = append(lines, "错误类型: "+code)
	}
	if devMode {
		var re *protocol.RenderError
		if errors.As(err, &re) {
			if re.NodeType != "" || re.NodeID != 0 {
				lines = append(lines, fmt.Sprintf("节点: %s (#%d)", re.NodeType, re.NodeID))
			}
			if re.Path != "" {
				lines = append(lines, "组件路径: "+re.Path)
			}
			if re.Prop != "" {
				lines = append(lines, "属性: "+re.Prop)
			}
		}
		var rte *protocol.RuntimeError
		if errors.As(err, &rte) {
			if rte.Phase != "" {
				lines = append(lines, "阶段: "+rte.Phase)
			}
			if rte.Location != nil && !rte.Location.IsZero() {
				lines = append(lines, "位置: "+rte.Location.String())
			}
			stackText := rte.Stack
			if rte.MappedStack != "" {
				stackText = rte.MappedStack
			}
			if stack := trimStack(stackText, 12); stack != "" {
				lines = append(lines, "调用栈:\n"+stack)
			}
		}
		var ce *protocol.CompileError
		if errors.As(err, &ce) {
			if ce.File != "" {
				loc := ce.File
				if ce.Line > 0 {
					loc += fmt.Sprintf(":%d", ce.Line)
					if ce.Column > 0 {
						loc += fmt.Sprintf(":%d", ce.Column)
					}
				}
				lines = append(lines, "位置: "+loc)
			} else if ce.Location != nil && !ce.Location.IsZero() {
				lines = append(lines, "位置: "+ce.Location.String())
			}
		}
		var te *protocol.TimeoutError
		if errors.As(err, &te) {
			detail := "任务: " + te.Stage
			if te.Duration > 0 {
				detail += fmt.Sprintf(" (超时 %s)", te.Duration)
			}
			lines = append(lines, detail)
		}
		var mle *protocol.MemoryLimitError
		if errors.As(err, &mle) {
			lines = append(lines, fmt.Sprintf("内存: 上限 %d 字节 / 存活 %d 字节 / 已分配 %d 字节", mle.Limit, mle.Live, mle.Allocated))
		}
	}
	if info.Generation != 0 || info.Attempts != 0 {
		if devMode {
			lines = append(lines, fmt.Sprintf("重载: 世代 %d · 尝试 %d（成功 %d / 失败 %d / 回滚 %d）",
				info.Generation, info.Attempts, info.Successes, info.Failures, info.Rollbacks))
			if info.LastSuccessGeneration != 0 {
				if info.LastSuccessAttempt > 0 {
					lines = append(lines, fmt.Sprintf("最近成功重载: 世代 %d（第 %d 次尝试）", info.LastSuccessGeneration, info.LastSuccessAttempt))
				} else {
					lines = append(lines, fmt.Sprintf("最近成功重载: 初始加载（世代 %d）", info.LastSuccessGeneration))
				}
			}
			if info.Failures > 0 {
				lines = append(lines, fmt.Sprintf("最近失败重载: 第 %d 次尝试（阶段 %s，保留世代 %d）",
					info.LastFailureAttempt, info.LastFailureStage, info.Generation))
			} else {
				lines = append(lines, "最近失败重载: 无")
			}
		} else {
			lines = append(lines, fmt.Sprintf("重载: 世代 %d · 尝试 %d · 失败 %d", info.Generation, info.Attempts, info.Failures))
		}
	}
	return strings.Join(lines, "\n")
}

func trimStack(stack string, maxLines int) string {
	stack = strings.TrimSpace(stack)
	if stack == "" {
		return ""
	}
	stack = strings.ReplaceAll(stack, "\r\n", "\n")
	lines := strings.Split(stack, "\n")
	if len(lines) > maxLines {
		lines = append(lines[:maxLines], "…")
	}
	out := strings.Join(lines, "\n")
	const maxChars = 1200
	if len(out) > maxChars {
		out = out[:maxChars] + "…"
	}
	return out
}
