# Phase 0 · 依赖与版本锁定（P0-1）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-28 |
| 环境 | Windows amd64；`go version go1.27.3 windows/amd64`；Node `v23.11.1`；npm `10.9.2` |
| 模块 | `mygotsx`（`go.mod` 草案，Go `1.27.3`） |

## 锁定的核心依赖

| 依赖 | 锁定版本 | 上游 | 说明 |
| --- | --- | --- | --- |
| MyGo | `github.com/egoist/mygo v1.0.0-beta.17` | GitHub `egoist/mygo` | `go get -m -versions` 确认 `v1.0.0-beta.17` 是最新 tag。本地 modcache 原已有 `v1.0.0-beta.13`，本次取 `beta.17`。MyGo `go.mod` 要求 `go 1.27.3`。 |
| moejs | `github.com/MoeForge/moejs v0.1.1` | GitHub `MoeForge/moejs` | 注意不是 `egoist/moejs`。`moejs v0.1.1` 的 `go.mod` 要求 `go 1.25`，依赖 `github.com/MoeForge/moego v0.1.0-alpha.3`。上游已有 `v0.2.0-alpha.*`，本项目按路线图锁定 `v0.1.1`。 |
| esbuild | `0.28.2` | `github.com/evanw/esbuild` / npm `esbuild` | Registry 与 Go module 最新版本均为 `0.28.2`。Phase 0 仅锁定草案；Phase 2 起 `go.mod` 将其作为可选子包 `compiler/` 的依赖（`v0.28.2`），核心包 `protocol/runtime/reconciler/adapter/registry` 与根包不 import `compiler`/esbuild。npm 侧 `packages/cli` 仍独立锁定 `0.28.2`。 |
| TypeScript（草案） | `7.1.2` | npm `typescript` | 仅写入 `package.json` 草案，供 Phase 1 的 `@mygo-tsx/core` 类型检查使用；Phase 0 未安装。 |

## 本地文件

- `go.mod`：核心模块 `mygotsx`，直接依赖 `github.com/egoist/mygo v1.0.0-beta.17`、`github.com/MoeForge/moejs v0.1.1`，以及 Phase 2 可选编译器所需的 `github.com/evanw/esbuild v0.28.2`（仅 `compiler/` 子包 import；`go list -deps` 验证核心包不含 esbuild，二进制增量实测见 `phase2-validation.md`）。
- `go.sum`：`go mod tidy` 生成。
- `package.json`：workspaces 与 esbuild / TypeScript 版本草案（`"workspaces": ["packages/*"]`）；没有 `node_modules`、锁文件或构建产物提交。
- 上游源码位置：`$GOMODCACHE/github.com/egoist/mygo@v1.0.0-beta.17/` 与 `$GOMODCACHE/github.com/!moe!forge/moejs@v0.1.1/`。

## 核对命令与结果

```sh
go list -m -versions github.com/egoist/mygo      # 包含 ... v1.0.0-beta.17
go list -m -versions github.com/MoeForge/moejs   # 包含 v0.1.1, v0.2.0-alpha.*
go list -m -versions github.com/evanw/esbuild    # 包含 v0.28.2
go get github.com/egoist/mygo@v1.0.0-beta.17 github.com/MoeForge/moejs@v0.1.1
go mod tidy
```

npm registry 查询（PowerShell `Invoke-RestMethod`）：`esbuild/latest` 为 `0.28.2`，`typescript/latest` 为 `7.1.2`。

## 备注

- MyGo 根包 `github.com/egoist/mygo` 同时包含 WebView 与原生 UI 能力；本项目只使用 `ui`/`style` 原生 UI 路径，不导入 WebView 绑定。
- `plugins/terminal` 是 MyGo 的可选插件包，运行期加载 Ghostty `libghostty-vt`，不属于 `ui`，也不是核心 runtime 的直接依赖；本次额外验证了 `CGO_ENABLED=0 go build github.com/egoist/mygo/plugins/terminal` 可通过。
- 上游版本漂移风险仍在：MyGo 为 beta，moejs 为 v0.1.x / alpha 阶段，后续升级必须走 adapter 契约测试与单独提交。

## Phase 3 复核（2026-12-28）

执行 `go list -m -versions github.com/egoist/mygo`、`go list -m -u github.com/egoist/mygo github.com/MoeForge/moejs` 与 `git ls-remote --tags`：

- MyGo：最新 tag/版本仍为 `v1.0.0-beta.17`（没有更新的 beta/stable），无升级对象。Phase 3 使用了该版本已公开的 `ui.Animate`/`ui.Transition`/`s.Enter`/`s.Exit`/`Transition.Match`/`ui.Canvas`/`ui/shader` 能力，全部测试通过。
- moejs：最新稳定仍为 `v0.1.1`；`v0.2.0-alpha.1` ~ `alpha.7` 仅有 alpha 预发布，不满足「证据充分且不追 alpha/beta」的升级条件，继续保持锁定 `v0.1.1`。
- esbuild `0.28.2` / TypeScript `7.1.2` 无升级。核心包仍不依赖 esbuild。
- 结论：Phase 3 不做依赖升级；保持 `go.mod` 与 `package.json` 锁定不变，并在 CHANGELOG 说明。
