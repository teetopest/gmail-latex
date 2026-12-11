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
