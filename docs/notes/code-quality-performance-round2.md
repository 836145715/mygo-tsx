# 性能优化轮次 2（Gallery Session 内存 / 主题与页面切换延迟 / 冗余清理）

> **历史记录（Node 时代）**：本记录中的 npm / Node / `packages/cli` / tsc / `scripts/*.mjs` 命令与路径属于当时环境，已被 Go-only 工具链取代；当前命令见 [development.md](../development.md)、[verification.md](../verification.md) 与 [go-only-docs.md](./go-only-docs.md)。

- 对应审查报告：[`code-quality-review.md`](./code-quality-review.md) §3/§4/§5（2026-12-28）
- 代码提交：`22fb0e0`（adapter 节点信号懒分配）、`0b3c189`（Engine 共享 reload 源码）、`4a506c2`（bridge 批量协议 + 静态绑定裁剪 + 复用的 apply/mirror）、`5e2d3e3`（mygoui 原生主题 Token + Gallery 持久页面壳/侧栏 For）、`fb50471`（Gallery 内存/延迟/分页基准与 breakdown）；本记录与文档/CURRENT/README 更新随文档提交推送。
- 验证方式：仅本地验证与 `git push origin main`；**未运行/未触发/未等待/未触发 GitHub Actions CI**。工作区原有 `package.json` `packageManager` 改动未纳入任何提交。

## 1. 环境与复测口径

- 环境：Windows amd64（PowerShell），Go `go1.27.3`、Node `v23.11.1`、npm `10.9.2`、12th Gen Intel i5-12400（12 线程）。
- 无头 Tester = `ui.NewTester` CPU 布局/光栅；Windows 计时粒度约 0.5–1 ms（短样本 p50/p95 呈离散值），所有交互延迟为同一测试进程内的墙钟时间，含 `tt.Click` + `spec` 生效所需 `tt.Frame()` 轮询/布局绘制；与审查报告 §5.4 同口径，便于前后直接对比。
- 可重复基准均在仓库内 opt-in（默认 `go test ./...` 立即 skip，不拖慢常规测试）：
  - `MYGO_TSX_GALLERY_METRICS=1 CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -run TestGalleryMetrics -count=1 -v -timeout 300s`
    - `TestGalleryMetricsMemoryBreakdown`：N=1/N=4 边际内存拆分（只 Load 未渲染 UI / 完整渲染 / 渲染后关闭 Tester 保留实例）；
    - `TestGalleryMetricsMemory`：N=1/2/4 完整 Gallery Session 边际内存（相对空 Tester 基线，同 launcher 口径）；可选 `MYGO_TSX_GALLERY_PPROF=<文件>` 输出 `inuse_space` heap profile；
    - `TestGalleryMetricsLatency`：主题切换（60）、accent 切换（60）、Button↔Input 页面切换（40）延迟分布；
    - `TestGalleryMetricsPageCost`：经 `lab.tsx` 隔离的 39 个组件页成本（nodes/styles/callbacks + 相对未知页的增量 heap）。
  - `MYGO_TSX_LAUNCHER_METRICS=1 CGO_ENABLED=0 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v -timeout 180s`：Launcher 回归基线。
- 实验发现并修正了基准本身的一个预热竞态：accent 预热循环原先用旧文本（Violet）作为条件，点击后条件在旧文本尚未刷新时立即为真，导致后续计数错位；已改为每步等待目标 accent 文本（`fb50471`）。不影响生产代码。

## 2. 前后对比总表

| 指标 | 轮次 2 基线（复测） | 轮次 2 后（最终） | 变化 | NFR / 判定 |
| --- | ---: | ---: | ---: | --- |
| 完整 Gallery Session 边际内存 | **7.28–7.33 MiB/实例**（复测 7.33，26 个节点样本 N=1/2/4） | **3.26 MiB/实例**（N=1 Δ9.54 MiB，N=4 Δ19.33 MiB） | **−55.5%** | 目标 2 MiB，仍 OVER（见 §5 归因） |
| Gallery 主题切换 p95 | **5.0–6.0 ms**（复测 6.0 ms） | **1.5–2.0 ms** | **−67%～−75%** | PASS（<5 ms） |
| Gallery accent 切换 p95 | **5.0 ms** | **0.57–1.0 ms** | **−80%～−89%** | PASS（<5 ms） |
| Gallery 页面切换（Button↔Input）p95 | **10.0–10.5 ms** | **3.1–3.75 ms**（均值 2.3–3.1 ms） | **−64%～−70%** | PASS（<5 ms） |
| Gallery 初始节点 / 样式 / 回调 | 332 / 101 / 67（AppliedOps 834） | **319 / 101 / 67**（AppliedOps 805） | 少 13 节点 | — |
| 单页组件预览成本（lab，隔离页） | 7–31 nodes，5–15 styles，0–7 callbacks；heap 0.27–1.22 MiB/页 | **同节点数，heap 0.17–0.86 MiB/页**（按钮 184 KiB、Switch 167 KiB、Accordion 699 KiB、Scroll Area 862 KiB） | **约 −30%～−45%** | 持续预算参考 |
| Launcher UI 边际内存 | 544.5 KiB/实例（复测 557,568 B） | **356.2 KiB/实例**（364,789 B） | **−35%** | PASS（<2 MiB） |
| stress UI（40 rows + List40）边际内存 | 1.76 MiB/实例（复测 1.76） | **0.69 MiB/实例**（710,363 B） | **−61%** | PASS（<2 MiB，余量恢复） |
| Launcher stream→UI p95（200 样本） | 509.1 µs | **508 µs** | 持平 | PASS（<5 ms） |
| Launcher Input→onChange→UI p95（200 样本） | 519.7 µs | **518.8 µs** | 持平 | PASS（<5 ms） |
| Launcher 100 次 Reload / 50 轮 Load/Close | +0.86 MiB / +0.50 MiB，句柄/subscriber/goroutine 稳定 | +0.94 MiB / −0.14 MiB，句柄（22/11/7）与 goroutine 稳定（reload avg 1.25 ms，p95 2.0 ms） | 稳定 | 无泄漏回归（heap 差值受共享源码 cache/分片波动，不构成泄漏；测试断言全部通过） |

注：最终 `TestGalleryMetricsMemory` 单独运行时 baseline 空 Tester ≈1.45 MiB，N=1 delta ≈9.54 MiB，N=2 Δ≈12.74 MiB，N=4 Δ≈19.33 MiB，边际 3,420,792 B（3.26 MiB）。同进程运行 breakdown 后再跑 memory 时空 Tester 基线会因平台字体/缓存变高，但 N=1/N=4 边际一致（≈3.38 MB）。页面延迟受 Windows 计时粒度和偶发 GC 影响，p95 在 3.1–3.8 ms 间波动，偶见单次 33 ms 离群值；p50 约 2.0 ms。

### 2.1 分阶段实测（同一口径）

| 阶段 | 完整 Session 边际内存 | 主题 p95 | accent p95 | 页面 p95 |
| --- | ---: | ---: | ---: | ---: |
| 基线（轮次 1 后） | 7.33 MiB | 6.0 ms | 5.0 ms | 10.5 ms |
| + adapter 节点信号懒分配（`22fb0e0`） | 5.53 MiB | 5.7 ms | 5.0 ms | 9.0 ms |
| + mygoui 原生主题 Token（`5e2d3e3` 前半，`4a506c2` 的 `ld:` 解析） | 5.45 MiB | 2.0 ms | 1.0 ms | 9.5 ms |
| + bridge 批量/静态绑定裁剪/核心懒分配/源码共享 | 3.92–4.42 MiB | 2.0 ms | 0.57–1.0 ms | 4.0–5.0 ms |
| + Gallery 持久页面壳/侧栏 For/去除 count Box（最终 `5e2d3e3` + `fb50471`） | **3.26 MiB** | **1.5–2.0 ms** | **0.57–1.0 ms** | **3.1–3.75 ms** |

（中间阶段值来自不同开发节点的临时测量，最终以 §2 表内复测为准。）

## 3. 关键优化项（改了什么 / 为什么有效 / 前后数据）

### 3.1 Adapter 节点记录信号懒分配（`22fb0e0`）

- **改动**：`NodeRecord` 的 40+ 个 MyGo 属性 Signal 从 `newRecord` 全量构造改为按首次访问懒创建访问器；`events`/`propSignals`/`propWatchers` 懒分配；`treeExpanded` 仅在 Tree 展开状态使用时创建；测试同步访问器。
- **原因**：331 个节点中典型节点只用到 style/text/children/disabled/hidden 等 4–6 个信号，旧实现为每个节点分配 ~40 个 signal + 多个 map；profile 中 `newRecord` 占 instance 内存约 2 MiB。
- **结果**：边际内存 7.33 → **5.53 MiB**（−1.8 MiB）；页面切换 p95 10.5 → 9.0 ms（节点创建成本下降）。

### 3.2 mygoui 原生主题 Token 解析与颜色对（`5e2d3e3`、`4a506c2` style.go）

- **改动**：
  - `packages/mygoui-tsx/src/appearance.ts` 新增 `themedTokens(app)` 懒 Tokens Proxy：`markNativeTheme(app)` 由 `ThemeProvider` 调用后，与 `nativePalette` 完全一致的 15 个 token 直接返回 MyGo 语义 token 名（`foreground`→`text`、`background`、`surface`、`border`、`accent`→`accent` 等），不读取 `app.dark/app.accent`；`borderSubtle`/`surfaceRaised`/`textSecondary` 及 tones 返回编码的 `ld:#light:#dark` 颜色对；`control`/`accentStrong`/`accentSubtle`/`accentBorder`/`shadows` 仍按当前 appearance 解析。
  - `ThemeProvider` 通过 `markNativeTheme(app)` 启用；未使用 ThemeProvider 的独立组件仍返回 `Palette` 具体 hex，视觉不变。
  - 颜色数学 `mix`/`mixOklab`/`alpha` 通过 `theme/color.ts` 注册的 resolver 接受原生 token 名与 `ld:` 对（当前 `activeAppearance` 解析），保持组件内 `mix(t.foreground, t.background, …)` 行为一致。
  - Adapter `resolveColor` 支持 `ld:#light:#dark`（`s.LightDark`，仅静态少量 pair，远低于 MyGo 224 上限；超过上限的非法格式报错），MyGo 在绘制时按主题解析；`nativePalette` 未改动。
  - `tokensOf()`、`appearance.tokens/tokenStyle`、UIArc 组件与 Gallery 的 `t()` 全部改用 `themedTokens(app)`；`Palette()` 公共 API 保持返回具体 hex 不变。
- **原因**：旧实现在每次 `t()` 都读 `app.dark.get()`/`app.accent.get()`，主题/accent 切换会触发全部 ~250 个动态 style effect、`stableStringify` + 重新注册/下发 style ID（主题切换 278 ops，含 208 setProp + 69 registerStyles）。改为原主题 token 与静态颜色对后，大部分样式不再依赖 JS 信号，切换只更新原生 ThemeProvider palette。
- **结果**：主题 p95 6.0 → **2.0 ms**（后续稳定 1.5–2.0 ms），accent p95 5.0 → **0.57–1.0 ms**；累计 120 次切换后 Styles 增长从 182 降至 118（初始 101）；Gallery 现有像素/主题/响应式/组件测试全部通过。

### 3.3 Gallery 持久页面壳 + 响应式列表复用（`5e2d3e3`）

- **改动**：
  - `App.tsx` 不再为 39 个已实现页各建一个 `Show + ControlsPage` 并在切换时卸载/重建整页，而是用单个 `Show` 托管唯一 `ControlsPage`，并把 `activeSection/activeGroup/activePage` 传入；`ControlsPage` 的面包屑/标题/摘要/API/键盘/无障碍/Related 改为响应式 getter/`For`。
  - `PreviewTabs` 用 `For` 按当前页面 `moduleId` 仅重建预览子树（页面映射到同一共享组件时复用），Code 分支按代码内容 key 重建 `CodeBlock`；`ApiTable` 用索引 `For` 复用 API 行节点仅更新文本；`KeyboardTable`/`Related` 用 `For` 动态行；代码页/标签与预览切换语义保持。
  - `Sidebar`：可见分组与分组内页面改用 `For`（`visibleGroups`/`visiblePages`），折叠分组/过滤隐藏页面不再保留整棵 JSX 描述符树；每页 active 样式从 39 个共享 `activeGroup/activePage` 订阅改为每页独立 active 布尔 signal + 一个同步 `effect`，切换时只有旧/新两行样式 effect 运行。
  - 导航分组计数 `Box` 包裹合并为单个 `Text`（label `nav-count-*` 保留），节点 332→319。
- **原因**：页面切换此前 271 ops（创建 129 个节点、卸载旧子树），JS 侧 1.9 ms 以上 + 大量描述符/闭包内存；侧栏 Show 还保留了未打开分组（47 个占位页 + 已实现页）的整棵描述符。
- **结果**：页面 p95 9.5 → **3.1–3.75 ms**，均值 2.3–3.1 ms；Sidebar `For` 单独降低边际内存约 0.24 MiB，持久壳进一步降低页面 JS 开销；节点 319，初始 AppliedOps 834→805。

### 3.4 @mygo-tsx/core 桥接批量化与静态绑定裁剪（`4a506c2`）

- **改动**：
  - **批量协议**：核心所有协议操作（`createNode/createText/registerStyles/setProp/insertChild/removeChild/addEvent`）改为 JS 侧本地单调分配 node ID 并缓冲到数组，`flushOps` 一次性 `bridgeBatchCommit(ops)`（JSON 一次序列化/Go 一次 `DecodeOps`），不再每个 op 一次宿主调用/JSON 编解码。`bridge-stub.mjs` 相应展开 batch ops 保持单测观察形状。
  - **Dynamic 清单**：`protocol.Op` 新增可选 `Dynamic []string`（`json:"dynamic,omitempty"`），核心 `createNode/createText` 始终发送（静态节点为空数组；动态 prop/style/children marker 列出）；Go adapter 对旧宿主模块（未带 `Dynamic`：nil）保持“所有绑定响应式”的向后兼容，core 显式空数组则使用静态直设。
  - **静态/动态区分**：核心用 `captureValue/captureText/captureStyle` 在挂载期捕获 getter 读取的信号集合但不订阅父挂载 effect：
    - 零依赖的 style/text/普通 prop getter 直接按静态值进入 create 节点，不创建 JS Effect，也不进 Dynamic 清单；
    - 有依赖的 getter 用捕获的依赖集合直接 seed Effect（跳过重复首次求值/二次 `stableStringify`/intern），并在信号变化时更新；
    - `HostNode.dynamicChildren` 由 Show/For 标记并写入 `children` Dynamic；静态子树用直接循环而非 `ui.For` 响应式 watcher。
  - **Adapter 静态直设**：`style`/`text`/`label`/`disabled`/`hidden`/`checked`/`mixed`/access flags/placeholder/children 在非动态时使用 MyGo 静态 setter（`s.Attr`、`string`、`bool`）避免 Bind/Watch；动态时保留 signal 回调。旧版/缺标记节点走兼容动态路径。若历史记录在 build 后才首次收到缺失的 disabled/hidden prop，adapter 通过 `maybeRebuildForBinding` 触发一次 `epoch` 根重建（`applyBatchOnUI` 验证）。
  - **核心对象精简**：合并 `HostNode`/`CompositeEntry`/`ShowEntry`/`ForEntry` 与 Owner（去掉独立 wrapper Owner 对象）；`entries/synced/mirror` 懒分配，mirror 首次写时 copy-on-write；`Effect` 直接作为 Owner cleanup 目标（不额外分配闭包）；简单 getter effect 跳过 per-run Owner；`captureCall` 懒创建 deps Set；`syncChildren` 去 Set 改用小数组查重；文本子节点/信号直通避免多余 descriptor 与闭包；`callbackIds` 死字段移除。
  - **Session/adapter 批处理**：`applyBatchOnUI` 复用单元素 slice、`updateUIMirror` 对 registerStyles/createNode/createText/setProp 直接跳过、只在真正改变事件/子节点的 op 加锁；`Session.children` 内层 map 按需分配；`NodeRecord.treeExpanded` 懒创建。
  - **核心兼容性修复（过程中发现）**：最初的 Dynamic 裁剪假设所有模块都带标记，导致使用虚拟 bridge 的旧式宿主模块（`mygotsx_integration_test`/reload/archive fixture）静态 Text 后无法接收 `setProp` 更新；现以“缺省 nil = 动态兼容、核心显式 [] = 静态”双模式修复，`go test ./...` 与 race 全通过。
- **结果**：JS page switch 回调/样式注册开销大幅降低（页面 p95 从 9.5→4.0 左右，后续持久壳到 3.1–3.75）；主题/accent 切换发送 op 数从 278 降至 ~15–23；节点级 JS/Go 临时分配和 MyGo reactive watch 数明显下降；结合 3.2/3.3 使总边际内存从 5.45 → 3.26 MiB。

### 3.5 其它定向清理（`0b3c189` 等）

- **Engine 共享 reload 源码**：`Instance.storeLastSource` 原先每个实例复制 `ModuleSource.Source`（Gallery 约 391 KB/实例）；`Engine.sharedSource` 按 `runtime.Module.Hash()` 内容寻址缓存不可变字节（上限 16 项/8 MiB，LRU 淘汰），同 Engine 多实例共享一份；`lastSource()` 仍复制给 error-card reload 防御。边际内存约 −0.37 MiB/实例，新增 `TestSharedLastSourceAcrossInstances`。
- **死字段/冗余**：移除 `HostNode.callbackIds`；懒分配 `events`/`propSignals`/`propWatchers`/`treeExpanded`；Sidebar 分组计数 Box 合并；Session `children` 内层 map 懒分配；`ui.For` watcher 仅在动态 children 使用。未引入新依赖/未改公共 Palette/nativePalette/API 语义。

## 4. 单页 / 组件级成本与预算

`TestGalleryMetricsPageCost` 经 `lab.tsx` 隔离单个组件页预览，测得（固定 lab 壳相对空 Tester 约 4.0 MiB，不计入下列增量）：

- 39 页规模：**7–31 nodes**（中位 ~14），**5–15 styles**（中位 ~10），**0–7 callbacks**（中位 ~3）；
- 页增量 heap：**0.17–0.86 MiB/页**（均值约 0.55 MiB，较轮次 1 约 0.27–1.22 MiB 下降 ~30–45%）；
- 最重页：Scroll Area（31 nodes / 0.86 MiB）、Avatar（17 / 0.85）、Progress（17 / 0.82）、Separator（13 / 0.80）、Tooltip（13 / 0.75）；最轻：Switch（9 / 0.17）、Toggle（7 / 0.18）、Button（12 / 0.18）。
- 预算建议：单页预览组件树（含 JS core 节点、adapter NodeRecord、Tester UI）建议控制在 **≤0.8 MiB/页、≤30 nodes**；新增页面优先减少无视觉必要的包装 Box/Column（如已有 label 容器可复用、轻量文本避免多层 Box）并把非响应式样式写为静态对象或纯 token getter，避免动态 effect。

## 5. 未达标项与归因（2 MiB 目标）

**结论：完整 Gallery Session 从 7.33 MiB 降至 3.26 MiB（−55.5%），但尚未达到 NFR-P4 2 MiB；延迟三项均已达标。** 按本仓库口径（相对空 Tester 的 N=1/N=4 边际）拆解（`TestGalleryMetricsMemoryBreakdown` 最终结果）：

| 口径 | 边际内存 | 含义 |
| --- | ---: | --- |
| 仅 Load，不渲染 UI（`no-ui`） | **2.57 MiB** | 已加载 Session 的 JS 核心对象树（319 个 HostNode/组件 Entry/Effect/闭包/mirror/descriptor）+ Go Session 句柄表 + 尚未 UI apply 的 pending batch（~0.6 MiB，实际渲染后会释放） |
| 渲染后关闭 Tester 树（`no-tester-tree`） | **2.87 MiB** | 已 apply 后的 JS core 树 + Go Session 句柄表 + adapter NodeRecord/styles；不含 MyGo Tester UI 树 |
| 完整渲染（`full`） | **3.26 MiB** | 以上 + 无头 MyGo Tester 的 319 节点 UI 树/文本布局/样式表（增量约 **0.39 MiB**） |

结合 heap profile：
- **JS core/Realm 对象 ~1.6–2.0 MiB**（最大头）：moejs 每个 JS 对象/数组/闭包的开销较高，319 个核心节点（HostNode/Owner 合并后仍有组件 Composite/Show/For Entry、Effect+deps Set、闭包、mirror/动态名数组等）以及 TSX 组件返回的描述符/闭包；Gallery 的 5 分区 catalog/39 页静态元数据与整包 JS 运行态每实例都会在独立 Realm 中存在。即使把组件页元数据改为懒构建实测仅节省约 0.05 MiB（说明常量/字符串本身共享较好，主要成本是每实例运行时对象图），已回退该改动避免无谓大改。
- **Adapter Go 状态 ~0.8–1.0 MiB**：319 个 `NodeRecord`（struct 本身 + 仍在使用的 style/text/children 等 MyGo Signal + `props`/`dynamic`/`events` map），113 个已编译样式（`rawStyles` + `styles` + `styleCache` 键），Go Session 的 node/style/callback/children 句柄表。
- **MyGo 无头 Tester UI 树 ~0.39 MiB**：319 节点（318 子树 + 根 wrapper）/101 样式/67 回调的布局、文本段落、样式表与局部 reactive 绑定；已是相对较小的部分。

要逼近 2 MiB 需要结构性改动（超出本轮“不改变视觉/行为/API”约束或收益/风险比不佳，建议作为后续独立任务评估）：
1. **减少常驻节点数**：当前 Shell 已占 ~190 节点（13 个分组头 + 6 个开放分组的 39 个页面按钮 + TopBar + 滚动/页脚），活动页 ~130 节点。可评估原生/虚拟化 Sidebar（只渲染可见行，把 Sidebar 改为 MyGo 原生 `ui.Sidebar` 或窗口化列表）、折叠/虚拟化 API/Keyboard 表、复用同一组 layout 节点——预计可降 200–400 KiB JS+UI+adapter，但会改变交互/视觉实现。
2. **进一步合并/替换 JS 核心节点对象**：把 HostNode 的 owner/effects 进一步扁平化、静态子树预编译为批量 native 描述符（类似 P2-11 原生特化）或让非交互静态节点不建 JS 对象；可再省 ~0.3–0.6 MiB，但需要重做核心生命周期/清理语义，回归风险高。
3. **Adapter NodeRecord 紧凑化**：把 Canvas/Shader 等稀有字段移入可选子结构、把静态 style/text/label/disabled 直接存普通字段而非 Signal、缩小 dynamic map 为位图、样式编译缓存按内容哈希复用并释放 rawStyles；预计 0.15–0.3 MiB，属下一轮低风险收尾。
4. **JS bundle/Realm 装载成本**：把 39 个页面组件改为按需模块/懒加载（CLI 单文件 bundle 下需运行时模块表/懒初始化）可降低每实例闭包/描述符，但改动构建与组件注册模型；当前已验证仅懒元数据收益有限。

暂不把预算硬性压到 2 MiB 而不改视觉：在现有 5 分区完整导航 + 39 实现页 + 单页 API/Keyboard/Code 元数据 + UIArc 视觉细节下，3.2–3.3 MiB 是“完整无头 Session + Tester 树”口径下的现实区间；Launcher 类轻量应用已远低于 2 MiB（0.36 MiB）。

## 6. 本地验证证据

| 命令 | 结果 |
| --- | --- |
| `npm run build:core` | 通过，同步 `runtime/core_virtual.js`（40.1 KB）、`runtime/jsx_runtime_virtual.js`（2.9 KB） |
| `npm run test:core` | `core tests passed`（含动态清单/静态 getter 回归） |
| `npm run test:mygoui` | theme + component tests passed（含 native token/`ld:` 颜色对/resolver 回归） |
| `npm run typecheck:examples` | 通过（无输出） |
| `npm run build:examples` | 全部 7 示例构建成功（gallery 406,656 B） |
| `go vet ./...` | 无输出 |
| `gofmt -l .` | 无输出 |
| `CGO_ENABLED=0 go test ./... -count=1 -timeout 300s` | 全部包 PASS（含 adapter/reconciler/gallery/launcher/legacy bridge fixtures） |
| `CGO_ENABLED=1 go test -race ./... -count=1 -timeout 480s` | 全部包 PASS，无 race 报告 |
| `MYGO_TSX_GALLERY_METRICS=1 go test ./examples/mygoui-tsx-gallery -run TestGalleryMetrics -count=1 -v` | memory/breakdown/latency/page cost 全 PASS；数据见 §2/§4 |
| `MYGO_TSX_LAUNCHER_METRICS=1 go test ./examples/launcher -run TestLauncherMetrics -count=1 -v` | 全 PASS；marginal 356.2 KiB / stress 693.7 KiB，延迟 p95 508/519 µs，reload/load-close 稳定 |
| `CGO_ENABLED=0 go test ./examples/mygoui-tsx-gallery -count=1` | 全部 Gallery 交互/主题/响应式/滚动/新组件/清理回归通过 |
| `examples/launcher -run TestLauncherHeadlessMultiInstanceInteractions -count=50` | 轮次 1 后已稳定；本轮未再改动受控输入路径，全量 Go/race 覆盖 |
| 真实窗口 opt-in smoke | 未设置 `MYGO_TSX_*_WINDOW`，默认 skip（本地无交互桌面会话，未执行真实窗口）；不影响无头验证 |
| GitHub Actions CI | **未运行/未触发/未等待** |

## 7. 后续建议

- 下轮优先做 **低风险 adapter 紧凑化**（静态 props 去 Signal、`NodeRecord` 稀有字段外置、`dynamic` 位图、样式缓存释放 `rawStyles`）并复测 `TestGalleryMetricsMemoryBreakdown`；预计 ~3.0 MiB。
- 若必须达到 2 MiB，需要立项改变 Gallery DOM/Sidebar 渲染策略（原生 Sidebar/虚拟化列表）或核心静态子树批量编译，并把视觉/交互回归纳入验收（当前像素/交互测试已覆盖可作为基线）。
- 持续将 `MYGO_TSX_GALLERY_METRICS=1`、`MYGO_TSX_LAUNCHER_METRICS=1` 在性能相关提交前后各跑一次，记录 N=1/4 边际与 p95；`TestGalleryMetricsMemoryBreakdown` 可快速判断内存增量来自 JS、adapter 还是 UI 树。
- 保留对 legacy 宿主模块（不带 `Dynamic` 清单）的兼容回归；如未来协议升版，可要求所有虚拟模块显式声明动态 props 并在文档中标注旧模式为兼容路径。
