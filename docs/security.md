# 安全模型

本文描述 mygo-tsx 的威胁模型、默认沙箱与资源限制、宿主能力暴露与校验、编译器导入限制、图形/Shader 信任、归档签名与已知边界。实现细节见 [02-architecture.md](./02-architecture.md) 与 [extensions.md](./extensions.md)。

## 1. 威胁模型与信任假设

- **不可信输入**：第三方编译产物（`dist/ui.js`）、动态下发的 TSX 源码、AI 生成的 TSX 源码、被篡改的模块产物或 `.mygopkg` 归档、来自不可信作者的自定义 shader 源码。
- **可信基础**：宿主 Go 应用代码、宿主显式授权的函数/服务/控件工厂、宿主提供的可信公钥集合。
- **不假设**：不假设不可信界面不会死循环、不会大内存分配、不会尝试读取文件/网络；也不假设同一 Engine 的模块说明符对任意模块天然保密（最终权限由宿主函数自身校验）。

### 主要威胁与缓解

| 威胁 | 缓解 |
| --- | --- |
| 死循环 / 重计算 | 单次执行/回调超时 + 中断；超时后实例进入 Error 态并显示错误卡片 |
| 内存炸弹 | 单实例 `MemoryLimit` + 事件循环 rebase；超限中断且 JS `try/catch` 无法吞掉 |
| 越权访问文件/网络/进程 | 沙箱默认无此类全局；仅通过宿主显式 `RegisterModule`/`RegisterService` 注入并校验 |
| 动态代码逃逸 | `DisableEval` 禁用 `eval`/`new Function`；`MaxDynamicSource` 限制动态源码长度 |
| 事件风暴 / 指令洪水 | 批次/队列/指令数上限；超出计数丢弃或进入错误策略 |
| 跨实例污染 | 每 Instance 独立 Runtime、Session、Handle 表与回调表；共享代码不可变 |
| 错误导致宿主崩溃 | reconciler/adapter 捕获 JS 异常与内部 panic（recover）；桥接函数不 panic |
| 不可信归档 | JS 执行前 Ed25519 校验、清单/资源哈希绑定、ZIP 结构与路径限制 |
| 图形资源滥用 | Canvas 命令/尺寸/路径/文本上限；ShaderBox 白名单预设/Uniforms；自定义 shader 需显式信任开关 |
| 编译期文件读取 | `compiler.TransformTSX` 不读取本地文件系统；`TransformFS` 只读取传入的 `fs.FS`；绝对路径与 `file:`/URL scheme 导入被拒绝 |

## 2. 默认沙箱与权限

### 2.1 默认没有的全局能力

- 不安装 moejs 的 `webapi` / `node` 包；JS 仅拥有 ECMAScript 标准库与宿主安装的全局。
- 默认**没有** `fetch`、文件系统、子进程、环境变量、网络 socket 等能力；不内置 Node.js 运行时，也不存在运行期 npm 依赖解析（`@mygo-tsx/core`、`mygoui-tsx` 等是虚拟模块 / tsconfig `paths` 说明符，不是 npm 包）。
- 运行时只向 JS 注入薄内置桥接模块 `__mygo_bridge`（经原生函数封装）与宿主显式注册的虚拟模块/服务。

### 2.2 宿主能力注入的隔离机制

- `RegisterModule` / `RegisterService` 的导出按 specifier 解析；运行时仅在入口模块静态 import 图**实际引用**该 specifier 时，为该 Session 安装按随机名称命名的全局能力对象，虚拟模块在顶层捕获并删除该全局后再导出受控函数。
- 未 import 的模块不会出现在 `globalThis` 上；bridge/宿主模块依赖先于用户入口执行。
- 模块 factory 每 Session 调用一次，绑定到该 Session 的清理栈；Reload/Close 时运行清理。

### 2.3 权限的最终边界

- **同一 Engine 的所有已注册 specifier 在链接期对模块可见**，因此不能把“模块未被 import”作为绝对隔离保证；宿主必须把权限校验放在 `HostFunc` / service 方法内部（例如基于 `HostSession.ID()`、调用参数白名单与宿主策略）。
- 不要把任意用户输入直接转发给敏感操作（如任意路径读取、命令执行、任意 URL 请求）；宿主在暴露能力前应做参数校验、范围限制与必要的认证/授权。
- 宿主函数的参数与返回值只允许 JSON 可兼容值；Go 对象、指针、函数、channel 不跨桥暴露（typed service 另行校验/序列化为 JSON 形状值）。

### 2.4 线程与重入安全

- 宿主函数运行在 Session 的 JS 事件循环 goroutine 上；涉及共享 Go 数据时需线程安全保护。
- 不要在 JS 回调中调用 `Instance.Close()` / `Instance.Reload()`；会返回结构化 `BridgeError` 或造成死锁风险。
- 不要在 UI 线程回调中同步阻塞等待 `Context.Post`；UI 更新应异步投递。
- 宿主函数若需触发 UI 变化，应通过 UI 调度器（例如自定义控件/流）异步回到 UI 线程。

## 3. 资源限制与容错

### 3.1 `EngineOptions` 资源控制

| 选项 | 默认 | 行为 |
| --- | --- | --- |
| `MaxMemoryBytes` | `32 MiB`（`0` 使用默认值；负值表示不限） | 映射到 moejs 单实例内存上限；超限触发不可被 JS catch 的 `MemoryLimitError`，实例进入 Error 态，建议丢弃旧 Runtime 重建 |
| `ExecTimeout` | `2s` | 限制单次同步任务/加载/回调执行时间；超时中断并进入 Error 态 |
| `DisableEval` | `false` | 映射 `DisableDynamicCode`，禁止 `eval`/`new Function` |
| `MaxDynamicSource` | `0`（遵循 moejs 默认上限；负值不限） | 限制动态代码源码长度 |
| `DevMode` | `false` | 开发期严格校验未知组件/属性/Token/动画/图形配置并返回含组件路径的 `RenderError`；生产按需关闭 |
| `TrustCustomShaders` | `false` | 仅在显式信任作者时允许 `ShaderBox` 自定义 Kage 源码 |

### 3.2 批次、事件与错误隔离

- 单次提交的指令数与队列长度有上限，防止事件风暴/指令洪水；越界记录结构化错误并在 DevMode 下进入错误态。
- JS 加载、事件回调、渲染与适配器异常被捕获并转为结构化错误；单个 Instance 出错不影响其他 Instance，宿主 Go 进程不 panic。
- 运行期错误在实例区域显示原生错误卡片（摘要、诊断上下文、重新加载按钮），错误卡片由 Go 侧构建，不依赖 JS 仍可工作。
- 结构化错误通过 `Instance.Err()` / `Instance.Diagnostics()` 暴露；`protocol.CodeOf(err)` 返回稳定错误码。
- 内存/超时导致的不确定状态建议通过 `Reload`/重建恢复，不假设错误后的旧 Runtime 仍完全可信。

### 3.3 Host 根数据与日志

- 默认不记录用户输入或界面状态到日志/磁盘；宿主自行记录错误时应避免输出敏感内容。
- 错误卡片中的 JS 栈经过截断；HMR DevMode 可使用 source map 将帧位置映射回 TSX 文件/行列（`RuntimeError.Location`/`MappedStack`），不展示源码全文；Release 模式不注册/不映射/不泄露源路径或 `sourcesContent`，HMR 产物内嵌的 map 仅由 DevMode 使用。发布产物使用默认 `build` 或 `build --release`（不包含 HMR bootstrap/source map，`--release` 另剥离 `__mygo_devtools_*` helper 导出）；`--hmr` 仅用于开发期且与 `--release` 互斥。

## 4. 编译期与导入限制（可选 `compiler/`）

- `compiler.TransformTSX` / `TransformTSXContext` / `LoadTSX` 在 Go 内存中用 esbuild 打包，**不读取本地文件系统**：
  - 相对路径、绝对路径、`file:`、`http:`、`https:`、`data:` 等导入被插件 `OnResolve` 明确拒绝为结构化 `*protocol.CompileError`；
  - 只接受内置虚拟的 `@mygo-tsx/core` / `@mygo-tsx/core/jsx-runtime`，以及留给运行时 Resolver 解析的裸说明符（如 `host:xxx`）；未注册的宿主说明符在 Load 链接期返回 `CompileError`；
  - 不泄漏本地文件内容到编译产物或错误信息。
- `compiler.TransformFS` / `quickstart.RunSource` 额外支持从调用方提供的 `fs.FS` 解析相对 import 与显式 `PackageSource`（例如工作区 `mygoui-tsx`），仍不访问宿主机任意路径；每个文件读取上限为 `MaxTransformSourceBytes = 2 MiB`，路径越界/绝对路径/scheme/不支持的扩展名返回结构化 `CompileError`。
- 源码大小上限 `MaxTransformSourceBytes = 2 MiB`；`TransformTSXContext` / `TransformFS` / `LoadTSX` 尊重 `ctx` 取消。
- 编译失败返回 `[]Diagnostic`（文件/行/列/文本）与 `*protocol.CompileError`，不修改 Engine 状态。
- Go CLI（`cmd/mygotsx`）构建期在开发机本地使用 esbuild Go API 解析相对源码文件是预期行为；运行时加载的是单文件产物，不需要本地源文件、Node 或 `node_modules`。

## 5. 图形与 Shader 信任边界

- **`Image`**：只接受 `data:` URL 或原始 SVG 标记，不读取本地文件路径；大图应由宿主解码/缩放后通过自定义控件提供。
- **`Svg`**：只解析标记字符串（`ui.ParseSVG`），不读取外部文件/网络。
- **`Canvas`**：命令在 UI 线程校验，有界限制：
  - 单节点最多 1024 条命令、嵌套 clip 最多 8 层、路径数据 ≤64 KiB、文本 ≤4 KiB；
  - 画布尺寸 1..2048、面积 ≤4M 像素；
  - 离屏 `ui.Canvas` 按节点缓存，命令/尺寸变化才重绘，卸载/Close 释放（`LiveCanvases` 可观测）；
  - 非法命令/超限在 DevMode 返回 `RenderError`，Release 尽量降级。
- **`ShaderBox`**：
  - 默认只允许白名单预设：`shimmer`、`wave`、`meshGradient`、`blur`；
  - 安全 Uniforms 白名单：`speed`、`amplitude`、`frequency`、`blur`、`colorA`、`colorB`、`colorC`、`tint`、`highlight`，并对数值范围/颜色格式校验；
  - Go 注入 `Time` 并请求帧率 ≤60fps，尊重 reduced-motion；`fps` 超过 60 被截断；
  - CPU/无头/非加速环境：`blur` 预设回退 `tint` 填充，`ShaderBox` 仅在小尺寸或 GPU 环境高效渲染；
  - **自定义 Kage 源码**（`shader` prop）仅当宿主设置 `EngineOptions.TrustCustomShaders = true` 时允许编译，且源码 ≤16 KiB；恶意/失控 shader 仍可能导致 GPU 负载过高或 TDR，应只对受信任作者开放。
- 不向 JS 暴露逐帧 `requestAnimationFrame`、`ui.OnFrame` 帧循环或 `DrawInstances` 通道；动画只声明意图由原生层插值。
- 渲染层限制属于运行时安全边界，不替代操作系统级进程/资源隔离；高安全场景应由宿主在独立进程/权限边界运行。

## 6. 签名归档（可选）

- **格式**：`.mygopkg` ZIP 包含 `manifest.json`（`formatVersion=1`、协议/引擎版本、`moduleId`/`name`/`version`、`entry="ui.js"`、模块与资源 SHA-256/大小）、`ui.js`、可选 `resources/...`、`signature.json`（`algorithm="ed25519"`、`keyId`、base64 公钥/签名）。
- **签名覆盖**：`ed25519.Sign(priv, "mygo-tsx-package-v1\n" || manifest.json 原始字节)`，清单绑定模块与所有资源哈希，篡改清单/产物/资源会破坏校验。
- **校验时机**：`ModuleSource.Archive` + `TrustedKeys` 在 `Engine.Load` / `Instance.Reload` 编译与执行 JS **之前**校验；`FromArchiveBytes` / `FromPackageFile` 立即校验；`Reload` 重新校验同一归档来源，篡改时保留旧 Session。
- **拒绝条件**：缺签名、未知/错误算法、公钥不在宿主传入的信任集合中、空公钥集合、签名无效、模块/资源哈希或大小不匹配、缺失/额外资源、非法路径（穿越/盘符/绝对路径）、目录/符号链接/重复 ZIP 项、超出解压大小/条目数/单文件上限、清单/模块元信息冲突或版本不兼容等；统一为 `*archive.Error`，`protocol.CodeOf(err) == "archive"`。
- **不包含**：私钥不入包（构建工具侧保存）、不内嵌信任库/CA/证书链/吊销列表；信任完全由宿主显式提供公钥集合决定。归档不提供依赖图/多入口解析，`resources/` 为只读资源文件而非可执行 JS。
- **CLI**：`mygopkg pack|verify|keygen`；`verify` 需显式 `--key` 公钥；私钥支持 PKCS#8/PKIX PEM 或 base64/hex 原始 Ed25519 密钥。

## 7. 已知安全边界与限制

- 沙箱是**同进程 JS 运行时隔离**（moejs 纯 Go 解释器），不是 OS 级安全边界；不可信插件与高敏感宿主数据同进程时，应由宿主限制暴露能力或在外部做进程隔离。
- 宿主模块/服务 specifier 在同一 Engine 链接期可见，最终权限必须由宿主函数/服务方法校验；不要依赖“未 import 即不可调用”。
- HMR source map 映射仅在 DevMode 启用，Release 丢弃 map 与映射结果；错误栈为截断摘要，错误卡片不展示完整源码；DevTools JSON 快照仅 DevMode 显式启用后可用，Release 不计数/不暴露；发布构建默认/`--release` 产物不含 HMR bootstrap/source maps（`--hmr --release` 被拒绝）。
- 自定义 `ShaderBox` 源码依赖 `TrustCustomShaders` 显式授权，且仍存在 GPU 负载/TDR风险；不提供 shader 静态验证器或沙箱。
- 归档仅验证宿主显式信任集与文件完整性，不提供信任库、密钥轮换/吊销或在线分发服务。
- 真实窗口/GPU/系统 IME 等平台相关安全行为尚未在 macOS/Linux 本地验证；涉及跨平台发布时需补充验证。
- 依赖锁定 MyGo `v1.0.0-beta.17` / moejs `v0.1.1`（仍为 beta/alpha）；升级需重新做契约与安全测试。
