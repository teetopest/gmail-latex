# Plan

> Update 2026-12-25: the plugin is now a Chrome extension that inserts text math into Gmail. Sections 2 and 3 describe the earlier image and Gmail API design. See PROGRESS.md.

## 1. Constraints that shape the design

1. **Recipients cannot render LaTeX or MathJax.** Gmail, Outlook and most mobile clients show whatever HTML the message contains. Math therefore has to arrive as one of:
   - **Images** (rendered PNG or SVG). Most reliable across clients. Downside: dark-mode and transparency issues, so use an opaque background and sized images.
   - **MathML.** Poor support in Gmail, so not a primary target.
   - **Raw LaTeX text.** Works everywhere but is unreadable for most recipients. Keep it only as a fallback or alt text.
2. **Gmail blocks `data:` URIs in images.** Equations must be attached as inline parts referenced by `cid:` (MIME inline attachments) or hosted at a URL.
3. **The Gmail app on a phone does not run Chrome extensions.** A "plugin" that works in the Gmail app must be a Google Workspace add-on or a service that sends mail on the user's behalf. This must be verified before building the composer (see Open questions).

## 2. Architecture (proposed)

```
  Compose (LaTeX source)  →  Renderer  →  MIME builder  →  Gmail API send
                                |              |
                          KaTeX / MathJax   multipart/related
                          to SVG → PNG      with cid: images
```

- **Parser:** split the body into text and math segments (`$...$`, `$$...$$`).
- **Renderer:** convert each math segment to a PNG at 2x resolution with a transparent-safe opaque background, plus alt text containing the LaTeX source.
- **MIME builder:** HTML body with `<img src="cid:eq1">`, a plain-text part with the raw LaTeX (so the message reads sensibly without images), and the images as inline parts.
- **Sender:** Gmail API `users.messages.send` with OAuth scope `gmail.send`.

## 3. Phases

| Phase | Deliverable | Done when |
|-------|-------------|-----------|
| 0 | Repo, plan, progress log | Repo exists on GitHub and the plan is reviewed |
| 1 | Core converter (Node or Python): LaTeX-in-text → HTML + inline PNGs + plain-text part | A test message with three equations renders correctly in Gmail web, Gmail Android, and Apple Mail |
| 2 | Send via Gmail API from a CLI, with OAuth | A test email sent from a personal account arrives with rendered math |
| 3 | Composer surface in Gmail (add-on or compose-from-doc, depending on the decision below) | Sender can write and send from the Gmail app |
| 4 | Dark-mode, sizing and accessibility checks; alt text | Checked in light and dark themes |
| 5 | Publish: README, install steps, license, release tag | Public repo with usage docs |

## 4. Open questions

1. **Gmail app support.** Can a Workspace add-on's compose card run in the Gmail mobile app, and for which account types? Verify with Google's current docs before committing to Phase 3.
2. **Where the sender composes.** Options: (a) a Gmail add-on sidebar; (b) a Google Docs or Apps Script front end that sends via Gmail; (c) a local editor that opens a draft in Gmail. Each has different mobile behaviour.
3. **Image hosting vs. inline parts.** Inline `cid:` parts avoid a server but may be stripped by some clients. Hosting images avoids that but needs a server and raises privacy questions.
4. **Licence and name.** Choose a licence (MIT is the usual default) before the first public push.

## 5. Out of scope for now

- Rich text editing beyond Markdown-like input.
- Receiving and re-rendering math in incoming mail.
- Support for Outlook (the design should not block it later).

## 6. Sender experience (requirement, added 2026-12-12)

The sender writes in a Jupyter-style markdown editor: LaTeX in the source, compiled output visible while typing. The recipient gets the compiled version.

- **Editor:** split view or per-block toggle. Source on one side, live preview on the other, using KaTeX for math. Math in the preview updates as the sender types.
- **Send:** the preview HTML is converted to an email: each equation rasterized to a PNG (or sent as an inline image), with the LaTeX kept as alt text and in a plain-text part.
- **Consequence for the design:** a Workspace add-on card cannot host a live preview, because add-ons are card-based and cannot run custom HTML (see PROGRESS.md). The composer therefore needs to be a web page. It can be opened on desktop or in a phone browser, and it sends through the Gmail API. This also gives a route around the mobile Gmail app limitation.
- **Open:** whether the composer is a standalone web app (Google sign-in, `gmail.send` scope) or runs as a local app on the sender's machine.
