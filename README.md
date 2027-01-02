<div align="center">
  <img src="docs/images/hero.png" alt="DSH 输入框左侧的上下文胶囊，显示当前窗口 12.7k" width="100%">
</div>

# dsh-context-control

**Context control for DeepSeek Harness.** 看清 token 花在哪，再决定这一轮发什么。

[![Release](https://img.shields.io/github/v/release/createjy/dsh-context-control?style=flat-square)](https://github.com/createjy/dsh-context-control/releases)
[![License](https://img.shields.io/github/license/createjy/dsh-context-control?style=flat-square)](LICENSE)

DSH 的上下文里，很多内容每一轮都会重发：系统提示、工具定义、技能与 MCP 说明、其他插件注入的上下文。会话越长，旧消息还会继续挤占窗口。这个插件把两部分拆开处理：

- **请求侧**：看清系统提示、运行时注入、工具定义各占多少，逐段开关、编辑或保留简介。
- **会话侧**：按会话懒加载技能 / MCP / 插件，必要时立即压缩或到阈值自动压缩。

它不改 DSH 的日志，也不改插件源码。所有开关和改写都只作用于“下一次请求的装配结果”，随时可以还原。

## 项目概览

| 维度 | 说明 |
| --- | --- |
| **面向谁** | 长期跑 DSH 会话、装了不少技能 / MCP / 插件的用户；需要按项目或会话控制上下文的团队；以及想看清 token 到底花在哪的插件作者。 |
| **解决什么** | 系统提示、工具 schema、技能与 MCP 说明每一轮都会重发，长会话的旧消息还会继续占窗口。只看总量很难定位，也缺少按会话开关的手段。 |
| **主要功能** | 看清请求侧与会话侧的 token 构成；逐段编辑系统提示和其他插件的运行时注入；按会话 / 项目 / 全局三档懒加载技能、MCP、插件；立即压缩或按阈值自动压缩；可选的 AI 精简建议。 |

## 为什么做这个

DSH 装上一堆插件、技能和 MCP 之后，很容易出现一种错觉：任务明明很简单，token 却像流水一样花掉。系统提示、工具定义、技能说明每一轮都会重发；真正用于任务的内容，可能只占很小一部分。

这个插件就是为这种情况做的。它让你看清发出去的 token 花在哪里，按会话决定装配哪些系统提示词、哪些技能和工具，把不必要的部分留在门外。目标不是一味压缩，而是让每一份 token 都花在需要的地方。

<div align="center">
  <img src="docs/images/token-breakdown.png" alt="一次真实请求的 token 构成：系统提示 45.2k，占 90%" width="100%">
  <sub>一次真实请求：系统提示约 45.2k，占 90%；用户消息约 9 token。问题往往不在模型，而在同一批内容每轮都在重发。截图来自插件 <a href="https://github.com/bowenliang123/dsh-context">dsh-context</a>。</sub>
</div>

<div align="center">
  <img src="docs/images/token-breakdown-tools.png" alt="另一个会话的 token 构成：工具定义 91.9k，占 91%，共 277 个工具" width="100%">
  <sub>另一个会话：工具定义约 91.9k，占 91%（277 个工具）；用户消息约 10 token。装的 MCP / 技能越多，工具 schema 越可能成为最大开销。截图来自插件 <a href="https://github.com/bowenliang123/dsh-context">dsh-context</a>。</sub>
</div>

## 入口

| 入口 | 回答的问题 | 能做什么 |
| --- | --- | --- |
| **左侧「上下文管控」配置台** | 整个请求由什么组成？ | 按系统提示 / 运行时注入 / 工具定义拆 token；逐段开关、编辑、还原；配置项目与全局规则。 |
| **输入框左侧的上下文胶囊** | 这条会话现在占多少？下一轮还会发什么？ | 看当前窗口、每次重发、下一轮预计；按会话切换技能 / MCP / 插件档位；开关提示段与工具；立即压缩或设置自动压缩。 |

### 左侧配置台：看全局，也改全局

![左侧配置台：三段构成比例尺、系统提示段与工具清单](docs/images/panel.png)

顶部一根三段比例尺（系统内容 / 运行时注入 / 工具定义），下面按「构成 / 项目 / 全局」组织：

- **构成**：当前项目实际会发出的全部内容，按来源和类型分组。
- **项目**：这个工作区的规则，可被子项目继承。
- **全局**：所有项目共享的默认值。

每一段、每个工具都有 token 估算和开关；系统提示段与运行时注入还带「编辑」入口。

### 会话胶囊：这一轮发什么

![会话胶囊概览：当前窗口、每次重发、下一轮预计](docs/images/overview.png)

胶囊与 DSH 的上下文统计同口径。点开后是三层数字：

- **当前窗口**：会话已经占用的真实值。
- **每次重发 ≈**：下一轮还会再发的系统提示与工具定义，已扣掉本会话隐藏项。
- **下一轮预计 ≈**：两者相加，只是粗估。

下面按「会话已累积 / 每次请求都会重发」列明细。勾选模块只影响「写入输入框」；真正的「立即压缩」由宿主选择安全区间，不需要勾选。

## 安装

从 GitHub 直装：

```sh
dsh plugin add github:createjy/dsh-context-control
```

或下载 [Release](https://github.com/createjy/dsh-context-control/releases/latest) 里的 tarball：

```sh
dsh plugin add ./dsh-context-control-0.6.15.tgz
```

需要 DSH `0.2.2-rc.1` 到 `0.2.2-rc.5`、`0.3.0-rc.2` / `0.3.0-rc.4` / `0.3.0-rc.5`、`0.4.0-alpha.1` / `0.4.0-alpha.2` / `0.4.0-alpha.3` / `0.4.0-rc.1` 与 `0.4.1-alpha.1` / `0.4.1-alpha.2`；插件在 `package.json` 里用 `engines.dsh` 声明兼容这三段区间（`>=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-rc.2 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`），`dsh.compatibility.dshReleases` 逐条登记。0.2.2 系列按既有 `tools.schemas()` / `context.toolSet` 契约运行（rc3 已实测）；0.3.0 / 0.4.0 / 0.4.1-alpha.1 / alpha.2 系列按包源码契约适配（`tools.getAll()` / `names()`、`context.toolStep.declarations`，`schemas()` / `view()` 已移除；0.4.1-alpha.1 / alpha.2 的 PTC 模式从 `tools:sdk` 段解析工具），0.2.2 路径保持兼容。

安装后重启 DSH，再刷新 Web GUI。左栏会出现「上下文管控」，输入框左侧会出现 `上下文 12.7k ▾` 这样的胶囊。

### GitHub Packages（npm）

同一份代码也会发布到 GitHub Packages，包名为 `@createjy/dsh-context-control`。GitHub Packages 的 npm registry 需要先认证（即使是公开包）：

```sh
npm login --scope=@createjy --auth-type=legacy --registry=https://npm.pkg.github.com
npm config set @createjy:registry https://npm.pkg.github.com
dsh plugin add @createjy/dsh-context-control
```

## 核心能力

### 1. 先看清：请求侧和会话侧分开算

DSH 的“上下文占用”其实由两部分组成，混在一起看很容易误判：

- **请求侧（每一轮都会重发）**：系统提示段、运行时注入、技能说明、工具定义。
- **会话侧（已经累积在窗口里）**：用户消息、助手消息、工具调用与工具结果。

插件把两部分分开列。请求侧按来源分组，每项带 `≈token`、预览和开关；会话侧直接读 DSH 的 `tokenMeter`，所以“会话已累积”的合计就是胶囊和 DSH 显示的当前窗口，不会互相打架。

![技能页：加载 / 简介 / 隐藏三档，以及全开、全关与筛选](docs/images/skills.png)

### 2. 逐段编辑系统提示词，以及其他插件的运行时注入

这是本插件和“只看统计”的工具最大的区别：**不只看，还能改这一轮发什么**。

在左侧配置台的「构成」里：

| 对象 | 能看到 | 能做什么 | 作用域 |
| --- | --- | --- | --- |
| **系统提示段**（sections） | 段名、来源、预览、≈token | 开关、编辑文本、还原 | 全局 / 项目 / 本会话 |
| **运行时注入**（contexts） | 注入名、来源、预览、≈token | 开关、编辑文本、还原 | 全局 / 项目 |
| **工具定义**（tools） | 工具名、所属能力、schema 体量 | 开关 | 全局 / 项目 / 本会话 |
| **技能 / MCP / 插件** | 条目、简介、所属段与工具 | 加载 / 简介 / 隐藏 | 全局 / 项目 / 本会话 |

具体来说：

- **系统提示段**来自 DSH 自身、技能、MCP 和其他插件。像 `harness:identity`、`tool:bash`、`agent-teams:usage`、`mcp:github` 这类段都会单独列出；点「编辑」会打开一个带实时字符数 / token 估算的编辑器。
- **运行时注入**是宿主或其他插件在请求前塞进上下文的内容。它们和系统提示段分开列，可以单独关掉，也可以改写后再发。
- **编辑不是改源码**。保存后只写一条本地规则；下一次装配时用你的文本替换这一段。原段落仍然由宿主 / 插件生成，点「还原」即可回到原样。
- **隐藏一个能力会连带裁剪**。把某个技能 / MCP / 插件设为「隐藏」后，它附带的工具定义和提示段会一起从装配结果里摘掉，而不是只藏一个名字。
- **工具定义只能开关，不能改文本**。工具 schema 是结构化协议，改文本会破坏调用；需要减少工具就关掉整个能力，或按工具逐个 deny。

编辑器和规则都只影响当前作用域。改完从下一次请求开始生效；关闭面板不会自动回滚。

### 3. 技能 / MCP / 插件：三档懒加载

| 档位 | 这一轮发什么 | 模型调用时 |
| --- | --- | --- |
| **加载** | 正文、工具定义都在 | 正常调用 |
| **简介** | 只留一行说明，正文与工具不发 | 自动恢复完整内容，不用确认 |
| **隐藏** | 连简介也不发（默认不加载，不是禁用） | 自动恢复完整内容，不用确认 |

三档作用于**本会话**：只影响当前这条会话，不改项目配置。行内标「本会话」，要回退直接重新点三档。切换项目或改开关后，旧的实测快照会立即失效，避免拿上一轮数字冒充这一轮。

同一个能力出现在多个页面时（例如技能、MCP、插件、提示段、工具），在任一页全开或关闭，关联的说明段与工具会同步；会话、项目、全局分别写各自的作用域。手动改过关联规则后，联动不会再覆盖你的文本。

系统提示段与系统工具没有「简介」档，只有加载 / 不加载；它们同样可以按项目、全局或本会话覆盖。

所有筛选框都带「全部状态 / 已开启 / 已关闭」下拉，可和文本搜索叠加；列表很长时先筛状态、再按名字找更快。

没有安装或启用懒工具箱时，技能页会扫描当前工作区与用户目录下的技能文件，仍然显示「加载 / 简介 / 隐藏」三档；token 按目录行估算，档位会保存，安装或启用工具箱后生效。

### 4. 会话内压缩：立即压，或到阈值自动压

![概览底部：自动压缩阈值与手动压缩按钮](docs/images/auto-compact.png)

- **立即压缩**：宿主暴露压缩服务时，由 DSH 选择可压缩区间并真正折叠历史；本轮还在跑时会排队，结束后执行。
- **自动压缩**：窗口占用达到设定比例（5%–95%）后，在空闲时执行；忙碌时排队，不会打断当前轮。
- **没有压缩服务时**：按钮变成「发送压缩指令」，把勾选模块与额外要求作为一条 steer 指令发给模型，让模型就地折叠。这条路径不硬改会话日志，可回滚。
- **压缩工具自恢复**：如果 `compress`/`decompress` 所属的插件（如 billion-context）被「默认不加载」隐藏，点压缩前插件会自动把它唤醒，并在指令里注明「compress 已恢复，请用工具折叠」，避免模型收到指令却没有压缩工具可用（只能手写摘要、上下文不变）。
- **宿主作用域如实报告**：如果 compress 被宿主 agent 预设 / 工具网关排除（全局注册了、agent 可见表里没有），插件会明确提示这是宿主侧问题（非本插件档位），并标注「宿主作用域未放行」。
- **磁盘技能进入模型视野**：`~/.dsh/lazy-toolbox/skills` 等磁盘技能通过本插件注册的 skill provider 进入宿主的 available_skills，模型可见且可按名加载（不再按档位过滤：隐藏档只是不在简介段发正文，技能名仍留在候选表里，模型随时能调用）。

### 每次重发的真实构成

胶囊里的「每次重发」不只是系统提示与工具定义，还包括宿主每轮追加的用户消息：运行时快照、技能目录、插件召回、时间/时区。这些内容每轮都会重新发送并继续留在历史里，所以插件把它们单独归到「每轮注入」一并计数。悬停数字可以看到这四项各占多少。

### 常驻要求

胶囊概览底部的「常驻要求（可选）」可以一键变成每次请求都带的指令：

- 勾选「每次发送都注入」后，这段文字会作为 `context-control:note` 段接在系统提示末尾，**每次请求都重发**；
- 作用域按「会话 > 项目 > 全局」就近生效，关掉只是不注入、文本仍保留；
- 计入 token 统计：界面直接显示「已随每次请求发送 ≈N token」，也能在「构成 → 系统提示」里单独关掉这一段；
- token 估算与宿主 `@deepseek-ai/dsh-token-meter` 同形（4 字符/token），面板数字和「上下文浏览器」对得上。

### 5. 项目继承 + 全局默认

项目按会话 `cwd` 前缀最长匹配，子项目可以继承父项目；项目层之上还有全局层。优先级从低到高：

```
全局 → 项目继承链 → 项目自己的覆盖 → 本会话覆盖
```

批量「全开 / 全关」写的是显式值。会话层不会改写项目配置，下一次新会话仍按项目/全局规则走。

### 6. 只改「发不发」，不硬改日志

请求侧裁剪挂在 `system-prompt/assemble` 上：先让 DSH 完成装配，再按规则删段、换段。工具开关走 `agent.ctx.tools.restrict({ deny })`，按 agent 分别限制。会话压缩走宿主压缩服务；没有服务时才退回提示词路径。

## AI 建议（0.6.0 起，默认关闭）

在配置台或胶囊里点一次，才把**当前作用域**的条目元数据交给当前会话的模型：

- 全局页只写全局层，项目页只写当前项目，构成页写当前模式，胶囊只写本会话。
- 每条建议带 `reason / confidence / risk / 预计少发`；低置信度不会写成确定结论。
- AI 入口只有 4 个：上下文管控的「构成 / 项目 / 全局」各一个，胶囊弹窗刷新旁一个；MCP、插件、提示段、工具等明细行不再单独放 AI 按钮。
- 先预览、勾选，再「应用选中」；应用后可「撤销」。不会自动改配置，也不改源码。
- 文件读写、shell、压缩、上下文管控自身等基础能力受保护，只允许保留或简介。
- 首次启用会提示隐私范围：发送的是条目名称、类型、token 数，不发送会话正文。

完整契约见 [AI建议-架构方案.md](./docs/AI建议-架构方案.md)，界面见 [AI建议-UI设计.md](./docs/AI建议-UI设计.md)。

## 更新记录

### 0.6.12

> 仓库已迁移到 `createjy/dsh-context-control`（GitHub 账号 `creatjy` → `createjy`），旧地址会自动跳到新地址。安装命令、GitHub Packages 包名（`@createjy/dsh-context-control`）与各处以新 owner 为准。

- **适配 DSH 0.3.0 与 0.4.0-alpha.1**：新增 `lib/tools-compat.js` 工具注册表兼容层——0.3.0 起改用 `tools.getAll()` / `names()` 与 `context.toolStep.declarations`，0.2.2 继续走 `schemas()` / `view()` / `context.toolSet`；`engines.dsh` 扩到 `>=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-rc.2 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0`，`dsh.compatibility.dshReleases` 逐版登记（0.2.2-rc.4/rc.5、0.3.0-rc.2/rc.4/rc.5、0.4.0-alpha.1）。
- **修 `session event "system/message" carries non-JSON-serializable data`**：追加的 `context-control:brief` / `context-control:note` 两段补 `order: 100000`（`APPEND_SECTION_ORDER`）；DSH 0.3.0 起该字段参与 JSON 快照与段排序，缺了就会被判非 JSON。
- **隐藏档「默认不加载」**：模型调用被隐藏的技能 / 工具时自动恢复、不再走审批；`context_control_open` 支持 `?` 列清单和口语名匹配；唤醒后立刻按新状态重挂限制。
- **统计口径三处修正**：
  - 「每次重发」计入宿主每轮追加的运行时快照、技能目录、插件召回与时间/时区，新增「每轮注入」分组；实测同一会话 13.2k → 16.2k，与首轮真实请求 16.1k 对齐；
  - 工具统计改用本会话这一步真实的工具表（`tools.schemas(agent, toolSet)` / 0.3.0 的 `toolStep.declarations`），预设收窄掉的工具不再被算成「少发」（同一会话 174 → 46）；能力条目新增 `liveTokens` / `liveToolCount`；
  - token 估算统一为宿主 `@deepseek-ai/dsh-token-meter` 的 4 字符/token 公式，修正原先工具偏高 11.7%、段落偏高 23.3%、中文短句偏高的问题。
- **常驻要求（每次发送都注入）**：胶囊底部的「常驻要求」开启后以 `context-control:note` 段接在系统提示末尾，按 会话 > 项目 > 全局 就近生效；文本与开关持久化，关闭面板再打开不丢（写操作走 POST、关闭时立即冲刷、输入 500ms 防抖、编辑期间不被轮询覆盖）。
- **压缩**：勾选的压缩模块写入 `modes.json` 的 `ui.compressPicks`，下次打开自动恢复；`compress` / `decompress` 被档位隐藏时，压缩入口自动唤醒所属能力（如 billion-context）并重挂工具限制；被宿主 preset / 工具网关排除时如实提示「宿主作用域未放行」（`scopeBlocked`）。
- **磁盘技能**：注册磁盘技能 provider，并等 `skills` 服务就绪后再注册；provider.get 按候选对象取 path，list 不按档位过滤隐藏技能，模型调用 `skill` 前按 `skill:<name>` 自动唤醒——修「技能明明在目录里却报 unknown」。
- **界面**：胶囊各页页头与面板「项目 / 全局」能力组组头统一显示「合计发送」与「少发」，去掉「本会话 · 继承项目 X」前缀；暗色主题主按钮改用 `--cc-on`。
- **稳定性**：`ctx.inject(["agents"])` 补 `else` 回退，旧宿主缺 `ctx.inject` 时首轮工具限制不再静默失效。

### 0.6.15

- **适配 DSH 0.4.1-alpha.2**：0.4.1-alpha.2 升级指南只有一条 Cordis 变更（`fiber.inject` 只读，改 `fiber.setInject()`），本插件不读 `fiber.inject`，无影响。包源码对比确认 `tools:sdk` 的 PTC 声明格式仍是 `Available \`run_code\` tool \`name\`:` 块，只是 preamble 新增了只对 `run_code` 可见的 SDK 类型别名（`type Sdk*`、`ToolCallError`、`Image` 等）——`parsePtcToolDeclarations()` 原样保留 preamble、照旧切块，无需改解析逻辑。
- 隔离 web profile（端口 18841）实测：无规则 35 个工具（34 PTC 工具 + `run_code`）、`tools:sdk` 738 token；关掉 `read` 后新会话 34 个工具、33 个 SDK 块、`tool:read` 0 token，`projected.total === prompt.total`。
- `dsh.compatibility.dshReleases` 登记 `0.4.1-alpha.2` compatible；`test/ptc-sdk.test.mjs` 新增「alpha.2 的 SDK 类型别名 preamble 保留且不影响工具切块」1 项，`npm test` 71 项全过。

### 0.6.14

- **适配 DSH 0.4.1-alpha.1（默认 Agent Mode / PTC）**：普通工具不再是 `assembled.tools` 里逐条 schema，而是写进系统提示的 `tools:sdk` 段（`Available \`run_code\` tool \`name\`:` 块），`assembled.tools` 只有 `run_code`。`lib/prompt.js` 新增 `parsePtcToolDeclarations()`，`describeAssembly()` 把 SDK 块解析成工具条目（`ptcTools` 计数），`applyRules()` 按工具规则从 `tools:sdk` 文本里摘块；`lib/index.js` 把它并回能力目录 / live 工具表，`run_code` 与解析出的工具去重合并。
- 实测（隔离 web profile，端口 18831）：无规则时 35 个工具（34 个 PTC 工具 + `run_code`）、`tools:sdk` 491 token；关掉 `read` 后工具数变 34、SDK 33 条，`projected.removed.tools = ["read"]`、`removedTokens` 按块计。
- `dsh.compatibility.dshReleases` 登记 `0.4.1-alpha.1` compatible；新增 `test/ptc-sdk.test.mjs` 6 项，`npm test` 70 项全过。

### 0.6.13

- **适配 DSH 0.4.0-rc.1**：0.4.0-alpha.2 / alpha.3 / rc.1 的升级指南逐条核对，无新增耦合点；包源码对比确认 `tools.getAll()/names()/restrict()`、`ToolStep.capture`、`system-prompt/assemble` 的 `toolStep` 契约与 0.3.0 一致。`dsh.compatibility.dshReleases` 登记 0.4.0-alpha.2 / alpha.3 / rc.1 compatible，`engines.dsh` 不变仍覆盖整段 0.4.0。
- **修「改规则后下一步仍发已关闭工具」**：0.4.0 起宿主在 `preStep` 先 `ToolStep.capture(tools.getAll(agent))` 再发 `system-prompt/assemble`，装配时才重挂限制已经晚了一步；而活着的 agent 不会重新发 `agent/created`。现在 `invalidateRuntime` 与 `setRule` 改规则后会通过 `agents.list()` 给所有活着的 agent 当场重挂限制，`turn/start` 也按最新规则再 bind 一次。
- **修「同一 id 的新 agent 实例不重挂限制」**：`clear` / `compaction` / `resume` 会用同一个 id 重新 announce 新实例，旧实例上的 `restrict` 不会跟过去；限制缓存的 key 现在同时比较 agent 实例。
- 测试：新增 `test/restriction-rebind.test.mjs` 4 项；`npm test` 64 项全过。

### 开发版本记录（0.6.11-dev.N）

`0.6.11-dev.1` 到 `0.6.11-dev.14` 是 0.6.12 发版前的本地开发号（N 单调递增），发版时统一改为 `0.6.12` 并打 `v0.6.12` 标签。下表按 git 提交记录逐项列出这一阶段的变化。

| 版本 | 这一版改了什么 | 用户能看到的效果 |
| --- | --- | --- |
| **0.6.11-dev.1** | 「隐藏」档改为「默认不加载」：模型调用时直接恢复、不再走审批；`context_control_open` 支持 `?` 列清单和口语名匹配；唤醒后立刻按新状态重挂工具限制 | 被隐藏的技能 / 工具随时能调，不用先点同意；隐藏后下一步也不会短暂漏出其它隐藏工具 |
| **0.6.11-dev.2** | 工具统计改用本会话这一步真实的工具表；token 估算统一为 4 字符/token；四处统计条补「合计发送」；新增「常驻要求（每次发送都注入）」与上次选中项目记忆 | 预设收窄掉的工具不再算成「少发」（同一会话 174 → 46）；面板数字和上下文浏览器对得上；一句要求可以每轮都带上 |
| **0.6.11-dev.3** | 「每次重发」补算宿主每轮追加的四类用户消息，新增「每轮注入」分组；压缩勾选项写进 `ui.compressPicks` | 概览从 13.2k 修正到 16.2k，与首轮真实请求 16.1k 对齐；压缩勾选下次打开还在 |
| **0.6.11-dev.4** | 修「勾了常驻却没生效」：写操作改走 POST、GET 带 action 直接报错；重开面板回填最近一层写过的文本 | 常驻要求填了就真发得出去；重新打开能看到上次填的内容，开关状态取实际生效值 |
| **0.6.11-dev.5** | 修「点空白关掉再打开就空了」：关闭时立即冲刷草稿、输入 500ms 防抖、编辑期间不被轮询覆盖 | 输入 → 点空白 → 重开，文本与「每次发送都注入」勾选都保留 |
| **0.6.11-dev.6** | 压缩入口自检：`compress` / `decompress` 被档位隐藏时自动唤醒所属能力（如 billion-context），并在指令末尾注明「已自动恢复压缩工具：…请用工具折叠而不是手写摘要」 | 点「立即压缩 / 发送压缩指令」不再落空成手写摘要、上下文不变 |
| **0.6.11-dev.7** | 区分「本插件档位」与「宿主作用域排除」，能力行标「宿主作用域未放行」；注册磁盘技能 provider；接口状态补残留限制诊断 | 磁盘技能（lazy-toolbox 等）进入模型可用技能表；compress 明明没关却调不到时，能看清是被 preset / 工具网关排除，而不是本插件藏起来了 |
| **0.6.11-dev.8** | 胶囊浮层页头去掉「本会话 · 继承项目 X」前缀；能力页与提示段 / 工具页页头补「合计发送」 | 页头更短，一眼读到「n/N 已加载 · 合计发送 ≈X · 少发 ≈Y」，作用域靠行内标签区分 |
| **0.6.11-dev.9** | 面板「项目 / 全局」能力组组头与浮层页头同口径（不再单列全量 token，改为 `n/N 已加载 · 合计发送 ≈X · 少发 ≈Y`）；主按钮与选中态背景改用 `--cc-on` | 组头与浮层统计一致；暗色主题下「立即压缩 / 发送压缩指令」按钮不再浅底白字看不见 |
| **0.6.11-dev.10** | 修磁盘技能 provider 契约：`get()` 收到的是候选对象、`list` 不再按档位过滤，`skill` 调用前按 `skill:<name>` 档位自动唤醒 | 「技能明明在目录里却报 `unknown or no longer available`」消失；隐藏档技能也留在宿主候选表里，模型随时能按名调用 |
| **0.6.11-dev.11** | 技能 provider 注册改为等 `skills` 服务就绪后再注册（原先同步判断在服务晚到时静默跳过） | 启动顺序变化时磁盘技能不再从可用技能表消失；DSH 0.2.2-rc.3 干净容器冷启动实测通过（写入合成技能后 skills 由 0 → 1；该验证包的标签是 dev.10，但已包含本次 dev.11 的时序修复，二者源码一致） |
| **0.6.11-dev.12** | 文档按 git 实测校正（旧号映射、指令文案、措辞与实际代码对齐）；`agents` 动态注入补 `else` 回退 | 开发版本记录与提交历史一致；旧宿主缺少 `ctx.inject` 时首轮工具限制不再静默失效 |
| **0.6.11-dev.13** | 适配 DSH 0.3.0 工具注册表契约：`tools.schemas()` / `view()` 等已移除，新增 `lib/tools-compat.js` 兼容层，0.3.0 走 `getAll()` / `names()` / `context.toolStep.declarations`，0.2.2 仍走 `schemas()` / `view()` / `context.toolSet`；`engines.dsh` 扩到 `>=0.3.0-rc.2 <0.4.0-0`，`dshReleases` 登记 0.2.2-rc.4/5 与 0.3.0-rc.2/4/5 | 0.3.0 上工具目录/实时工具表/压缩可见性/自检不再因 `schemas()` 缺失而失效；0.3.0 的合法 deny 不会被 root-only 的 `getAll()` 误过滤，且限制永不点名 `run_code`；0.2.2 行为不变 |
| **0.6.11-dev.14** | 适配 DSH 0.4.0-alpha.1（升级指南逐项核对 + 包源码对比，无破坏性变更；`engines.dsh` 增加 `>=0.4.0-alpha.1 <0.5.0-0`，`dshReleases` 登记 compatible）；修「启用后本轮运行失败 `session event "system/message" carries non-JSON-serializable data`」：追加的 `context-control:brief` / `context-control:note` 两段补 `order`（`APPEND_SECTION_ORDER = 1e5`），0.3.0 起该字段参与 host 的 JSON 快照与段排序，缺了即被判非 JSON | 0.3.0-rc.5 / 0.4.0-alpha.1 上启用插件后，首轮带简介或常驻要求不再报非 JSON 序列化错误；新增 `test/sections-json.test.mjs` 3 项 |
> 注：dev.10 与 dev.11 是同一处 provider 契约的两次连续修正（一次修对象入参、一次修服务就绪时序）。`docs/需求与技术方案.md` 的 FR-34 正文只登记了前半段（对象入参 / list 不过滤 / `skill:<name>` 唤醒），时序修复记录在同文件的 `0.6.11-dev.11` 版本行里。

## 典型用法

- **长会话越跑越慢**：打开胶囊，把当前用不到的 MCP / 插件设为「简介」或「隐藏」，再点「立即压缩」。
- **某个插件注入太吵**：左侧配置台 →「构成」→「运行时注入」，找到对应来源，先关掉；需要保留结构就点「编辑」压成一句话。
- **系统提示太长**：在「系统提示」里按段看 `≈token`，把大段说明改写成本项目真正需要的规则，或直接关掉不用的工具说明。
- **不想每次手动调**：给项目设一套默认规则，再在会话里只覆盖当前需要的几项。

## 数字怎么读

| 数字 | 来源 | 用在哪 |
| --- | --- | --- |
| 当前窗口 | `contextPressure().pressureTokens` | 胶囊、会话卡片 |
| 每次重发 ≈ | 系统提示 + 工具定义 + 每轮注入，按字符估算 | 概览第二数 |
| 下一轮预计 ≈ | 当前窗口 + 每次重发 | 概览第三数 |
| 日志累计 | `measure().totalTokens` | 会话卡片副标题 |

「当前窗口」是日志尾部：从最新一条往前累到窗口占用为止；所以会话侧分模块相加正好等于窗口占用，不会和标题打架。

## 数据与隐私

- 规则只写本地 `<DSH_PROFILE_DIR>/dsh-context-control/modes.json`，纯 JSON，可手改。
- 插件不额外上传会话内容；token 统计在本地完成。
- 删掉 `modes.json` 等于恢复默认：全部加载、无项目覆盖。
- 「隐藏」= 默认不加载，不是禁用：模型调用时自动恢复，不需要审批。模型也可以调用 `context_control_open`，target 写 `?` 列出全部未加载项、写名字（如 `agent-teams`）自动匹配。

## 边界

- 带 `≈` 的是估算值，不是账单；真实会话侧数字以计量器为准。
- 把工具全关掉，模型确实没有工具可用；界面会提示，但不会替你拦。
- 「简介」自动恢复只作用于当前会话；新会话仍按项目/全局规则。
- 压缩是否可用取决于当前 DSH profile 是否暴露压缩服务；没有时只能走 steer 指令。
- 本项目在 DSH（DeepSeek Harness）上开发，验证环境为 macOS；其他操作系统或运行环境可能存在差异，欢迎反馈。

## 文档

- [需求与技术方案](docs/需求与技术方案.md)：规则模型、装配裁剪、压缩流水线、API 与实测数据。
- [UI 设计](docs/UI设计.md)：布局、tokens、组件规格、六个页面与交互。
- [能力精简与冲突分析](docs/能力精简与冲突分析-需求与规划.md)：能力目录、冲突与迭代规划。

## 相关项目与致谢

- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)：本项目的宿主与开发环境。感谢其插件机制、API 与文档支持。
- [dsh-context](https://github.com/bowenliang123/dsh-context)：DSH 的上下文仪表盘与浏览器，支持跨会话查看上下文构成、演变和 `/context` 命令。推荐给需要更深入分析上下文构成的用户；本项目在「先看清、再裁剪」的产品方向上也受益于它的探索。感谢作者 bowenliang123 与所有贡献者。

## 开发

无构建步骤，改完 `lib/` 或 `client.js` 后重启 DSH、刷新 Web GUI 即可。发布前可以跑：

```sh
node --check lib/index.js
node --check client.js
npm pack --dry-run
```

## License

MIT © createjy
