# Issue Next Steps

**English** | [简体中文](README.zh-CN.md)

Issue Next Steps is a Chrome extension that suggests how to handle a GitHub issue. On any issue page, it uses a model you choose to summarize the issue, suggest steps to take, and list questions for the issue author. You can add context to refine the suggestions.

![The Next steps card in an issue's timeline, showing what changed after context was added.](docs/screenshots/card-en.png)

## About Issue Next Steps

When you open an issue and click **Suggest next steps**, the extension reads the issue's title and description and sends them to a model service that supports the OpenAI Chat Completions API, such as OpenAI or DeepSeek. A **Next steps** card then appears below the issue description, styled like a comment, and shows:

* **Summary**: What happens, who is affected, and the likely cause.
* **Suggested steps**: Concrete actions to take, in order.
* **Open questions**: Information to ask the issue author for, if it would change the plan.

You can add context that the issue doesn't include, such as "Only happens on Windows ARM." The extension updates the suggestions in the same conversation. **What changed** explains the update, each step is labeled **New** or **Updated**, and steps that no longer apply are listed under **Removed**.

The extension reads the issue from the page, so it works in private repositories you can access. Collapsed sections, which issue templates often use for logs, are included. If the issue can't be read from the page, the extension uses the GitHub REST API instead.

## Prerequisites

* Google Chrome 116 or later, or another Chromium-based browser such as Microsoft Edge.
* An API key for a model service that supports the OpenAI Chat Completions API.
* Optionally, a personal access token with read access to issues. The token is only needed for issues in private repositories that the extension can't read from the page.

## Installing Issue Next Steps

1. Download `issue-next-steps-VERSION.zip` from the **Assets** section of the latest release, where `VERSION` is the release version, then unzip the file. For the latest release, see [Releases](https://github.com/abmcar/IssueResolver/releases/latest).
1. In Chrome, go to `chrome://extensions`.
1. In the upper-right corner of the page, turn on **Developer mode**.
1. Click **Load unpacked**, then select the folder you unzipped.

To install the extension from source instead, see [Building from source](#building-from-source).

## Configuring a model

1. In the Chrome toolbar, click the extensions icon, then click **Issue Next Steps**. The settings page opens.
1. Under "Model", in the **Base URL** field, type the base URL of your model service, such as `https://api.openai.com/v1` or `https://api.deepseek.com/v1`.
1. In the **API key** field, type your API key.
1. In the **Model name** field, type the name of the model to use, such as `gpt-4o-mini` or `deepseek-chat`.
1. Optionally, to analyze issues in private repositories that can't be read from the page, under "GitHub", type a personal access token in the **Personal access token** field.
1. Click **Save**. When Chrome asks for permission to access the model service, click **Allow**.
1. Optionally, to check your configuration, click **Test connection**.

> [!NOTE]
> The base URL must use HTTPS. For a model service running on your computer, you can use `http://localhost` or `http://127.0.0.1`.

## Getting suggestions for an issue

1. On GitHub, navigate to the issue.
1. To the right of the issue title, click **Suggest next steps**.

   ![The Suggest next steps button next to the New issue button in the issue header.](docs/screenshots/entry-button.png)

1. In the **Next steps** card below the issue description, review the summary, suggested steps, and open questions.

Suggestions are kept until you close the browser. When you return to the issue, the card shows them again without generating new ones. To hide the card, click **More options** (**⋯**) in the card's header, then click **Hide suggestions**.

## Refining suggestions with more context

1. At the bottom of the **Next steps** card, type the context in the text box. For example, "Only happens when the setting is enabled."
1. Press <kbd>Enter</kbd>, or click **Update**.
1. Under **What changed**, review how the context changed the suggestions.

To discard the context you added and analyze the issue again, click **Start over**.

## Changing the language

The extension supports English and Simplified Chinese (简体中文), both for the interface and for generated suggestions.

1. In the header of the **Next steps** card, click **More options** (**⋯**).
1. Under "Language", click **English** or **简体中文**.

You can also change the language on the settings page.

![The settings page, with sections for language, model, and GitHub.](docs/screenshots/settings.png)

## About data and privacy

* Your API key is stored in this browser's extension storage, and is only sent to the model service you configure.
* When you request suggestions, the issue's title and description are sent to that model service. The extension doesn't collect any other data.
* Suggestions are stored in session storage, which Chrome clears when you close the browser. Incognito windows use separate storage.

## Building from source

To build the extension, you need Node.js 22.12 or later.

1. Clone the repository and install its dependencies.

   ```bash
   git clone https://github.com/abmcar/IssueResolver.git
   cd IssueResolver
   npm install
   ```

1. Build the extension.

   ```bash
   npm run build
   ```

1. Load the `dist` folder as described in [Installing Issue Next Steps](#installing-issue-next-steps), starting at step 2.

## Contributing

### Running tests

To run the unit tests and type checks, use these commands.

```bash
npm test
npm run typecheck
```

To rebuild the extension whenever a file changes, run `npm run watch`, then reload the extension on `chrome://extensions`. To build a zip file for a release, run `npm run package`.

### Testing with a real model

The smoke test runs the whole flow against a real model, without a browser. It generates suggestions for an issue, adds one sentence of context, and exits with a non-zero status if the suggestions didn't change.

1. Copy `.env.example` to `.env`, then fill in `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL`.
1. Run the smoke test. In the following example, replace `ISSUE-URL` with the URL of an issue and `CONTEXT` with one sentence of context.

   ```bash
   npm run smoke -- ISSUE-URL "CONTEXT"
   ```

   To generate suggestions in Simplified Chinese, set `SMOKE_LANG=zh-CN`.

### Project structure

| Path | Contents |
| --- | --- |
| `src/content/` | The button in the issue header, reading the issue from the page, and the suggestions card in the issue timeline. The card uses GitHub's Primer design tokens, so it matches your GitHub theme. |
| `src/background.ts` | The service worker. It checks settings and permissions, calls the model service, and queues requests for each issue, so a second tab on the same issue joins a request that's already running. |
| `src/core/` | Modules that run in Node.js and are covered by unit tests: URL parsing, prompts, response parsing, step comparison, the model client, the GitHub API fallback, and interface text. |
| `src/options/`, `public/` | The settings page, the extension manifest, and translations. |

## License

Issue Next Steps is available under the MIT license. Icons are from [Primer Octicons](https://github.com/primer/octicons), also available under the MIT license. For more information, see [LICENSE](LICENSE).
