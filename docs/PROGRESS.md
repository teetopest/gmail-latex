# Progress log

## 2026-12-11

- Idea recorded: an email plugin that lets the sender write LaTeX and the recipient sees rendered math.
- Checked existing tools. MathInk (Gmail add-on, LaTeX editor in the compose sidebar), TeX for Gmail (Chrome extension), and MathRender (Python converter to images for email) exist. None appeared to cover the Gmail app plus a general pipeline, so the project continues.
- Wrote the initial plan: constraints, architecture, phases and open questions. See [PLAN.md](PLAN.md).
- Repo scaffolded locally. Not yet pushed to GitHub: no GitHub account is linked to this chat, so the push is blocked until it is connected.

### Next steps

- [ ] Connect GitHub to this chat and push the repo to github.com/teetopest
- [ ] Verify Gmail app support for Workspace add-ons (Open question 1)
- [ ] Choose the composer surface (Open question 2)
- [ ] Start Phase 1: converter prototype

## 2026-12-11 (later): Open question 1, Gmail app support

Checked Google's Workspace add-on docs.

- Add-ons are built with Apps Script and the Card service, and extend Gmail on desktop and mobile.
- But the restrictions page says add-ons are "largely desktop-focused," and that "some contextual triggering is supported within the Gmail mobile app."
- Add-ons must use card-based UI, not HTML/CSS, so a custom math preview panel is not possible in the add-on.
- Compose actions (`gmail.composeTrigger`) can build a compose UI and update drafts. The docs do not confirm that the compose trigger runs in the Gmail mobile app.

**Conclusion (provisional):** a Workspace add-on is the only route that could run inside Gmail itself, and it is confirmed on desktop. Mobile compose support is unconfirmed. The mobile requirement may need a different approach, such as composing on desktop, or a separate send path. This needs a test on a real Workspace account before Phase 3 starts.

### Next steps (updated)

- [ ] Test a minimal compose-trigger add-on on Android Gmail (Apps Script deployment, Workspace account)
- [ ] Decide the mobile approach based on the test result
- [ ] Start Phase 1: converter prototype

## 2026-12-12: Sender experience requirement

- Requirement recorded: the sender writes markdown with LaTeX and sees it compiled while editing (Jupyter-style). The recipient receives the compiled version.
- Effect on design: the composer must be a web page with a live KaTeX preview, not a Workspace add-on card. The page can also run in a phone browser, which avoids the Gmail app limitation for composing. See PLAN.md section 6.
- Open: standalone web app vs. local app.

### Next steps (updated)

- [ ] Decide the composer form: standalone web app or local app
- [ ] Prototype the live KaTeX editor (source + preview)
- [ ] Prototype the email conversion: preview to inline PNGs and plain-text part

## 2026-12-12: Web composer prototype (easy option first)

- Chose the standalone web app as the first step. It works from a phone browser and needs no install.
- Added `web/index.html`: a markdown editor with a live preview. Markdown is rendered with marked, and math is rendered with KaTeX. Math is shielded from markdown parsing so `_` and `*` inside equations are left alone.
- Not done yet: Google sign-in, sending via the Gmail API, and converting equations to PNG for recipients. The "Copy email HTML" button currently copies KaTeX markup, which email clients won't render.
- Not yet tested in a browser. Open `web/index.html` to try it.

### Next steps (updated)

- [ ] Test `web/index.html` in a browser and fix anything that breaks
- [ ] Convert equations to inline PNGs for the email export
- [ ] Add Google sign-in and Gmail API send (needs a Google Cloud OAuth client from you)

### Browser test (2026-12-12)

- Ran `web/index.html` in headless Chrome with a local copy of KaTeX and marked. The CDN is blocked in this workspace, so the test used npm packages with the same versions.
- Rendering works: headings, bold, inline math (`$a_1 + b_2$`), display math (`$$...$$`) and `_` inside math all rendered correctly. Typing updates the preview.
- One console 404 appeared, most likely the favicon request. Not investigated further.
- Not tested: the copy button, mobile layout, and any Google sign-in.

### Step 1 and step 2 (2026-12-12)

- Step 1: browser test passed (see above). No fixes were needed.
- Step 2: the "Copy email HTML" button now converts each equation to a PNG (2x scale, white background) and writes `<img src="cid:eqN">` in the HTML. The PNGs are kept in `window.lastEmail.parts` for attaching as inline parts when sending.
  - Method: KaTeX markup is drawn to a canvas via SVG `foreignObject`, with the KaTeX woff2 fonts embedded as data URIs so the canvas is not tainted.
  - Tested in headless Chrome with two equations. The integral's limits were clipped at first; padding was added and the second test rendered fully.
  - Not done: the copy button doesn't attach the PNGs yet, and the PNGs have wide white margins that could be trimmed.

### Next steps (updated)

- [ ] Step 3: Google sign-in and Gmail API sending. Needs a Google Cloud OAuth client from you.

### Test email review (2026-12-12)

- First test email (`.eml`, opened in a dark-background viewer) showed two problems:
  1. The inline equation was clipped. Inline `.katex` boxes report a height that ignores glyphs above and below the line. Fix: measure each equation inside an inline-block.
  2. Images were shown at 2x size. Fix: `width` and `height` attributes in CSS pixels on each `<img>`.
- Display equations rendered correctly after the fix, checked on a light background.
- Open decision: each PNG has a white background, so it shows as a white box on dark-mode clients. Options are transparent PNGs (black ink, invisible on dark backgrounds in some clients) or keeping the white box.
- Not done: trimming the extra white space on the right of each equation.

### Composer redesign: Jupyter-style blocks (2026-12-12)

- Replaced the side-by-side source and preview with a single document of rendered blocks, like Jupyter markdown cells. Blocks are separated by blank lines outside `$$` ... `$$`.
- Click a block to edit its source. Esc or Shift+Enter finishes the edit and renders the block again. Clicking "+ Add block" adds a new block.
- The email export renders the full source in a hidden element, so it is not affected by a block being edited.
- Tested in headless Chrome: 5 blocks rendered, one block edited and re-rendered, export produced 5 equation images with no errors.
- Not done: live rendering of the line being typed (Typora-style). The block shows source while it is being edited, as in Jupyter.

### Text math in the email body (2026-12-12)

- Decision (user): equations are KaTeX's own HTML in the email body, with the rendered PNGs attached as ordinary files.
- Gmail can't run KaTeX and drops web fonts, so the body uses KaTeX's layout CSS (with `@font-face` removed) and the recipient's fallback fonts. The look is close to the composer but not identical.
- Tested: the body has no `<img>` or `cid:` references, and it has 3 KaTeX blocks. A render with no web fonts looks like readable text math.
- Not tested: how Gmail itself handles the `<style>` block and the KaTeX layout. This needs a real test in Gmail.
- Not done: attaching the PNGs in the sending step (it comes with Gmail sending).

## 2026-12-25: Gmail extension, version 0.1.0

- Built the plugin as a Chrome extension (`extension/`). It adds a "∑ LaTeX" button to Gmail's compose toolbar, with source on the left and a live preview on the right. It needs no Google Cloud client, because Gmail itself sends the message.
- Correction to the 2026-12-12 text-math export: it used KaTeX's HTML, which looked right in Apple Mail but relies on `position`. Gmail does not list that property as supported, and style blocks are lost when HTML is put into the compose window. The layout would likely have broken in Gmail.
- New renderer (`extension/render.js`) produces text math with supported inline styles only. The preview and the inserted email are the same HTML.
- Tests: 23 checks pass in Chromium with the real extension on a stand-in Gmail page. Bugs found and fixed: lost `\bar` and `\vec` accents, and prices read as math.
- Not tested: the real Gmail site, and how a sent message looks in the Gmail app.
- PNG attachments (chosen on 2026-12-12) are not in the extension.

### Next steps (updated)

- [ ] Send a real test email from Gmail and check it in the Gmail app
- [ ] Decide whether PNG attachments are still wanted
- [ ] Decide how to support writing on a phone
- [ ] Choose a license, add icons, publish to the Chrome Web Store

### First real Gmail test (2026-12-25)

- The extension installed and the draft looked right in Gmail. The received message had lost all formatting: fraction, superscript and italics (`y^n` arrived as `yn`).
- Likely cause, not yet confirmed: the draft was in Gmail's plain text mode. Gmail normally keeps superscripts, so losing them points to a text-only message.
- Version 0.1.1 blocks inserting when the draft's `ishtml` field says plain text, and explains how to switch it off. Tested on the stand-in page only; the field has not been checked on live Gmail.

### Second real Gmail test: passed (2026-12-25)

- With plain text mode off, a real message sent from Gmail arrived in Gmail on the web with the fraction, superscript, italics and centering intact.
- This confirms plain text mode caused the flat text in the first test.
- Cosmetic: the gap before `=` looks tighter than the gap after it.
- Still to check: the Gmail app on a phone, other mail apps, and whether the plain text warning triggers on live Gmail.

### Plain text warning does not work on live Gmail (2026-12-25)

- User test: with plain text mode on, no warning appeared. The `ishtml` check passed only because the stand-in page was built with that field.
- Version 0.1.2: always reminds the sender about plain text mode, shows its version number, and adds a temporary "Copy mode info" button that reports the compose window's structure (no addresses, subject or message text). Detection will be rewritten from that report, and the button then removed.
- Slightly wider gap before `=` after an italic letter.

### Plain text warning confirmed on live Gmail (2026-12-25)

- User test with 0.1.2: with plain text on, the warning shows and inserting is blocked; with it off, neither happens. The `ishtml` check is correct, so the note above saying it does not work was wrong. The earlier miss was either an old version still loaded or plain text turned on after inserting.
- Version 0.1.3: removed the temporary "Copy mode info" button, and added a warning in the draft when plain text is turned on after the math is inserted. The new warning is tested on the stand-in page only.

### Gmail phone app test: passed (2026-12-25)

- A message with display math arrived in the Gmail app on an iPhone in dark mode. Italics, the superscript, centering and light-on-dark color were all correct.
- Not yet seen on a phone: fractions, sums, integrals and matrices.
- Cosmetic: italic `f` touches the bracket after it, as in `f(x)`.

### Lighter math, version 0.1.4 (2026-12-25)

- Fractions, sums, integrals and a matrix all laid out correctly in the Gmail phone app.
- User feedback: the math looks too bold there. The phone used STIX Two Math, which has heavier strokes than Times. Times is now first in the font list (the look approved on 2026-12-12) and the math is slightly smaller (1.1em, was 1.15em).
- Also: space between an italic `f` and its bracket, and between an integral sign and its upper limit.
- Compared side by side here; not yet seen on a phone.

### License and look settled (2026-12-25)

- Version 0.1.4 checked on a phone by the user: the look is approved.
- License: MIT, copyright Ibrahim Toheeb.

### Version 1.0.0: renamed MailTeX, ready to submit (2026-12-25)

- Name: MailTeX, chosen by the user. Google does not allow its trademarks as extension names, so gmail-latex could not be used. Note: an Outlook add-in on GitHub (3underscoreN/MailTex) already uses this name.
- Added icons, store images (built by `store/make_images.py`), privacy policy, and listing text in `docs/STORE_LISTING.md`.
- Decision still open: keep the name given the existing add-in.

### Renamed PostTeX, new icon (2026-12-25)

- Final name: PostTeX, chosen by the user to avoid the existing MailTeX Outlook add-in. Web searches found no email tool or Chrome extension with this name. No trademark search was done.
- New icon: an envelope closed with a wax seal stamped ∑.

### Submitted to the Chrome Web Store (2026-12-25)

- PostTeX 1.0.0 submitted by the user for Google's review, as a free, public, non-trader listing.
- Next: wait for the result, then add the store link to the README and announce it.

### Live in the Chrome Web Store (2026-12-26)

- PostTeX 1.0.0 passed review and is public: https://chromewebstore.google.com/detail/nieknejfpjmlbpbnklceekiiebcclnfe
- README now links to the store.
- Next: announce it, collect feedback from first users.

- Credit name set to Toheeb Ibrahim, matching the store. The LICENSE file inside the published 1.0.0 package still has the old order and will be corrected in the next version.

## 2026-12-29: PostTeX Web

- Plan for more browsers and email services: one codebase. PostTeX Web first, then Edge and Firefox, then Outlook on the web. New sites will use optional permissions, so existing Gmail users are not interrupted.
- Built PostTeX Web (`index.html`, `web/`): live preview, "Copy for email", symbol buttons for phones, saved draft, light and dark. It shares `extension/render.js` with the extension. It replaces the old prototype.
- Tested in Chromium, with a real copy and paste into a plain editable box.
- Not tested: Firefox, Safari, phones, and pasting into real Gmail, Outlook, Yahoo or Proton.

### Next steps

- [ ] Turn on GitHub Pages
- [ ] Paste tests in real email services and on a phone
- [ ] Add the page's address for search engines once it is final

### First PostTeX Web test: invisible text (2026-12-29)

- User report: text pasted into Gmail was invisible until highlighted.
- Reproduced: in dark mode, selecting the preview and copying it by hand carried the page's light text color. The copy button was not affected in Chromium.
- Fixed: copying by hand now gives the same clean HTML as the button, and the preview is always dark text on white. Not yet confirmed in Gmail.

- Second report the same evening: the sent text was pure white, a color the preview never uses. The earlier fix did not address this. Likely cause, not confirmed: the copied HTML set no text color, and a browser in dark mode filled in white.
- Web version 1.1: every copied block now states black text. Tested by forcing white wherever a color is missing. Not yet confirmed in the user's browser or Gmail.

- Web version 1.1 confirmed working by the user: copied from the page, pasted into Gmail and sent, with readable text. Which browser was used is not recorded.
- Next: turn on GitHub Pages, then test from a phone and with Outlook on the web.

### PostTeX Web 1.2: new design (2026-12-29)

- Redesigned at the user's request in the style of Apple's product pages: system font (San Francisco on Apple devices), large centered headlines, white space, rounded tiles, translucent menu bar, light and dark. PostTeX's own icon and colors are kept.
- Editor, copying and math engine unchanged from 1.1.

### PostTeX Web 1.3: a warmer voice (2026-12-29)

- Rewrote the page in plainer, friendlier words, and added three example emails to start from. The footer credits Toheeb Ibrahim, 2026.
- Fixed in the shared math engine: accents on Greek letters, such as `\hat{\beta}`, drifted to the side. The published extension 1.0.0 still has this and needs an update.

### PostTeX Web 1.4: Outlook (2026-12-29)

- User test: pasting into Outlook on the web broke the layout. Cause, reproduced with Microsoft's published editor (roosterjs 9.64): the default paste keeps only bold, italics, underline and tables. It drops font sizes, raised text and side-by-side boxes.
- Added an Outlook choice (`web/outlook.js`): scripts are Unicode characters, stacked math is small tables. `tests/test_outlook.py` pastes it into Microsoft's editor in both paste modes.
- Limits: roots are written as √(x + 1), inline fractions as (a + b)/2, and scripts with no Unicode form as e^(−x²). Large symbols stay small.
- Not yet confirmed in the user's Outlook. Not tested: Outlook apps for Windows, Mac and phones.

### PostTeX Web 1.5: better lettering in Outlook (2026-12-29)

- User test of 1.4 in Outlook on the web: correct after pasting, but plain, because merging dropped the fonts and sizes.
- The Outlook layout now includes Times lettering and large symbols. They appear when Outlook is set to "Keep source formatting"; otherwise they are dropped and the math still reads correctly. Tested in both paste modes in Microsoft's editor.
- 1.5 confirmed by the user in Outlook on the web with "Keep source formatting": Times lettering and large integral signs survive pasting. Integral limits then moved further apart.

### PostTeX Web 1.0: first published version (2026-12-29)

- The finished page is released as version 1.0. The numbers 1.1 to 1.5 above were test versions before publication.
- Includes: live preview, example emails, copying for Gmail and for Outlook on the web, symbol buttons, saved draft, light and dark mode.
- The Chrome extension has its own version number, also 1.0.0 in the store.

### Page online, search setup, extension 1.0.1 (2026-12-29)

- Repository renamed `posttex`, GitHub Pages turned on. Address: https://teetopest.github.io/posttex/
- For search engines: canonical address, description, structured data, sharing image and `sitemap.xml`. Next: verify the page in Google Search Console and request indexing.
- Extension 1.0.1 prepared: accents stay centered on Greek letters, credit name corrected in the license, homepage link. No new permissions. To be uploaded by the user.

### Phone tests (2026-12-30)

- PostTeX Web on a phone, pasted into the Gmail app: works (user test). This is the first way to write math emails with PostTeX from a phone.
- Pasted into the Outlook phone app: does not work. What it shows is not yet known.
- Page verified in Google Search Console and indexing requested by the user.

### PostTeX Web 1.1 (2026-12-30)

- The broken paste in the Outlook phone app used the Gmail layout: the exponent was resized normal text, not a raised character. The Gmail/Outlook choice was easy to miss on a phone.
- The copy button now says "Copy for Gmail" or "Copy for Outlook", the chosen app stands out, and step 2 of the instructions says to pick the app.
- Still to confirm: the Outlook layout in the Outlook phone app.
- Confirmed by the user: the Outlook layout works in the Outlook phone app.
- Extension 1.0.1 uploaded to the Chrome Web Store by the user (2026-12-30).

### Where PostTeX works, confirmed by real use

| | Gmail | Outlook |
|---|---|---|
| Computer | Chrome extension, and PostTeX Web | PostTeX Web (Outlook on the web) |
| Phone | PostTeX Web with the Gmail app | PostTeX Web with the Outlook app |

Not tested: Outlook desktop apps, Yahoo, Proton, Apple Mail with PostTeX Web, Firefox and Edge.
