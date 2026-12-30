# PostTeX

**[Try it in your browser](https://teetopest.github.io/posttex/)**, or add it to Gmail™ as a Chrome extension. Write LaTeX in the compose window, see it rendered as you type, and send it as readable text math (not images). Recipients need nothing installed.

**Status:** version 1.0.0, live in the [Chrome Web Store](https://chromewebstore.google.com/detail/nieknejfpjmlbpbnklceekiiebcclnfe). Sending confirmed from Gmail on the web; receiving confirmed on the web and in the Gmail phone app. Development log: [docs/PROGRESS.md](docs/PROGRESS.md).

![The PostTeX editor](store/screenshot-1-editor.png)

## Install

**[Add PostTeX from the Chrome Web Store](https://chromewebstore.google.com/detail/nieknejfpjmlbpbnklceekiiebcclnfe)**, then reload Gmail.

To run it from the source code instead:

1. Download this repo (**Code > Download ZIP**) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder.
4. Reload Gmail.

## Use

1. Open a compose window and click **∑ LaTeX** in its toolbar.
2. Write on the left. Use `$...$` for inline math, `$$...$$` for display math, and Markdown for headings, bold and lists. The right side shows what the recipient sees.
3. Click **Insert into email** (or Ctrl/Cmd+Enter), then send as usual.

To change it, click **∑ LaTeX** again. The source is kept until the compose window is closed or Gmail is reloaded.

## If the math arrives as flat text

The draft was probably in plain text mode. In the compose window, open the **⋮** menu and untick **Plain text mode**, then insert the math again before sending.

## Limits

- Runs in Gmail in a desktop browser. Phone apps do not run Chrome extensions, so you can read these emails there but not write them.
- Wide braces and hats (`\underbrace`, `\widehat`) are not stretched to full width.
- Outlook on Windows uses Word to display email and may lay out fractions poorly. Not tested.

## How it works

KaTeX parses the LaTeX. `extension/render.js` then lays it out using only inline styles that [Gmail supports](https://developers.google.com/workspace/gmail/design/css). KaTeX's own HTML is not used because it depends on `position`, which is not on that list. The extension asks for no permissions beyond running on mail.google.com, and makes no network requests of its own.

**[PostTeX Web 1.1](https://teetopest.github.io/posttex/)** (`index.html` and `web/`) is a page version for other browsers and email services: write, copy, paste. It uses the same `extension/render.js`, so there is one math engine to maintain.

Tests: `python3 tests/test_extension.py` and `python3 tests/test_web.py` (need Playwright with Chromium).

## License

[MIT](LICENSE), copyright 2026 Toheeb Ibrahim. Bundled libraries keep their own licenses, in `extension/vendor`: KaTeX and marked.

Privacy: PostTeX collects nothing. See [PRIVACY.md](PRIVACY.md).

PostTeX is an independent project, not affiliated with or endorsed by Google. Gmail is a trademark of Google LLC.
