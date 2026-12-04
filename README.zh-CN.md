# Issue 处理建议

[English](README.md) | **简体中文**

一个 Chrome 扩展，直接在 GitHub Issue 页面上给出处理建议。它读取 Issue 的标题和正文，交给你选择的模型（任何 OpenAI 兼容接口），生成：

- 简短的**摘要**；
- 处理这个 Issue 的**建议步骤**；
- 需要向提问者确认的**待确认问题**。

补充一句背景（例如“只在 Windows ARM 上出现”）后，会在同一次对话中更新建议。**本次调整**说明更新了什么，每个步骤标记为**新增**或**已更新**，并列出已移除的步骤。

![Issue 标题旁的“生成处理建议”按钮](docs/screenshots/entry-button.png)

![补充背景后的处理建议面板](docs/screenshots/panel-zh-CN.png)

## 安装

从[最新 Release](https://github.com/abmcar/IssueResolver/releases/latest) 下载 `issue-next-steps-<版本>.zip` 并解压，或者自行构建：

```bash
npm install
npm run build
```

1. 打开 `chrome://extensions`，开启**开发者模式**。
2. 点击**加载已解压的扩展程序**，选择解压后的目录（或 `dist/`）。
3. 点击扩展图标打开设置，把**语言**切换为简体中文，然后填写：
   - **Base URL**，例如 `https://api.openai.com/v1` 或 `https://api.deepseek.com/v1`
   - **API Key**
   - **模型名**，例如 `gpt-4o-mini` 或 `deepseek-chat`
   - **Personal access token**（可选）：仅在无法从页面读取 Issue 时使用，私有仓库必须填写。
4. 点击**保存**，在 Chrome 询问时允许访问模型服务的域名。可以点击**测试连接**检查配置。

支持 Chrome 116 及以上版本，以及 Edge 等其他 Chromium 浏览器。

## 使用

1. 打开任意 Issue，点击标题旁按钮区的**生成处理建议**。
2. 查看摘要、建议步骤和待确认问题。
3. 在面板底部补充背景，按 <kbd>Enter</kbd> 更新。
4. **重新开始**会丢弃已补充的背景，重新分析这个 Issue。

建议在浏览器会话期间保留，回到同一个 Issue 时仍然可以看到。界面和生成的建议支持 English 和简体中文，可以在面板的 **⋯** 菜单或设置页切换。

![设置页](docs/screenshots/settings.png)

## 隐私

- API Key 只保存在当前浏览器的扩展存储中，只发送给你配置的模型服务。
- 只有在你请求建议时，Issue 的标题和正文才会发送给该模型服务，不收集其他任何信息。
- 建议保存在会话存储中，关闭浏览器后清空。无痕窗口使用独立的存储。

## 开发

```bash
npm test             # 单元测试（vitest）
npm run typecheck
npm run watch        # 修改后自动重新构建，然后在 chrome://extensions 中重新加载扩展
npm run package      # 构建并把 dist/ 打包为 issue-next-steps.zip
```

`npm run smoke` 不经过浏览器，直接用真实模型跑完整流程。把 `.env.example` 复制为 `.env` 并填写，然后运行：

```bash
SMOKE_LANG=zh-CN npm run smoke -- https://github.com/microsoft/vscode/issues/230000 "只在 1.94 上出现，关闭 notebook.diff.experimental 后恢复正常"
```

脚本会打印两轮建议；如果补充背景后建议没有任何变化，会以非 0 状态退出。

### 实现方式

| 路径 | 作用 |
| --- | --- |
| `src/content/` | 在 Issue 标题区添加按钮（找不到标题区时浮在右下角），从页面读取 Issue，并在 Shadow DOM 中渲染面板。面板使用 GitHub 自己的 Primer 设计变量，因此会跟随你的主题。 |
| `src/background.ts` | Service worker：检查设置和域名授权，调用模型，并按 Issue 排队处理请求，重新打开面板或在另一个标签页打开时会复用正在进行的请求。 |
| `src/core/` | 可在 Node 中测试的纯逻辑：URL 解析、提示词、模型返回解析、步骤对比、OpenAI 兼容客户端、GitHub API 兜底和界面文案。 |
| `src/options/`、`public/` | 设置页、manifest 和多语言资源。 |

- **读取 Issue**：优先从页面读取，因此私有仓库可以沿用你的 GitHub 登录状态；Issue 模板中常用来放日志的折叠 `<details>` 内容也会读取。页面读取失败时改用 GitHub REST API。
- **补充更新**：每次更新都会带上 Issue、之前所有补充的背景和之前的建议。每个步骤都有编号，模型说明新步骤接续上一版的哪一步，**新增**、**已更新**和已移除的步骤由代码计算。
- **安全**：Issue 内容无法伪造提示词中的分隔标签，模型输出只作为纯文本渲染，API Key 只在 service worker 中使用。

## 许可证

[MIT](LICENSE)。图标来自 [Primer Octicons](https://github.com/primer/octicons)（MIT）。
