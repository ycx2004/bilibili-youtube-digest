# YouTube Digest

[English](README.md) | [简体中文](README.zh-CN.md)

把每个 YouTube 视频变成一份可以深入学习的资料。YouTube Digest 把字幕、双语翻译、AI 概览、内容讲解和时间戳笔记放进同一个 Chrome 侧边栏，让你可以持续学习视频中的知识和语言，同时不丢失原视频上下文。

这个本地改造版还支持标准的 Bilibili `BV` 视频页面，包括多分 P 视频。Bilibili 字幕会通过你在浏览器中的登录状态直接从 Bilibili 获取，不消耗 Supadata credits。

- 把零碎字幕变成清晰、可搜索的学习资料。
- 查看原文、简体中文翻译，或中英双语对照字幕来学习语言。
- 通过 AI 概览、章节、重点引用和选中文本讲解建立系统理解。
- 点击字幕、概览或笔记中的时间戳，快速跳转到对应位置。
- 保存自动润色的时间戳笔记，方便之后复习。
- 使用自己的 API Key，数据保存在本地 Chrome 中，不包含分析统计或行为追踪。
- 在支持的 Bilibili 视频上使用同一套字幕、翻译、概览、讲解、导出和时间跳转流程。
- 从 Bilibili 页面中的 **Digest** 按钮打开侧边栏，并用播放器中的 **Note** 按钮记录当前时刻。

YouTube Digest 是一个需要自行提供 API Key 的开源项目，通过 GitHub 安装。目前没有上架 Chrome 应用商店，不赠送 API 额度，也没有开发者运营的服务器。

## v1.3.4 Bilibili 字幕可靠性

Bilibili 在视频或多分 P 页面加载过程中，偶尔会返回过期或错配的播放器信息。v1.3.4 增加了以下保护，避免显示其他视频或分 P 的字幕：

- 每次字幕请求都会绑定当前 `BV` 号、`?p=` 分 P 和 CID。
- 播放器信息不稳定时最多重试 10 次，并在需要时检查其他字幕轨。
- AI 字幕地址必须与当前 CID 匹配，同时会拒绝时长异常偏短或超过视频长度的字幕。
- 自动清除旧提取策略生成的 Bilibili 缓存。

执行这些校验时，字幕提取可能需要等待数秒。如果没有任何字幕轨可以通过验证，扩展会提示字幕错配或找不到字幕，而不会显示可能属于其他视频的内容。

## 让你的编程 Agent 帮你安装

你不需要看懂代码，也不需要会使用命令行。把下面这段话发送给你的编程 Agent：

> 请把这个项目下载或克隆到我选择的长期保留文件夹，告诉我准确的完整路径，并让 Chrome“加载已解压的扩展程序”使用同一个文件夹。如果我在第一次安装时需要位置建议，可以推荐 macOS 或 Linux 上的 `~/Documents/youtube-digest`，或 Windows 上的 `%USERPROFILE%\Documents\youtube-digest`，但不要假设我一定使用这些路径。请用简单易懂的语言一步一步指导我完成安装和配置。https://github.com/ycx2004/bilibili-youtube-digest

你的 Agent 应该帮你：

1. 先询问你想把项目长期保存在哪里，再下载或克隆到那里，并告诉你准确的完整路径。如果你需要建议，可以推荐 macOS 或 Linux 上的 `~/Documents/youtube-digest`，或 Windows 上的 `%USERPROFILE%\Documents\youtube-digest`。
2. 在你需要 YouTube 字幕或 AI 功能时，打开下方 Supadata 或 AI 服务商页面，指导你创建账号。
3. 指导你在 Chrome 中通过“加载已解压的扩展程序”选择你刚才确定的那个准确项目文件夹。
4. 告诉你应该在扩展的“设置”页面哪个位置填写 API Key。
5. 打开一个带字幕的 YouTube 视频，再打开一个已登录且有字幕轨的 Bilibili `BV` 视频，确认两种流程都能使用。

安装后请让这个文件夹留在原位。如果移动或删除它，Chrome 中加载的本地扩展会失效，需要从新的长期存放位置重新加载。

不要把 API Key 发送到 AI 对话、源代码、截图或公开消息中。请你自己在 YouTube Digest 的设置页面直接填写。编程 Agent 可以告诉你填写位置，但不需要看到 Key。

## 手动安装

如果你想自己操作：

1. 打开 [github.com/ycx2004/bilibili-youtube-digest](https://github.com/ycx2004/bilibili-youtube-digest)。
2. 点击 **Code**，再选择 **Download ZIP**。
3. 选择一个长期保留的文件夹，并把项目解压到这里。可选建议是 macOS 或 Linux 上的 `~/Documents/youtube-digest`，或 Windows 上的 `%USERPROFILE%\Documents\youtube-digest`。你也可以使用其他文件夹。
4. 在 Chrome 地址栏打开 `chrome://extensions`。
5. 打开右上角的“开发者模式”。
6. 点击“加载已解压的扩展程序”。
7. 选择你刚才确定的那个准确项目文件夹，其中必须包含 `manifest.json`。
8. 如果需要，可以在 Chrome 扩展菜单中固定 YouTube Digest。

这是一个本地加载的扩展，不会自动更新。下载新版或让 Agent 修改代码后，请在 `chrome://extensions` 中找到 YouTube Digest 并点击“重新加载”，然后刷新已经打开的 YouTube 和 Bilibili 页面。如果移动或删除源代码文件夹，Chrome 中加载的扩展会失效，需要从新的位置重新加载。

## 设置 API Key

YouTube Digest 可以使用你自己服务账号中的两个 Key：

1. **Supadata API Key**，用于获取 YouTube 字幕，Bilibili 不使用这个 Key。
2. **AI 服务商 API Key**，用于在两个平台上生成概览、讲解内容、翻译和自动润色笔记。

在使用对应功能之前，这两个输入框都可以留空。阅读 Bilibili 原字幕不需要任何 API Key，但 Bilibili 可能要求你先在网站中登录，才会返回可用字幕轨列表。

### 获取 Supadata API Key

1. 打开 Supadata 官方[注册页面](https://dash.supadata.ai/auth/sign-up)。
2. 创建账号并完成简短的新手引导。
3. Supadata 会在新手引导过程中自动生成 API Key。
4. 之后可以随时打开 [Supadata 控制台](https://dash.supadata.ai/)查找或管理 Key。
5. 复制 Key，并粘贴到 YouTube Digest 设置中的 **Supadata API key**。

如果页面流程发生变化，请查看 [Supadata 官方文档](https://docs.supadata.ai/)。

### 配置 AI 服务商

1. 打开 **Settings**，选择服务商预设：默认 GPT-5.6 SOL 网关、OpenAI、DeepSeek 或 OpenRouter。
2. 对于其他 OpenAI 兼容服务，请选择“自定义 OpenAI 兼容服务商”，填写 HTTPS API 基础地址和模型名称。
3. 在服务商控制台创建或轮换 API Key。如果某个 Key 曾经出现在 AI 对话、截图、日志或源代码中，请立即撤销并创建新 Key。
4. 把 Key 粘贴到 **AI 服务商 API 密钥** 并保存。Chrome 会请求访问当前服务商域名，允许后才能发送请求。
5. 使用 AI 功能前，请查看服务商的额度、限速、条款、数据保留政策和价格。

在侧边栏中打开 **Settings**。你也可以在 `chrome://extensions` 的 YouTube Digest 卡片中打开扩展选项。Key 只能粘贴到这些设置输入框中。不要把 Key 发送到 AI 对话、项目文件、截图或公开消息中。

默认预设使用这个 OpenAI 兼容网关和模型：

```text
Endpoint: https://aws2.vling.org/v1/chat/completions
Model: gpt-5.6-sol
```

服务商、基础地址、模型和 API Key 都可以在设置中修改。请求使用 OpenAI 兼容的 Chat Completions 格式。扩展只会通过 Chrome 的可选主机权限请求当前服务商域名。不要把任何 API Key 放进自定义 prompt 或对话。

API Key 和设置保存在你设备上的 Chrome 扩展本地存储中。发布包不会包含或使用 `config.js`。

## 使用 YouTube Digest

### YouTube

1. 打开一个有字幕的普通 YouTube 视频页面。
2. 点击 YouTube Digest 扩展图标，打开侧边栏。
3. 阅读带时间戳的字幕，或选择 **Original**、**中文**、**双语**。
4. 打开 **Overview**，查看 AI 生成的章节和重点引用。
5. 选中字幕，获取 AI 内容讲解。
6. 从播放器或重点引用中保存笔记，之后可以在 **Notes** 中查看。

### Bilibili

1. 先在 Chrome 中登录 Bilibili，再打开带原生字幕或 AI 字幕轨的标准 `https://www.bilibili.com/video/BV...` 页面。
2. 如果视频有多个分 P，请先切换到想学习的分 P。每个 `?p=` 都有独立的字幕、缓存、翻译和笔记。
3. 点击 Bilibili 视频操作栏中的 **Digest**，或点击 Chrome 工具栏中的 YouTube Digest 扩展图标，打开侧边栏。
4. 像使用 YouTube 一样阅读、翻译、搜索、导出或分析字幕。点击时间戳会跳转 Bilibili 播放器。
5. 把鼠标移入播放器后点击 **Note**，或者在没有输入文字时按 `n`，即可记录当前时刻。笔记会绑定到准确的 `BV` 视频和 `?p=` 分 P。

## 当前支持范围

- Chrome 116 或更高版本。
- 标准的 `youtube.com/watch` 视频页面。
- 标准桌面版 `www.bilibili.com/video/BV...` 页面，包括 `?p=` 多分 P 视频。
- Supadata 能够返回的原生字幕。YouTube Digest 会优先请求英文字幕，也可能显示其他可用的原生语言。
- Bilibili 返回的原生或 AI 字幕轨。扩展优先选择当前字幕语言；没有当前轨道时会先避开翻译轨，再依次选择中文、英文和其他可用语言。v1.3.4 会在接受字幕轨之前校验当前 `BV` 号、`?p=` 分 P、CID、字幕地址和时长，并自动清除旧版 Bilibili 摘要缓存。
- 原文、简体中文和双语对照字幕。
- AI 概览、选中文本讲解、翻译和自动润色笔记。
- 本地笔记，以及最近字幕、概览和翻译的本地缓存。
- 默认通过 `aws2.vling.org` 使用 GPT-5.6 SOL，也支持在设置中配置 OpenAI、DeepSeek、OpenRouter 和其他 OpenAI 兼容服务商。

YouTube Shorts、直播、私密视频、受访问限制的视频，以及没有原生字幕的视频可能无法使用。Bilibili 番剧页面、付费课程、直播、移动版页面，以及只有画面内烧录字幕的视频不受支持。目前没有测试 Firefox、Safari、移动浏览器或其他 Chromium 浏览器。

Bilibili 可能在未登录时隐藏字幕列表。画面中能看到字幕，不代表它一定是可以提取的字幕轨。如果扩展提示需要登录，请先登录 Bilibili，刷新视频页面后重试。

YouTube Digest 强制使用 Supadata 的 `mode=native`，不会在没有原生字幕时请求 AI 生成转录，也不会在本地转录音频。

## Supadata 免费额度和请求成本

截至 2026 年 8 月 9 日，[Supadata 价格页面](https://supadata.ai/pricing)显示免费版每月提供 **100 credits**，不需要信用卡，未使用的额度不会结转。价格可能变化，使用前请查看最新页面。

[Supadata 字幕接口文档](https://docs.supadata.ai/get-transcript)说明了不同模式的计费方式：

- 获取一次原生字幕消耗 **1 credit**，与视频时长无关。
- AI 生成字幕每分钟消耗 **2 credits**。YouTube Digest 不会使用这条路径，因为它强制使用 `mode=native`。
- 如果没有可用原生字幕并返回 HTTP `206`，仍会消耗 **1 credit**。

按照当前只获取原生字幕的方式，如果每次请求都成功，免费版每月大约可以查询 100 个视频。重试和没有字幕的查询也会消耗额度，所以实际成功数量可能更少。

AI 服务商用量与 Supadata 分开计算。每个服务商可能设置自己的额度、限速、订阅规则或费用。YouTube Digest 不收款，也不转售 API 服务，请在当前服务商控制台查看价格。

翻译是延迟按需和渐进式的。已缓存的分段会复用，只有滚动到并请求的字幕行才会发起调用。重试、服务商行为和价格变化都可能增加最终成本。

## 用编程 Agent 改造成自己的版本

这是一个个人 Remix 项目，不接受上游 Issue 或 Pull Request。如果功能出错，或者你想增加新功能，请下载或 Fork 自己的副本，再让你的编程 Agent 帮你修复、改造和个性化。

YouTube Digest 使用原生 HTML、CSS 和 JavaScript，没有构建步骤，很适合用编程 Agent 做个人项目。你可以尝试：

- 增加更多翻译语言，并让每个人选择自己的学习语言。
- 为课程、访谈、教程、测评或研究视频增加自定义总结模板。
- 增加生词本，保存单词、原句、解释和视频时间戳。
- 把笔记和生词导出到 Markdown、CSV、Anki 或其他学习工具。
- 增加个人主题筛选，只突出与你目标相关的章节。
- 增加本地模型选项，获得不同的隐私和成本方案。
- 改善键盘操作、字体大小和高对比度等无障碍体验。

请让 Agent 保留用户自带 API Key 的模式，不要把秘密写入源代码，并运行下方检查。分享自己的版本前，也要在真实视频上测试。

如果想使用其他 AI 服务或模型，请先在编程 Agent 中打开 Chrome 通过“加载已解压的扩展程序”使用的那个准确的 YouTube Digest 项目文件夹。然后打开 YouTube Digest 设置并点击 **Copy customization prompt**。发送前替换 `[PROVIDER]` 和 `[MODEL]`，但不要加入任何 API Key。Agent 完成本地代码修改后，请你自己在它指出的设置位置填写 Key。

## 隐私和数据流向

YouTube Digest 会直接从扩展向服务商发送请求：

1. 对于 YouTube，把标准化的视频地址发送给 Supadata，用于获取原生字幕。
2. 对于 Bilibili，内容脚本使用浏览器管理的 Bilibili 登录状态，直接向 Bilibili 请求视频信息、字幕轨列表和选中的字幕文件。扩展不会读取或保存 Bilibili Cookie。
3. 只有当你使用 AI 功能时，才把字幕和相关视频信息直接发送到设置中选择的 AI 服务商。
4. 翻译或讲解等功能只发送当前需要的内容，例如选中的文本和上下文，或少量字幕分段。
5. API Key、设置、笔记和最近缓存保存在 Chrome 本地。

YouTube Digest 没有账号系统、广告、分析统计或行为追踪。Supadata 和当前选择的 AI 服务商仍会按照各自的条款和隐私政策处理数据。详情请查看 [PRIVACY.md](PRIVACY.md)。

## 常见问题

### YouTube 视频页面没有显示 Digest 按钮

- 在 `chrome://extensions` 中找到 YouTube Digest，点击“重新加载”，然后刷新 YouTube 页面。
- 确认当前页面是标准 `https://www.youtube.com/watch?...` 页面，而不是 Shorts、嵌入页面或直播页面。
- 当前版本会在 YouTube 响应式操作栏变化时自动重新定位按钮。页面加载完成后可以稍等片刻。
- 如果你使用的是较早下载的版本，可以先横向调整一次 YouTube 窗口宽度让按钮出现，然后下载最新版，这样之后不再需要调整窗口。
- 如果按钮仍然没有出现，让你的编程 Agent 在这个具体视频页面检查 content script。

### Bilibili 视频页面没有显示 Digest 或 Note 按钮

- 在 `chrome://extensions` 中找到 YouTube Digest，点击“重新加载”，然后刷新 Bilibili 标签页。只重新加载扩展不会更新已经打开的页面。
- 确认地址是标准桌面版 `https://www.bilibili.com/video/BV...`。番剧、直播、课程和移动版页面不受支持。
- 打开视频或切换 `?p=` 后，等待 Bilibili 操作栏和播放器加载完成。**Digest** 会出现在视频操作栏中。
- 把鼠标移入视频播放器才会显示 **Note**。播放器空闲时按钮会隐藏，避免遮挡画面。
- 如果 Bilibili 已替换页面控件但按钮没有移动，可以调整一次窗口大小；如果问题仍然存在，让你的编程 Agent 检查这个具体页面。

### 侧边栏无法打开

- 确认你打开的是标准 `https://www.youtube.com/watch?...` 或 `https://www.bilibili.com/video/BV...` 页面。
- 在 `chrome://extensions` 中确认 YouTube Digest 已启用，并点击“重新加载”。
- 重新加载扩展后，刷新 YouTube 页面。
- 如果问题仍然存在，让你的编程 Agent 检查扩展。

### YouTube Digest 提示需要设置

- 获取 YouTube 字幕前，请添加 Supadata Key。
- 使用概览、讲解、翻译或自动润色笔记前，请添加 AI 服务商 Key。
- 阅读 Bilibili 原字幕不需要 API Key，但 Bilibili 可能要求你先登录网站。
- 请选择目标服务商，并确认基础地址、模型和 API Key。切换到新服务商时，Chrome 可能会显示新的域名权限请求。
- 当服务商地址发生变化时，如果本次保存没有重新填写新 Key，扩展会清除旧 Key，避免把它发送给错误的服务商。

### 找不到字幕

- 确认视频是公开的，并且有原生字幕。
- 检查 Supadata Key、剩余额度、限速和账号状态。
- 没有字幕的查询和手动重试也可能消耗额度。

YouTube Digest 不会自动改用 AI 生成字幕。

### Bilibili 提示登录或找不到字幕

- 在 `www.bilibili.com` 登录，刷新视频页面，再点击扩展图标。
- 确认页面是标准 `/video/BV...` 地址，而不是番剧、直播、课程或移动版页面。
- 打开摘要前，先切换到目标 `?p=` 分 P。
- 确认播放器提供可以选择的原生字幕或 AI 字幕轨。烧录在视频画面中的文字无法提取。
- 请等待数秒，让扩展重试并验证 Bilibili 播放器信息。出现异常时最多会尝试 10 次，然后才报告错误。
- “字幕错配”表示 Bilibili 没有返回能够与当前视频和分 P 安全匹配的字幕轨。请刷新页面后重试；扩展会主动拒绝显示未经验证的字幕。
- 重新加载本地扩展后，必须刷新已经打开的 Bilibili 标签页，让新内容脚本生效。

### AI 请求失败

- `401` 或 `403` 通常表示当前服务商 Key 无效，或账号没有模型访问权限。
- `429` 通常表示当前服务商账号达到了限速或额度上限。
- 确认 Key 是在当前服务商账号中新创建的，并且账号可以访问设置中的模型。
- 如果你把本地副本改成了其他模型，请再次使用设置中的自定义 prompt，让编程 Agent 检查本地实现。

不要在对话、截图或日志中分享 API Key、私密字幕或个人笔记。

## 给编程 Agent 的检查命令

修改项目后，让你的编程 Agent 运行：

```bash
npm test
npm run check
npm run package
```

Agent 还应该在 Chrome 中重新加载扩展，并测试真实的 YouTube 和 Bilibili 视频。自动检查通过，不代表真实服务请求和页面交互一定正常。

## 开源许可

MIT，详见 [LICENSE](LICENSE)。
