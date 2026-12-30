// PostTeX Web: the extension's renderer on a page, with a copy button instead of Gmail.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const src = $('src'), view = $('view'), status = $('status'), copy = $('copy');
  const KEY = 'posttex-draft';
  // Real-sounding emails to start from. The first one is shown to new visitors.
  const EXAMPLES = [
    ['a question for your professor', String.raw`Dear Professor,

I'm stuck on question 3. Integrating by parts, I get

$$\int_0^1 x e^x\,dx = e - \int_0^1 e^x\,dx$$

My answer is $e$, but the book says $1$. Did I lose the last term?

Thank you,
Sam`],
    ['a hand for a classmate', String.raw`Hey! You were so close.

For $x^2 - 5x + 6 = 0$, the formula gives

$$x = \frac{5 \pm \sqrt{25 - 24}}{2}$$

so $x = 2$ or $x = 3$. You had $\sqrt{25 + 24}$, and that one sign changed everything.

See you in the library?`],
    ['a result for your team', String.raw`Hi all,

Good news: the fit is holding up. The slope is $\hat{\beta} = 2.4 \pm 0.3$, using the usual estimate

$$\hat{\beta} = \frac{\sum_{i=1}^{n} (x_i - \bar{x})(y_i - \bar{y})}{\sum_{i=1}^{n} (x_i - \bar{x})^2}$$

Could someone check my numbers before Friday?

Thanks,
Maya`],
  ];
  const EXAMPLE = EXAMPLES[0][1];
  const READY = 'Using Outlook instead? Choose it above the preview first.';
  const READY_OUTLOOK = 'In Outlook, paste with “Keep source formatting” so it looks like this.';
  let html = '';

  // Storage can be missing or blocked, for example in private windows.
  const store = {
    get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set(v) { try { v === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch (e) { /* not saved */ } },
  };

  const target = () => document.querySelector('input[name="to"]:checked').value;
  const TO = 'posttex-target';
  for (const r of document.querySelectorAll('input[name="to"]')) {
    try { if (localStorage.getItem(TO) === r.value) r.checked = true; } catch (e) { /* default */ }
    r.addEventListener('change', () => { try { localStorage.setItem(TO, r.value); } catch (e) { /* not saved */ } render(); });
  }

  function say(text, bad) { status.textContent = text; status.classList.toggle('bad', !!bad); }

  function render() {
    const text = src.value;
    const outlook = target() === 'outlook';
    copy.textContent = outlook ? 'Copy for Outlook' : 'Copy for Gmail';
    const r = GmailLatex.build(text, outlook ? { math: PostTeXOutlook.renderMath } : {});
    html = r.html;
    if (text.trim()) view.innerHTML = html;
    else view.innerHTML = '<span class="hint">Start typing, and your email will appear here.</span>';
    copy.disabled = !text.trim() || r.errors.length > 0;
    say(r.errors.length ? `Something in your LaTeX isn't quite right. ${r.errors[0]}` : text.trim() ? (outlook ? READY_OUTLOOK : READY) : '', r.errors.length > 0);
  }

  // Say outright that the text is black. If it is left unset, a browser in dark mode may fill in
  // white, which vanishes on a white page. Email apps with a dark mode lighten black themselves.
  // Each block gets it too, because some editors throw the outer element away.
  function forEmail(inner) {
    const box = document.createElement('div');
    box.innerHTML = inner;
    for (const n of box.children) if (!n.style.color) n.style.color = '#000000';
    box.style.color = '#000000';
    return box.outerHTML;
  }

  // A copy event puts our exact HTML on the clipboard. The newer clipboard.write() rewrites
  // it in some browsers, so it is only the fallback.
  function copyByEvent(rich, plain) {
    let done = false;
    const on = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      e.clipboardData.setData('text/html', rich);
      e.clipboardData.setData('text/plain', plain);
      done = true;
    };
    const sel = getSelection();
    const saved = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    const range = document.createRange();         // Safari copies only when something is selected
    range.selectNodeContents(view);
    sel.removeAllRanges();
    sel.addRange(range);
    document.addEventListener('copy', on, true);
    try { document.execCommand('copy'); } catch (e) { /* fall through */ }
    document.removeEventListener('copy', on, true);
    sel.removeAllRanges();
    if (saved) sel.addRange(saved);
    return done;
  }

  // Copying the preview by hand would carry this page's own colors into the email, and light
  // text from dark mode would vanish on a white page. Put the clean HTML there instead.
  document.addEventListener('copy', (e) => {
    const sel = getSelection();
    if (!sel.rangeCount || sel.isCollapsed || !src.value.trim() || document.activeElement === src) return;
    const range = sel.getRangeAt(0);
    if (!range.intersectsNode(view)) return;
    let rich = html;                                   // a selection reaching past the preview: whole message
    let plain = src.value;
    if (view.contains(range.commonAncestorContainer)) {
      let part = range.cloneContents();
      let at = range.commonAncestorContainer;
      if (at.nodeType !== 1) at = at.parentElement;
      for (; at !== view; at = at.parentElement) {     // keep the styles of the elements around it
        const shell = at.cloneNode(false);
        shell.appendChild(part);
        part = shell;
      }
      const box = document.createElement('div');
      box.appendChild(part);
      rich = box.innerHTML;
      plain = sel.toString();
    }
    e.preventDefault();
    e.clipboardData.setData('text/html', forEmail(rich));
    e.clipboardData.setData('text/plain', plain);
  });

  copy.addEventListener('click', async () => {
    const rich = forEmail(html);
    let ok = copyByEvent(rich, src.value);
    if (!ok && navigator.clipboard && window.ClipboardItem) {
      try {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([rich], { type: 'text/html' }),
          'text/plain': new Blob([src.value], { type: 'text/plain' }),
        })]);
        ok = true;
      } catch (e) { ok = false; }
    }
    if (ok) say(`Copied! Now paste it into ${target() === 'outlook' ? 'Outlook' : 'Gmail'}.`);
    else say('Your browser didn\'t let me copy that. Select the preview and copy it by hand.', true);
  });

  src.addEventListener('input', () => { store.set(src.value); render(); });
  const untouched = () => !src.value.trim() || EXAMPLES.some((x) => x[1] === src.value);
  EXAMPLES.forEach(([name, text], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = name;
    b.addEventListener('click', () => {
      if (!untouched() && !confirm('Swap your message for this example? You will lose what you wrote.')) return;
      src.value = text; store.set(null); render();
    });
    $('try').appendChild(b);
  });
  $('clear').addEventListener('click', () => {
    if (!untouched() && !confirm('Delete what you wrote?')) return;
    src.value = ''; store.set(''); render(); src.focus();
  });

  // Characters that are hard to reach on a phone keyboard. "|" marks where the cursor lands.
  const KEYS = [['$', '$|$', 'Inline math'], ['$$', '\n$$|$$\n', 'Math on its own line'], ['\\', '\\|', 'Backslash'], ['xⁿ', '^{|}', 'Superscript'],
    ['xₙ', '_{|}', 'Subscript'], ['a/b', '\\frac{|}{}', 'Fraction'], ['√', '\\sqrt{|}', 'Square root'], ['∫', '\\int_{|}^{} ', 'Integral'],
    ['∑', '\\sum_{|}^{} ', 'Sum'], ['{ }', '{|}', 'Braces'], ['≤', '\\le |', 'Less than or equal'], ['α', '\\alpha |', 'Alpha'], ['π', '\\pi |', 'Pi']];
  for (const [face, snippet, name] of KEYS) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = face; b.title = name; b.setAttribute('aria-label', name);
    b.addEventListener('mousedown', (e) => e.preventDefault());   // keep the phone keyboard open
    b.addEventListener('click', () => {
      const [before, after] = snippet.split('|');
      const picked = src.value.slice(src.selectionStart, src.selectionEnd);
      const at = src.selectionStart + before.length + picked.length;
      src.focus();
      src.setRangeText(before + picked + after, src.selectionStart, src.selectionEnd, 'end');
      src.setSelectionRange(at, at);
      src.dispatchEvent(new Event('input'));
    });
    $('keys').appendChild(b);
  }

  // The equations in the feature tiles are drawn by the same renderer as the emails.
  for (const n of document.querySelectorAll('[data-math]')) n.innerHTML = GmailLatex.renderMath(n.dataset.math, n.tagName === 'DIV').html;

  const saved = store.get();
  src.value = saved === null ? EXAMPLE : saved;
  render();
})();
