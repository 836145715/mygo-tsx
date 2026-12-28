# Phase 0 · 依赖与版本锁定（P0-1）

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
| esbuild | `0.28.2` | `github.com/evanw/esbuild` / npm `esbuild` | Go module 最新版本与 npm registry `esbuild/latest` 均为 `0.28.2`。Phase 0 仅锁定草案，不引入 `compiler/` 实现，也不提交 `node_modules`。 |
| TypeScript（草案） | `7.1.2` | npm `typescript` | 仅写入 `package.json` 草案，供 Phase 1 的 `@mygo-tsx/core` 类型检查使用；Phase 0 未安装。 |

## 本地文件

- `go.mod`：核心模块 `mygotsx`，直接依赖仅 `github.com/egoist/mygo` 与 `github.com/MoeForge/moejs`（及它们的传递依赖）。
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
