# Issue Next Steps

**English** | [简体中文](README.zh-CN.md)

A Chrome extension that suggests next steps for a GitHub issue, right on the issue page. It reads the issue's title and description and asks a model you choose (any OpenAI-compatible API) for:

- a short **summary**,
- **suggested steps** to handle the issue,
- **open questions** for the issue author.

Add a sentence of context, like "Only happens on Windows ARM", and the suggestions are updated in the same conversation. **What changed** explains the update, and each step is marked **New** or **Updated**, with removed steps listed.


![Suggest next steps button in the issue header](docs/screenshots/entry-button.png)

![Next steps panel after adding context](docs/screenshots/panel-en.png)

## Install

Download `issue-next-steps-<version>.zip` from the [latest release](https://github.com/abmcar/IssueResolver/releases/latest) and unzip it, or build it yourself:

```bash
npm install
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the unzipped folder (or `dist/`).
3. Click the extension's icon to open its settings, then fill in:
   - **Base URL**, for example `https://api.openai.com/v1` or `https://api.deepseek.com/v1`
   - **API key**
   - **Model name**, for example `gpt-4o-mini` or `deepseek-chat`
   - **Personal access token** (optional): only used when the issue can't be read from the page. Required for private repositories.
4. Click **Save** and allow access to the model's host when Chrome asks. **Test connection** checks the setup.

Works in Chrome 116 or later, and in other Chromium browsers such as Edge.

## Use

1. Open any issue and click **Suggest next steps** next to the issue's buttons.
2. Read the summary, steps, and open questions.
3. Add context in the box at the bottom and press <kbd>Enter</kbd>.
4. Use **Start over** to discard added context and analyze the issue again.

Suggestions are kept for the browser session, so they're still there when you come back to an issue. The interface and the generated suggestions are available in English and 简体中文: use the **⋯** menu in the panel, or the settings page.

![Settings](docs/screenshots/settings.png)

## Privacy

- Your API key stays in this browser's extension storage and is only sent to the model service you configured.
- The issue's title and description are sent to that model service when you ask for suggestions. Nothing else is collected.
- Suggestions are stored in session storage, cleared when the browser closes. Incognito windows keep their own.

## Develop

```bash
npm test             # unit tests (vitest)
npm run typecheck
npm run watch        # rebuild on change, then reload the extension in chrome://extensions
npm run package      # build and zip dist/ into issue-next-steps.zip
```

`npm run smoke` runs the whole flow against a real model without a browser. Copy `.env.example` to `.env`, fill it in, then:

```bash
npm run smoke -- https://github.com/microsoft/vscode/issues/230000 "Only happens on 1.94; turning off notebook.diff.experimental fixes it"
```

It prints both rounds of suggestions and exits with a non-zero status if adding context changed nothing.

### How it works

| Path | What it does |
| --- | --- |
| `src/content/` | Adds the button to the issue header (it floats at the bottom right if the header can't be found), reads the issue from the page, and renders the panel in a shadow root using GitHub's own Primer design tokens, so it follows your theme. |
| `src/background.ts` | Service worker: checks settings and host permission, calls the model, and queues work per issue so reopening the panel or a second tab joins a running request. |
| `src/core/` | Plain modules, testable in Node: URL parsing, prompts, response parsing, step diffing, the OpenAI-compatible client, the GitHub API fallback, and UI copy. |
| `src/options/`, `public/` | Settings page, manifest, and locales. |

- **Reading the issue**: from the page first, so private repositories work with your GitHub session. Collapsed `<details>` sections, where templates often put logs, are included. If the page can't be read, the GitHub REST API is used instead.
- **Refining**: every update replays the issue, all earlier context, and earlier suggestions. Steps carry ids, and the model says which earlier step each new step continues, so **New**, **Updated**, and removed steps are worked out in code.
- **Safety**: issue text can't open or close the prompt's delimiters, model output is rendered as text only, and the API key is used only by the service worker.

## License

[MIT](LICENSE). Icons are from [Primer Octicons](https://github.com/primer/octicons) (MIT).

