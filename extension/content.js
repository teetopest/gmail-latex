// Adds a LaTeX button to each Gmail compose window. The button opens an editor with a
// live preview, and "Insert" puts the rendered text math into the draft.
(function () {
  'use strict';
  const BODY = 'div[contenteditable="true"][role="textbox"]';
  const TOOLBAR = 'tr.btC';
  const drafts = new WeakMap();   // compose body -> { source, block, range }
  let panel = null;

  const state = (body) => {
    if (!drafts.has(body)) drafts.set(body, { source: '', block: null, range: null });
    return drafts.get(body);
  };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  // Remember the caret, since opening the editor takes focus away from the draft.
  document.addEventListener('selectionchange', () => {
    const sel = getSelection();
    if (!sel.rangeCount) return;
    const node = sel.anchorNode;
    const host = node && (node.nodeType === 1 ? node : node.parentElement);
    const body = host && host.closest(BODY);
    if (body) state(body).range = sel.getRangeAt(0).cloneRange();
  });

  function toolbarFor(body) {
    for (let p = body.parentElement; p && p !== document.body; p = p.parentElement) {
      const bars = p.querySelectorAll(TOOLBAR);
      if (bars.length === 1) return bars[0];
      if (bars.length > 1) return null;
    }
    return null;
  }

  // In plain text mode Gmail still shows inserted formatting in the draft but sends only
  // the characters, so y^n arrives as "yn". Gmail keeps the mode in a hidden field.
  const PLAIN = 'This draft is in plain text mode, so the math would be lost when sent. ' +
    'Close this, open the ⋮ menu next to the toolbar, and untick "Plain text mode".';
  function isPlainText(body) {
    for (let p = body.parentElement; p; p = p.parentElement) {
      const fields = p.querySelectorAll('input[name="ishtml"]');
      if (fields.length) return fields.length === 1 && fields[0].value !== '1';
    }
    return false;
  }

  // Describes the compose window so plain text detection can be fixed against real Gmail.
  // Structure only: no addresses, subject or message text, and nothing leaves the clipboard.
  function modeInfo(body) {
    let form = body;
    const bar = toolbarFor(body);
    while (form.parentElement && form.parentElement !== document.body && !(bar && form.contains(bar))) form = form.parentElement;
    const flag = (v) => (/^(0|1|true|false|)$/.test(v || '') ? JSON.stringify(v || '') : '(hidden)');
    const attrs = [...body.attributes].filter((a) => /^(class|contenteditable|g_editable|role|aria-multiline|spellcheck|style)$/.test(a.name)).map((a) => `${a.name}=${a.value}`);
    return [
      `gmail-latex ${chrome.runtime.getManifest().version}`,
      `detected: ${isPlainText(body) ? 'plain' : 'not plain'}`,
      `body: ${attrs.join(' | ')}`,
      `parents: ${[1, 2, 3, 4].reduce((l) => { const p = l.n && l.n.parentElement; if (p) { l.out.push(p.className || '-'); l.n = p; } return l; }, { n: body, out: [] }).out.join(' > ')}`,
      `fields: ${[...form.querySelectorAll('input[type=hidden][name], textarea[name]')].map((i) => `${i.name}=${flag(i.value)}`).join(', ') || 'none'}`,
      `toolbar: ${bar ? [...bar.querySelectorAll('[role=button]')].map((b) => `${b.getAttribute('command') || b.className.split(' ')[0]}:${b.getAttribute('aria-disabled') || '-'}:${b.offsetParent ? 'shown' : 'hidden'}`).join(', ') : 'none'}`,
    ].join('\n');
  }

  function addButtons() {
    for (const body of document.querySelectorAll(BODY)) {
      const s = state(body);
      if (s.button && s.button.isConnected) continue;
      const bar = toolbarFor(body);
      const btn = el('button', 'gl-open', '∑ LaTeX');
      btn.type = 'button';
      btn.title = 'Write with LaTeX';
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(body); });
      if (bar) {
        const td = el('td');
        td.appendChild(btn);
        bar.insertBefore(td, bar.children[1] || null);
      } else {
        body.parentElement.insertBefore(btn, body);   // Gmail changed its toolbar: sit above the text
      }
      s.button = btn;
    }
  }

  function insert(body, html) {
    const s = state(body);
    const block = el('div');
    block.innerHTML = html;
    if (s.block && body.contains(s.block)) {
      s.block.replaceWith(block);
    } else if (s.range && body.contains(s.range.commonAncestorContainer)) {
      s.range.collapse(false);
      s.range.insertNode(block);
    } else {
      body.insertBefore(block, body.firstChild);
    }
    s.block = block;
    if (!block.nextSibling) {                      // somewhere to keep typing after the math
      const after = el('div');
      after.appendChild(el('br'));
      block.after(after);
    }
    body.focus();
    const r = document.createRange();
    r.setStartAfter(block);
    r.collapse(true);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    body.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));  // makes Gmail save the draft
  }

  function close(body) {
    if (!panel) return;
    panel.remove();
    panel = null;
    if (body && body.isConnected) body.focus();
  }

  function open(body) {
    close();
    const s = state(body);
    const editing = !!(s.block && body.contains(s.block));

    panel = el('div', 'gl-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'LaTeX editor');
    const head = el('div', 'gl-head', 'Write with LaTeX');
    head.appendChild(el('span', 'gl-version', `v${chrome.runtime.getManifest().version}`));
    const panes = el('div', 'gl-panes');
    const src = el('textarea', 'gl-src');
    src.spellcheck = false;
    src.setAttribute('aria-label', 'Markdown and LaTeX source');
    src.placeholder = 'Let $x_1, \\ldots, x_n$ be the unknowns.\n\n$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$';
    src.value = s.source;
    const view = el('div', 'gl-view');
    view.setAttribute('aria-label', 'What the recipient sees');
    const foot = el('div', 'gl-foot');
    const status = el('span', 'gl-status');
    const cancel = el('button', 'gl-btn', 'Close');
    const ok = el('button', 'gl-btn gl-primary', editing ? 'Update email' : 'Insert into email');
    cancel.type = ok.type = 'button';
    panes.append(src, view);
    const info = el('button', 'gl-btn', 'Copy mode info');
    info.type = 'button';
    info.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(modeInfo(body)); info.textContent = 'Copied'; }
      catch (e) { info.textContent = 'Copy failed'; }
    });
    foot.append(status, info, cancel, ok);
    panel.append(head, panes, foot);

    let html = '';
    const render = () => {
      s.source = src.value;
      const r = GmailLatex.build(src.value);
      html = r.html;
      view.innerHTML = html;
      const plain = isPlainText(body);
      ok.disabled = plain || !src.value.trim() || r.errors.length > 0;
      status.classList.toggle('gl-bad', plain || r.errors.length > 0);
      status.textContent = plain ? PLAIN : r.errors.length ? r.errors[0] : 'The recipient sees the right side, unless Gmail\'s plain text mode is on (⋮ menu).';
    };
    const done = () => { render(); if (ok.disabled) return; insert(body, html); close(); };
    src.addEventListener('input', render);
    ok.addEventListener('click', done);
    cancel.addEventListener('click', () => close(body));
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(body); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); done(); }
    });
    // Keep Gmail's own shortcuts (including Ctrl+Enter = send) from seeing these keys.
    for (const t of ['keydown', 'keyup', 'keypress']) panel.addEventListener(t, (e) => e.stopPropagation());

    document.body.appendChild(panel);
    render();
    src.focus();
  }

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; addButtons(); }, 200);
  }).observe(document.body, { childList: true, subtree: true });
  addButtons();
})();
