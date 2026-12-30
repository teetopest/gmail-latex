// Markdown + LaTeX -> HTML that survives Gmail.
//
// KaTeX's HTML output needs `position`, web fonts and a stylesheet, none of which
// Gmail keeps. So KaTeX is used only as the parser (LaTeX -> MathML), and the MathML
// is laid out here as real text, using inline styles from Gmail's supported list.
(function (root) {
  'use strict';

  // Times first: the math fonts have heavier strokes and look bold on phones, above all in
  // dark mode. They stay as fallbacks for symbols Times lacks.
  const MATH_FONT = "'Times New Roman',Times,'STIX Two Math','Cambria Math',serif";
  const NB = '\u00a0', THIN = '\u2009', MED = '\u2005';

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const span = (style, html) => `<span style="${style}">${html}</span>`;

  // A laid-out piece: html, approximate height in em, and its role for spacing.
  const box = (html, h = 1, kind = 'ord') => ({ html, h, kind });

  const RELATIONS = new Set([...'=<>≤≥≠≈≡∼≃≅∝∈∉∋⊂⊃⊆⊇⊊⊋→←↔⇒⇐⇔↦⟶⟵⟹⟸⟺⟼≪≫≺≻⪯⪰⊢⊨∣∥⊥:≐≔↪↠⇌∴∵']);
  const BINARIES = new Set([...'+−-±∓×÷⋅∗∘∙∪∩∧∨⊕⊗⊖⊙∖⊎⋆⊔⊓']);
  const OPEN = new Set([...'([{⟨⌊⌈']);
  const CLOSE = new Set([...')]}⟩⌋⌉']);
  const BIG = new Set([...'∑∏∐⋃⋂⨁⨂⨀⋁⋀⨆⨄']);
  const INTEGRAL = new Set([...'∫∬∭∮∯∰']);

  const VARIANTS = {
    'double-struck': { A: 0x1d538, a: 0x1d552, d: 0x1d7d8, x: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' } },
    script: { A: 0x1d49c, a: 0x1d4b6, x: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' } },
    fraktur: { A: 0x1d504, a: 0x1d51e, x: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' } },
  };
  function mapVariant(text, variant) {
    const v = VARIANTS[variant];
    if (!v) return text;
    return [...text].map((c) => {
      if (v.x[c]) return v.x[c];
      if (c >= 'A' && c <= 'Z') return String.fromCodePoint(v.A + c.charCodeAt(0) - 65);
      if (c >= 'a' && c <= 'z') return String.fromCodePoint(v.a + c.charCodeAt(0) - 97);
      if (v.d && c >= '0' && c <= '9') return String.fromCodePoint(v.d + c.charCodeAt(0) - 48);
      return c;
    }).join('');
  }

  const COMBINING = { '^': '\u0302', 'ˆ': '\u0302', '~': '\u0303', '˜': '\u0303', 'ˉ': '\u0304', '¯': '\u0304',
    '˙': '\u0307', '¨': '\u0308', 'ˇ': '\u030c', '´': '\u0301', 'ˊ': '\u0301', '`': '\u0300', 'ˋ': '\u0300', '˘': '\u0306', '⃗': '\u20d7' };

  const text = (n) => (n.textContent || '').trim();
  const kids = (n) => [...n.children];
  const name = (n) => n.localName.toLowerCase();

  // Rows wrapped around a single child say nothing about layout, so look through them.
  function core(n) {
    while (n && (name(n) === 'mrow' || name(n) === 'mstyle' || name(n) === 'mpadded') && n.children.length === 1) n = n.children[0];
    return n;
  }
  const opChar = (n) => { const c = core(n); return c && name(c) === 'mo' ? text(c) : ''; };

  // Vertically stacked lines, centred on the math axis.
  function stack(lines, h) {
    return box(span('display:inline-block;vertical-align:middle;text-align:center;white-space:nowrap;line-height:1.15',
      lines.map((l) => `<span style="display:block;${l.style || ''}">${l.html}</span>`).join('')), h);
  }
  const small = (b) => ({ html: b.html, style: 'font-size:0.7em' });
  const blank = { html: NB, style: 'font-size:0.7em' };

  function row(nodes, ctx) {
    const items = [];
    for (const n of nodes) {
      const t = name(n) === 'mo' ? text(n) : null;
      if (t === '\u2061') {                       // "apply function": thin space unless a bracket follows
        items.push({ fn: true });
        continue;
      }
      if (t === '\u2062' || t === '\u2063') continue;
      items.push(layout(n, ctx));
    }
    const boxes = items.filter((b) => !b.fn);
    const h = Math.max(1, ...boxes.filter((b) => b.kind !== 'open' && b.kind !== 'close' && b.kind !== 'fence').map((b) => b.h));
    let out = '';
    let prev = null;                              // kind of the previous visible item
    let pendingFn = false;
    items.forEach((b, i) => {
      if (b.fn) { pendingFn = true; return; }
      const hasNext = items.slice(i + 1).some((x) => !x.fn);
      const operand = prev && !['bin', 'rel', 'open', 'punct', 'bigop'].includes(prev);
      let html = b.html;
      if (b.stretch && h > 1.4) {
        html = span(`font-size:${Math.min(h, 6).toFixed(2)}em;line-height:1;vertical-align:middle;font-weight:normal`, b.html);
      }
      if (pendingFn && b.kind !== 'open' && b.kind !== 'rel' && b.kind !== 'bin') out += THIN;
      pendingFn = false;
      let kind = b.kind;
      if (kind === 'rel' && prev && hasNext) out += (ctx.script || prev === 'rel' ? '' : NB) + html + (ctx.script ? '' : ' ');
      else if (kind === 'bin' && operand && hasNext) out += ctx.script ? html : MED + html + MED;
      else if (kind === 'bin') { out += html; kind = 'open'; }   // unary sign: no space after it
      else if (kind === 'punct') out += html + (hasNext ? (ctx.script ? '' : ' ') : '');
      else if (kind === 'bigop') out += (operand ? THIN : '') + html + THIN;
      else if (kind === 'func') out += (operand ? THIN : '') + html;
      else if (kind === 'open' && />f<\/span>$/.test(out)) out += '\u200a' + html;   // italic f leans into the bracket
      else out += html;
      if (kind !== 'space') prev = kind;
    });
    return box(out, h, boxes.length === 1 ? boxes[0].kind : 'ord');
  }

  const inner = (n, ctx) => row(kids(n), ctx);
  const script = (n, ctx) => layout(n, { ...ctx, display: false, script: true });
  const sup = (b) => `<sup style="font-size:0.7em;line-height:0;vertical-align:super">${b.html}</sup>`;
  const sub = (b) => `<sub style="font-size:0.7em;line-height:0;vertical-align:sub">${b.html}</sub>`;

  // Superscript and subscript on the same base, one above the other.
  function bothScripts(lo, hi, gap, lean = 0) {      // lean: shift the upper one right, clear of an integral's hook
    return span('display:inline-block;vertical-align:middle;text-align:left;white-space:nowrap;line-height:1',
      `<span style="display:block;font-size:0.7em;padding-bottom:${gap}em${lean ? `;padding-left:${lean}em` : ''}">${hi ? hi.html : NB}</span>` +
      `<span style="display:block;font-size:0.7em">${lo ? lo.html : NB}</span>`);
  }

  function scripts(baseNode, lo, hi, ctx) {
    const op = opChar(baseNode);
    // Primes are already raised in the font; shrinking them again makes them vanish.
    if (hi && !lo && /^[\u2032\u2033\u2034]+$/.test(text(hi))) {
      const b = layout(baseNode, ctx);
      return box(b.html + text(hi), b.h, b.kind);
    }
    const l = lo && script(lo, ctx);
    const s = hi && script(hi, ctx);
    if (INTEGRAL.has(op)) {
      const base = layout(baseNode, ctx);
      return box(base.html + bothScripts(l, s, ctx.display ? 1.1 : 0.4, 0.3), ctx.display ? 2.2 : 1.5, 'bigop');
    }
    const b = layout(baseNode, ctx);
    // A tall base (a bracketed fraction or matrix) needs its scripts at the corners.
    if (b.h > 1.8 || (l && s)) {
      const gap = b.h > 1.8 ? Math.max(0.2, (b.h - 1.4) / 0.7) : 0.15;
      if (l && s) return box(b.html + bothScripts(l, s, gap), Math.max(b.h, 1.4), b.kind);
      return box(b.html + bothScripts(l, s, gap), b.h, b.kind);
    }
    return box(b.html + (l ? sub(l) : '') + (s ? sup(s) : ''), Math.max(b.h, 1.2), b.kind);
  }

  function limits(n, under, over, ctx) {
    const baseNode = n.children[0];
    const mark = over && !under ? opChar(over) : '';
    const b = layout(baseNode, ctx);
    const isBar = /^[\u203e\u00af\u02c9\u2015_]$/.test(mark);
    // One Latin letter: the accent is a combining character, so it stays attached to the letter.
    // Fonts often misplace it on Greek and other letters, so those get it drawn above, below.
    // Bars are drawn as a border instead, since many fonts draw a combining bar faintly.
    if (!isBar && mark !== '\u20d7' && COMBINING[mark] && /^[A-Za-z]$/.test(text(baseNode))) {
      const at = b.html.search(/(<\/|$)/);
      return box(b.html.slice(0, at) + COMBINING[mark] + b.html.slice(at), 1.2);
    }
    if (isBar) return box(span('border-top:1px solid;padding-top:1px', b.html), b.h + 0.1);
    if (under && !over && /^[‾_―]$/.test(opChar(under))) return box(span('border-bottom:1px solid', b.html), b.h + 0.1);
    if (mark && n.getAttribute('accent') === 'true') {
      // Arrows and wide accents: drawn above. An inline-block sits on its last line's
      // baseline, so the letters stay level with the surrounding text.
      const glyph = mark === '\u20d7' ? '→' : mark;
      return box(span('display:inline-block;text-align:center;white-space:nowrap;line-height:1',
        `<span style="display:block;font-size:0.7em;line-height:0.6">${esc(glyph)}</span><span style="display:block">${b.html}</span>`), b.h + 0.4);
    }
    const u = under && script(under, ctx);
    const o = over && script(over, ctx);
    // Keep the base on the axis by balancing a lone limit with a blank line.
    const r = stack([o ? small(o) : blank, { html: b.html }, u ? small(u) : blank], b.h + 1.6);
    r.kind = b.kind === 'func' ? 'bigop' : b.kind;
    return r;
  }

  function fraction(n, ctx) {
    const [a, b] = kids(n);
    const c = { ...ctx, display: false };
    const num = layout(a, c), den = layout(b, c);
    const noBar = /^0/.test(n.getAttribute('linethickness') || '');
    const size = ctx.display ? 1 : 0.75;
    return box(span(`display:inline-block;vertical-align:middle;text-align:center;white-space:nowrap;line-height:1.2;font-size:${size}em;margin:0 0.12em`,
      `<span style="display:block;padding:0 0.2em 0.1em;${noBar ? '' : 'border-bottom:1px solid'}">${num.html}</span>` +
      `<span style="display:block;padding:0.1em 0.2em 0">${den.html}</span>`), (num.h + den.h) * 1.15 * size);
  }

  function table(n, ctx) {
    const aligns = (n.getAttribute('columnalign') || 'center').split(/\s+/);
    const cell = { ...ctx, display: /true/.test(n.getAttribute('displaystyle') || '') };
    let h = 0;
    const rows = kids(n).map((tr) => {
      let rh = 1;
      const tds = kids(tr).map((td, i) => {
        const b = inner(td, cell);
        rh = Math.max(rh, b.h);
        const al = aligns[Math.min(i, aligns.length - 1)];
        const pad = al === 'left' ? '0.1em 0.5em 0.1em 0.1em' : al === 'right' ? '0.1em 0.1em 0.1em 0.5em' : '0.1em 0.4em';
        return `<td style="text-align:${al};vertical-align:middle;padding:${pad};white-space:nowrap;border:0">${b.html || NB}</td>`;
      }).join('');
      h += rh * 1.35;
      return `<tr>${tds}</tr>`;
    }).join('');
    return box('<table cellspacing="0" cellpadding="0" style="display:inline-table;vertical-align:middle;border-collapse:collapse;' +
      `font:inherit;color:inherit;line-height:1.2;width:auto"><tbody>${rows}</tbody></table>`, h);
  }

  function operator(n, ctx) {
    const t = text(n);
    if (!t) return box('', 1, 'space');
    if (BIG.has(t)) return box(span(`font-size:${ctx.display ? 1.6 : 1.2}em;line-height:1;vertical-align:middle`, t), ctx.display ? 1.6 : 1.2, 'bigop');
    if (INTEGRAL.has(t)) return box(span(`font-size:${ctx.display ? 2.1 : 1.4}em;line-height:1;vertical-align:middle;font-style:normal`, t), ctx.display ? 2.1 : 1.4, 'bigop');
    if (/^[a-zA-Z ]{2,}$/.test(t)) return box(esc(t), 1, 'func');
    const fence = n.getAttribute('fence') === 'true';
    const noStretch = n.getAttribute('stretchy') === 'false';
    let kind = 'ord';
    if (OPEN.has(t)) kind = 'open';
    else if (CLOSE.has(t)) kind = 'close';
    else if (fence) kind = 'fence';
    else if (t === ',' || t === ';') kind = 'punct';
    else if (BINARIES.has(t)) kind = 'bin';
    else if (RELATIONS.has(t)) kind = 'rel';
    const b = box(esc(t === '-' ? '−' : t), 1, kind);
    b.stretch = fence && !noStretch;
    const forced = parseFloat(n.getAttribute('minsize'));
    if (forced > 1) b.html = span(`font-size:${forced}em;line-height:1;vertical-align:middle`, b.html);
    return b;
  }

  function space(n) {
    const w = parseFloat(n.getAttribute('width') || '0');
    if (!(w > 0)) return box('', 1, 'space');
    const s = w < 0.2 ? THIN : w < 0.35 ? MED : w < 0.8 ? NB + NB : NB.repeat(Math.min(12, Math.round(w * 4)));
    return box(s, 1, 'space');
  }

  function identifier(n) {
    const t = text(n);
    const v = n.getAttribute('mathvariant') || '';
    const mapped = esc(mapVariant(t, v));
    const single = [...t].length === 1;
    const upright = v === 'normal' || VARIANTS[v] || v === 'bold' || (!single && !/italic/.test(v)) || !/\p{L}/u.test(t);
    let style = upright ? '' : 'font-style:italic';
    if (/bold/.test(v)) style += (style ? ';' : '') + 'font-weight:bold';
    return box(style ? span(style, mapped) : mapped, 1, !single && upright && !VARIANTS[v] ? 'func' : 'ord');
  }

  function layout(n, ctx) {
    const c = n.children;
    switch (name(n)) {
      case 'mi': return identifier(n);
      case 'mn': {
        const v = n.getAttribute('mathvariant') || '';
        const t = esc(mapVariant(text(n), v));
        return box(/bold/.test(v) ? span('font-weight:bold', t) : t);
      }
      case 'mo': return operator(n, ctx);
      case 'mtext': {
        const t = esc(n.textContent).replace(/ /g, NB);
        const v = n.getAttribute('mathvariant') || '';
        const st = [/bold/.test(v) && 'font-weight:bold', /italic/.test(v) && 'font-style:italic'].filter(Boolean).join(';');
        return box(st ? span(st, t) : t, 1, n.textContent.trim() ? 'ord' : 'space');
      }
      case 'mspace': return space(n);
      case 'annotation': return box('', 1, 'space');
      case 'semantics': return layout(c[0], ctx);
      case 'mstyle': {
        const d = n.getAttribute('displaystyle');
        const next = { ...ctx, display: d === null ? ctx.display : d === 'true' };
        const b = inner(n, next);
        const color = n.getAttribute('mathcolor');
        if (color && /^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(color)) b.html = span(`color:${color}`, b.html);
        return b;
      }
      case 'mfrac': return fraction(n, ctx);
      case 'msup': return scripts(c[0], null, c[1], ctx);
      case 'msub': return scripts(c[0], c[1], null, ctx);
      case 'msubsup': return scripts(c[0], c[1], c[2], ctx);
      case 'mover': return limits(n, null, c[1], ctx);
      case 'munder': return limits(n, c[1], null, ctx);
      case 'munderover': return limits(n, c[1], c[2], ctx);
      case 'msqrt':
      case 'mroot': {
        const isRoot = name(n) === 'mroot';
        const b = isRoot ? layout(c[0], ctx) : inner(n, ctx);
        const idx = isRoot ? `<sup style="font-size:0.6em;line-height:0;vertical-align:super">${script(c[1], ctx).html}</sup>` : '';
        const tall = b.h > 1.4;
        const sign = tall ? span(`font-size:${Math.min(b.h, 5).toFixed(2)}em;line-height:1;vertical-align:middle`, '√') : '√';
        const body = tall
          ? span('display:inline-block;vertical-align:middle;border-top:1px solid;padding:1px 0.1em 0', b.html)
          : span('border-top:1px solid;padding:0 0.1em', b.html);
        return box(span('white-space:nowrap', idx + sign + body), b.h + 0.2);
      }
      case 'mtable': return table(n, ctx);
      case 'menclose': {
        const b = inner(n, ctx);
        const k = n.getAttribute('notation') || '';
        if (/box/.test(k)) return box(span('display:inline-block;vertical-align:middle;border:1px solid;padding:0.2em 0.4em', b.html), b.h + 0.4, 'ord');
        if (/strike/.test(k)) return box(span('text-decoration:line-through', b.html), b.h);
        return b;
      }
      case 'mphantom': return box('', 1, 'space');
      default: return inner(n, ctx);
    }
  }

  function renderMath(tex, display) {
    let mathml;
    try {
      mathml = root.katex.renderToString(tex, { output: 'mathml', displayMode: display, throwOnError: true, strict: 'ignore', trust: false });
    } catch (e) {
      const d = display ? '$$' : '$';
      return { ok: false, error: String(e.message || e).replace(/^KaTeX parse error:\s*/, ''),
        html: `<span data-gl-error="1" style="color:#c5221f">${esc(d + tex + d)}</span>` };
    }
    const doc = new DOMParser().parseFromString(mathml, 'text/html');
    const b = inner(doc.querySelector('math'), { display, script: false });
    const font = `font-family:${MATH_FONT};font-size:1.1em;line-height:1.3`;
    const html = display
      ? `<div style="${font};text-align:center;margin:0.8em 0">${b.html}</div>`
      : `<span style="${font}">${b.html}</span>`;
    return { ok: true, html };
  }

  // options.math replaces the math layout, for email services that need a different one.
  function build(source, options = {}) {
    const draw = options.math || renderMath;
    const errors = [];
    const math = (tex, display) => {
      const r = draw(tex.trim(), display);
      if (!r.ok) errors.push(r.error);
      return r.html;
    };
    const md = new root.marked.Marked({ gfm: true, breaks: true });
    md.use({
      extensions: [
        {
          name: 'mathBlock', level: 'block',
          start: (s) => { const i = s.indexOf('\n$$'); return i < 0 ? undefined : i + 1; },
          tokenizer(s) {
            const m = /^\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/.exec(s);
            return m ? { type: 'mathBlock', raw: m[0], tex: m[1] } : undefined;
          },
          renderer: (t) => math(t.tex, true),
        },
        {
          name: 'mathInline', level: 'inline',
          start: (s) => { const i = s.indexOf('$'); return i < 0 ? undefined : i; },
          tokenizer(s) {
            let m = /^\$\$([\s\S]+?)\$\$/.exec(s);
            if (m) return { type: 'mathInline', raw: m[0], tex: m[1], display: true };
            // "$5 and $10" is money, not math: no space inside the dollars, no digit after.
            m = /^\$(?!\s)((?:\\[\s\S]|[^$\\\n`])+?)\$(?!\d)/.exec(s);
            if (m && !/\s$/.test(m[1])) return { type: 'mathInline', raw: m[0], tex: m[1], display: false };
            return undefined;
          },
          renderer: (t) => math(t.tex, t.display),
        },
      ],
      renderer: {
        // <div>, because display math and matrices may not sit inside a <p>.
        paragraph: (t) => `<div style="margin:0 0 1em">${t}</div>`,
        html: (t) => esc(t),
        image: (href, title, alt) => esc(alt || ''),
        link(href, title, t) {
          return /^(https?:|mailto:)/i.test(href || '') ? `<a href="${esc(href)}">${t}</a>` : t;
        },
      },
    });
    return { html: md.parse(source), errors };
  }

  root.GmailLatex = { build, renderMath, mapVariant, esc };
})(globalThis);
