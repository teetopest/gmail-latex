# Chrome Web Store listing

Copy each block into the matching field.

## Store listing tab

**Title and summary** come from the extension itself, so there is nothing to type:
- PostTeX: LaTeX math for Gmail™
- Write LaTeX in Gmail and see it rendered as you type. Equations are sent as real text, so recipients need nothing installed.

**Description**

```
Write math in Gmail the way you write it in LaTeX, and send it so anyone can read it.

PostTeX adds a ∑ LaTeX button to Gmail's compose window. Type on the left, see the finished math on the right as you type, then insert it into your email and send as usual.

WHY POSTTEX
• Real text, not pictures: equations stay sharp, can be selected, and follow dark mode.
• Nothing for recipients to install.
• What you see in the preview is what goes into your email.
• Private: everything happens in your browser. No account, no tracking, no data collected.

WHAT YOU CAN WRITE
• Inline math with $...$ and display math with $$...$$
• Fractions, roots, sums, integrals, limits, matrices, cases, aligned equations, accents and Greek letters
• Headings, bold, lists and links with Markdown

HOW TO USE IT
1. Open a new email in Gmail and click ∑ LaTeX in the toolbar.
2. Write your message and equations.
3. Click "Insert into email", then send.
To change something before sending, click ∑ LaTeX again and update it.

GOOD TO KNOW
• You write from Gmail in Chrome on a computer. Your recipients can read the email on a phone.
• Turn off Gmail's "Plain text mode" before sending. PostTeX warns you if it is on.
• Some desktop mail apps, such as Outlook for Windows, may display fractions differently.

PostTeX is free and open source: https://github.com/teetopest/gmail-latex

PostTeX is an independent project, not affiliated with or endorsed by Google. Gmail is a trademark of Google LLC.
```

- **Category:** Communication (or the closest option shown)
- **Language:** English
- **Store icon:** `icon128.png`
- **Screenshots:** `screenshot-1-editor.png`, then `screenshot-2-received.png`
- **Small promo tile:** `promo-440x280.png`
- **Homepage URL:** https://github.com/teetopest/gmail-latex
- **Support URL:** https://github.com/teetopest/gmail-latex/issues

## Privacy tab

**Single purpose**

```
PostTeX lets people write LaTeX math in Gmail's compose window, preview it, and insert it into the email as formatted text.
```

**Host permission justification** (mail.google.com)

```
PostTeX runs only on mail.google.com. It needs the page to add its button to the compose window, insert the math the user writes into their draft, and warn them if plain text mode would remove the formatting. It does not read the inbox or send any data.
```

- **Remote code:** No, I am not using remote code.
- **Data usage:** leave every data type unticked, because PostTeX collects none. Then read and tick the certification boxes.
- **Privacy policy URL:** https://github.com/teetopest/gmail-latex/blob/main/PRIVACY.md

## Test instructions tab

```
No test account is needed; any Gmail account works.
1. Open mail.google.com and click Compose.
2. Click "∑ LaTeX" in the compose toolbar.
3. Type: Energy: $E = mc^2$
4. Click "Insert into email".
Bundled libraries are unmodified npm releases: KaTeX 0.16.11 and marked 12.0.2 (minified by their publishers). All other code is unminified.
```

## Distribution tab

- **Payment:** Free
- **Visibility:** Public
- **Regions:** All regions
