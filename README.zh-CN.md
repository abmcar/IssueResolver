# Issue Next Steps

[English](README.md) | **简体中文**

Issue Next Steps（中文名：议题处理建议）是一个 Chrome 扩展，用于为 GitHub 议题提供处理建议。在任意议题页面上，它会使用你选择的模型总结议题、给出处理步骤，并列出需要向议题作者确认的问题。你可以补充背景信息来完善这些建议。

![议题时间线中的“处理建议”卡片，显示补充背景后的本次调整。](docs/screenshots/card-zh-CN.png)

## 关于 Issue Next Steps

打开议题并单击**生成处理建议**后，扩展会读取议题的标题和正文，并发送到支持 OpenAI Chat Completions API 的模型服务，例如 OpenAI 或 DeepSeek。随后，议题正文下方会出现一张与评论样式一致的**处理建议**卡片，显示：

* **摘要**：发生了什么、影响了谁，以及可能的原因。
* **建议步骤**：按顺序列出的具体操作。
* **待确认问题**：会影响处理方案、需要向议题作者确认的信息。

你可以补充议题中没有的背景信息，例如“只在 Windows ARM 上出现”。扩展会在同一次对话中更新建议：**本次调整**说明更新了什么，每个步骤会标记为**新增**或**已更新**，不再适用的步骤列在**已移除**下。

扩展从页面读取议题，因此也适用于你有权访问的私有存储库。议题模板中常用来存放日志的折叠内容也会被读取。如果无法从页面读取议题，扩展会改用 GitHub REST API。

## 先决条件

* Google Chrome 116 或更高版本，或其他基于 Chromium 的浏览器，例如 Microsoft Edge。
* 支持 OpenAI Chat Completions API 的模型服务的 API 密钥。
* （可选）具有议题读取权限的个人访问令牌。仅当扩展无法从页面读取私有存储库中的议题时才需要。

## 安装 Issue Next Steps

1. 从最新版本的 **Assets** 部分下载 `issue-next-steps-VERSION.zip`（其中 `VERSION` 为版本号），然后解压。有关最新版本，请参阅[发行版](https://github.com/abmcar/IssueResolver/releases/latest)。
1. 在 Chrome 中，转到 `chrome://extensions`。
1. 在页面右上角，打开**开发者模式**。
1. 单击**加载已解压的扩展程序**，然后选择解压后的文件夹。

如需从源代码安装扩展，请参阅[从源代码构建](#从源代码构建)。

## 配置模型

1. 在 Chrome 工具栏中，单击扩展图标，然后单击 **议题处理建议**。此时会打开设置页面。
1. 在“语言”下，选择 **简体中文**。
1. 在“模型”下的 **Base URL** 字段中，键入模型服务的 Base URL，例如 `https://api.openai.com/v1` 或 `https://api.deepseek.com/v1`。
1. 在 **API Key** 字段中，键入你的 API 密钥。
1. 在**模型名**字段中，键入要使用的模型名称，例如 `gpt-4o-mini` 或 `deepseek-chat`。
1. （可选）如需分析无法从页面读取的私有存储库议题，请在“GitHub”下的**个人访问令牌**字段中键入个人访问令牌。
1. 单击**保存**。当 Chrome 请求访问模型服务的权限时，单击**允许**。
1. （可选）如需检查配置，请单击**测试连接**。

> [!NOTE]
> Base URL 必须使用 HTTPS。对于在本机运行的模型服务，可以使用 `http://localhost` 或 `http://127.0.0.1`。

## 获取议题的处理建议

1. 在 GitHub 上，导航到该议题。
1. 在议题标题右侧，单击**生成处理建议**。
1. 在议题正文下方的**处理建议**卡片中，查看摘要、建议步骤和待确认问题。

处理建议会保留到你关闭浏览器为止。回到同一个议题时，卡片会直接显示已有的建议，无需重新生成。如需隐藏卡片，请单击卡片标题栏中的**更多选项**（**⋯**），然后单击**隐藏建议**。

## 补充背景以完善建议

1. 在**处理建议**卡片底部的文本框中，键入背景信息，例如“只在开启该设置时出现”。
1. 按 <kbd>Enter</kbd>，或单击**更新**。
1. 在**本次调整**下，查看背景信息如何改变了建议。

如需丢弃已补充的背景并重新分析议题，请单击**重新开始**。

## 更改语言

扩展的界面和生成的建议均支持英语（English）和简体中文。

1. 在**处理建议**卡片的标题栏中，单击**更多选项**（**⋯**）。
1. 在“语言”下，单击 **简体中文** 或 **English**。

也可以在设置页面中更改语言。

## 关于数据和隐私

* API 密钥存储在当前浏览器的扩展存储中，并且只会发送到你配置的模型服务。
* 请求处理建议时，议题的标题和正文会发送到该模型服务。扩展不会收集任何其他数据。
* 处理建议存储在会话存储中，Chrome 会在你关闭浏览器时将其清除。无痕窗口使用单独的存储。

## 从源代码构建

构建扩展需要 Node.js 22.12 或更高版本。

1. 克隆存储库并安装依赖项。

   ```bash
   git clone https://github.com/abmcar/IssueResolver.git
   cd IssueResolver
   npm install
   ```

1. 构建扩展。

   ```bash
   npm run build
   ```

1. 按照[安装 Issue Next Steps](#安装-issue-next-steps) 中的说明，从第 2 步开始加载 `dist` 文件夹。

## 参与贡献

### 运行测试

使用以下命令运行单元测试和类型检查。

```bash
npm test
npm run typecheck
```

如需在文件更改时自动重新构建扩展，请运行 `npm run watch`，然后在 `chrome://extensions` 中重新加载扩展。如需构建用于发行版的 zip 文件，请运行 `npm run package`。

### 使用真实模型测试

冒烟测试不经过浏览器，直接使用真实模型运行完整流程。它会为议题生成建议，补充一句背景信息；如果建议没有变化，则以非零状态退出。

1. 将 `.env.example` 复制为 `.env`，然后填写 `LLM_BASE_URL`、`LLM_API_KEY` 和 `LLM_MODEL`。
1. 运行冒烟测试。在以下示例中，将 `ISSUE-URL` 替换为议题的 URL，将 `CONTEXT` 替换为一句背景信息。

   ```bash
   SMOKE_LANG=zh-CN npm run smoke -- ISSUE-URL "CONTEXT"
   ```

   `SMOKE_LANG=zh-CN` 表示生成简体中文的建议。省略该变量时使用英语。

### 项目结构

| 路径 | 内容 |
| --- | --- |
| `src/content/` | 议题标题区的按钮、从页面读取议题，以及议题时间线中的处理建议卡片。卡片使用 GitHub 的 Primer 设计变量，因此与你的 GitHub 主题一致。 |
| `src/background.ts` | Service worker。它检查设置和权限、调用模型服务，并按议题对请求排队，因此在另一个标签页打开同一议题时会接续正在进行的请求。 |
| `src/core/` | 可在 Node.js 中运行并由单元测试覆盖的模块：URL 解析、提示词、响应解析、步骤对比、模型客户端、GitHub API 回退，以及界面文本。 |
| `src/options/`、`public/` | 设置页面、扩展清单和翻译。 |

## 许可证

Issue Next Steps 根据 MIT 许可证提供。图标来自 [Primer Octicons](https://github.com/primer/octicons)，同样根据 MIT 许可证提供。有关详细信息，请参阅 [LICENSE](LICENSE)。
