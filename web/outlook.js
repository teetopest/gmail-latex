// Math layout for Outlook.
//
// By default, pasting into Outlook keeps only bold, italics, underline and tables. Font sizes,
// raised text and side-by-side boxes are dropped, which breaks the normal layout. So here
// scripts are real Unicode characters (xⁿ), and anything stacked is a small table. Older
// Outlook for Windows, which draws email with Word, also understands tables.
//
// Fonts and sizes are included as well. With "Keep source formatting" they give real math
// lettering; if Outlook merges the formatting they are dropped and the math still reads correctly.
(function (root) {
  'use strict';
  const { esc, mapVariant } = root.GmailLatex;
  const NB = '\u00a0';
  const table = (from, to) => { const a = [...from], b = [...to], o = {}; a.forEach((c, i) => { o[c] = b[i]; }); return o; };
  const SUP = table('0123456789+−-=()abcdefghijklmnoprstuvwxyzABDEGHIJKLMNOPRTUVWβγδθφχ′″*∗',
    '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᵝᵞᵟᶿᵠᵡ′″**');
  const SUB = table('0123456789+−-=()aehijklmnoprstuvxβγρφχ', '₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦᵧᵨᵩᵪ');
  const REL = new Set([...'=<>≤≥≠≈≡∼≃≅∝∈∉∋⊂⊃⊆⊇→←↔⇒⇐⇔↦≪≫:∣∥⊥⟶⟹⟺⊢⊨']);
  const BIN = new Set([...'+−-±∓×÷⋅∗∘∪∩∧∨⊕⊗∖']);
  const OPEN = new Set([...'([{⟨⌊⌈']), CLOSE = new Set([...')]}⟩⌋⌉']);
  const BIG = new Set([...'∑∏∐⋃⋂⨁⨂⋁⋀']), INT = new Set([...'∫∬∭∮']);
  const ACCENT = { '^': '\u0302', 'ˆ': '\u0302', '~': '\u0303', '˜': '\u0303', 'ˉ': '\u0304', '¯': '\u0304', '‾': '\u0304',
    '˙': '\u0307', '¨': '\u0308', 'ˇ': '\u030c', '⃗': '\u20d7', '→': '\u20d7' };
  const TALL = { '(': '⎛⎜⎝', ')': '⎞⎟⎠', '[': '⎡⎢⎣', ']': '⎤⎥⎦' };

  // A piece is inline text { html, txt } or a stacked block { cell, rows }. kind drives spacing.
  const T = (html, txt, kind = 'ord') => ({ html, txt, kind });
  const plain = (t, kind) => T(esc(t), t, kind);
  const B = (cell, rows, txt, kind = 'ord') => ({ cell, rows, txt, kind });
  const name = (n) => n.localName.toLowerCase();
  const text = (n) => (n.textContent || '').trim();
  const words = (ps) => ps.map((p) => p.txt).join('');
  const tight = (s) => s.replace(/[\s\u00a0]/g, '');
  const convert = (s, map) => { const c = [...tight(s)]; return c.length && c.every((x) => map[x]) ? c.map((x) => map[x]).join('') : null; };
  const atom = (s) => /^[\p{L}\p{N}.\p{M}′]+$/u.test(s) && ([...s.normalize('NFC')].length === 1 || /^[\d.]+$/.test(s));
  const group = (s) => (atom(tight(s)) || /^\([^()]*\)$/.test(s) ? s : `(${s})`);
  const wrap = (ps, a, z) => [plain(a, 'open'), ...ps, plain(z, 'close')];
  const grouped = (ps) => (group(words(ps)) === words(ps) ? ps : wrap(ps, '(', ')'));

  const MATH = 13, SMALL = 9;                        // points
  const font = (html, pt) => (html ? `<span style="font-family:'Times New Roman',Times,serif;font-size:${pt}pt">${html}</span>` : html);
  const TD = 'border:0;padding:0 1px;text-align:center;vertical-align:middle;white-space:nowrap';
  const TABLE = '<table cellspacing="0" cellpadding="0"';
  const STYLE = 'border-collapse:collapse;border:0;width:auto';
  const stack = (lines, bar, gap) => `${TABLE} style="${STYLE}"><tbody>${lines.map((l, i) =>
    `<tr><td align="center" style="${TD}${bar && i === 0 ? ';border-bottom:1px solid #000000' : ''}${gap && i === 0 ? `;padding-bottom:${gap}px` : ''}">${l || NB}</td></tr>`).join('')}</tbody></table>`;

  // Turn pieces into one line. With no blocks it is plain inline text; otherwise a one-row table.
  function line(ps, center, pt = MATH) {
    if (!ps.some((p) => p.cell)) return font(ps.map((p) => p.html).join(''), pt);
    const cells = [];
    for (const p of ps) {
      if (p.cell) cells.push({ h: p.cell, wide: p.kind === 'big' });
      else if (cells.length && cells[cells.length - 1].t) cells[cells.length - 1].h += p.html;
      else cells.push({ h: p.html, t: true });
    }
    return `${TABLE}${center ? ' align="center"' : ''} style="${STYLE}${center ? ';margin:0 auto' : ''}"><tbody><tr>` +
      cells.map((c) => `<td style="${c.wide ? TD.replace('0 1px', '0 3px 0 0') : TD}">${c.t ? font(c.h, pt) : c.h}</td>`).join('') + '</tr></tbody></table>';
  }
  const rowsOf = (ps) => Math.max(1, ...ps.map((p) => p.rows || 1));

  function row(nodes, d) {
    let ps = [];
    let fn = false;
    for (const n of nodes) {
      const t = name(n) === 'mo' ? text(n) : null;
      if (t === '\u2061') { fn = true; continue; }
      if (t === '\u2062' || t === '\u2063') continue;
      const got = layout(n, d);
      if (fn && got.length && got[0].kind !== 'open') ps.push(plain(NB, 'space'));
      if (got.length) fn = false;
      ps.push(...got);
    }
    // Brackets around a matrix are built from pieces, one per row.
    const tall = Math.max(1, ...ps.map((p) => p.matrix || 1));
    if (tall > 1) ps = ps.map((p) => {
      const m = p.fence && TALL[p.txt];
      if (!m) return p;
      const [a, mid, z] = [...m];
      return B(stack([a, ...Array(tall - 2).fill(mid), z].map((x) => font(x, MATH))), tall, p.txt, p.kind);
    });
    // Other brackets grow with what they hold.
    const high = Math.max(1, ...ps.map((p) => (p.cell ? p.rows : 1)));
    if (d && high > 1) ps = ps.map((p) => (p.fence && !p.cell ? B(font(p.html, Math.min(48, 12 * high)), 1, p.txt, p.kind) : p));
    const out = [];
    let prev = null;
    ps.forEach((p, i) => {
      const next = ps.slice(i + 1).some((x) => x.kind !== 'space');
      const operand = prev && !['bin', 'rel', 'open', 'punct'].includes(prev);
      let q = p;
      let kind = p.kind;
      if (!p.cell && !p.set) {
        const pad = (l, r) => ({ ...p, html: l + p.html + r, txt: l + p.txt + r, set: true });
        if (kind === 'rel') q = pad(prev && prev !== 'rel' ? NB : '', next ? NB : '');
        else if (kind === 'bin') { if (operand && next) q = pad(NB, NB); else kind = 'open'; }
        else if (kind === 'punct') q = pad('', next ? NB : '');
        else if (kind === 'big' && next && !['rel', 'bin', 'big'].includes((ps[i + 1] || {}).kind)) q = pad('', NB);
      }
      out.push(q);
      if (kind !== 'space') prev = kind;
    });
    return out;
  }
  const inner = (n, d) => row([...n.children], d);
  const flat = (n) => row([n], false);

  function scripts(base, lo, hi, d) {
    const b = row([base], d);
    const last = b.length ? b[b.length - 1].kind : 'ord';
    const kind = last === 'big' ? 'big' : 'ord';
    const l = lo && words(flat(lo)), h = hi && words(flat(hi));
    const L = lo ? convert(l, SUB) : '', H = hi ? convert(h, SUP) : '';
    if (d && b.length === 1 && b[0].sign && b[0].sign !== 'sum') {      // integral: limits beside a large sign
      return [b[0], B(stack([hi ? line(flat(hi), false, SMALL) : NB, lo ? line(flat(lo), false, SMALL) : NB], false, 9), 2, `${lo ? '_' + group(l) : ''}${hi ? '^' + group(h) : ''}`, 'big')];
    }
    if (L !== null && H !== null) return [...b, plain(L + H, kind)];
    if (d) return [...b, B(stack([hi ? line(flat(hi), false, SMALL) : NB, lo ? line(flat(lo), false, SMALL) : NB]), 2, `${lo ? '_' + group(l) : ''}${hi ? '^' + group(h) : ''}`, kind)];
    return [...b, ...(lo ? [plain(L !== null ? L : '_' + group(l))] : []), ...(hi ? [plain(H !== null ? H : '^' + group(h), kind)] : [])];
  }

  function limits(n, lo, hi, d) {
    const base = n.children[0];
    const mark = text(hi || lo);
    if (n.children.length === 2 && (n.getAttribute('accent') === 'true' || n.getAttribute('accentunder') === 'true' || /^[‾¯ˉ_―]$/.test(mark))) {
      const b = row([base], d);
      if (b.some((p) => p.cell)) return b;
      if (lo) return [T(`<u>${b.map((p) => p.html).join('')}</u>`, words(b))];
      const s = words(b);
      const c = ACCENT[mark];
      // Many fonts have no combining arrow, and losing it changes the math, so draw it where we can.
      if (d && c === '\u20d7') return [B(stack([font('→', SMALL), line(b)]), 2, s + c)];
      if (c && [...s].length === 1) return [T(b[0].html.replace(/(<\/|$)/, c + '$1'), s + c)];
      if (/^[‾¯ˉ_―]$/.test(mark)) { const o = [...s].map((x) => x + '\u0305').join(''); return [T(`<i>${esc(o)}</i>`, o)]; }
    }
    const b = row([base], d);
    if (!d) return scripts(base, lo, hi, false);
    return [B(stack([hi ? line(flat(hi), false, SMALL) : font(NB, SMALL), b.length === 1 && b[0].cell ? b[0].cell : line(b), lo ? line(flat(lo), false, SMALL) : font(NB, SMALL)]), 3, words(b), 'big')];
  }

  function layout(n, d) {
    const c = n.children;
    const v = n.getAttribute('mathvariant') || '';
    switch (name(n)) {
      case 'mi': {
        const t = text(n), one = [...t].length === 1;
        const up = v === 'normal' || (!one && !/italic/.test(v)) || !/\p{L}/u.test(t);
        const m = mapVariant(t, v);
        if (m !== t) return [plain(m)];
        let h = esc(t);
        if (/bold/.test(v)) h = `<b>${h}</b>`;
        if (!up && v !== 'bold') h = `<i>${h}</i>`;
        return [T(h, t, one ? 'ord' : 'func')];
      }
      case 'mn': { const t = mapVariant(text(n), v); return [/bold/.test(v) ? T(`<b>${esc(t)}</b>`, t) : plain(t)]; }
      case 'mo': {
        const t = text(n).replace('-', '−');
        if (!t) return [];
        if (/^[a-zA-Z ]{2,}$/.test(t)) return [plain(t, 'func')];
        const kind = OPEN.has(t) ? 'open' : CLOSE.has(t) ? 'close' : n.getAttribute('fence') === 'true' ? 'ord' : t === ',' || t === ';' ? 'punct'
          : BIN.has(t) ? 'bin' : REL.has(t) ? 'rel' : BIG.has(t) || INT.has(t) ? 'big' : 'ord';
        if (d && kind === 'big') return [{ ...B(font(esc(t), INT.has(t) ? 26 : 20), 2, t, 'big'), sign: INT.has(t) ? 'int' : 'sum' }];
        return [{ ...plain(t, kind), fence: n.getAttribute('fence') === 'true' }];
      }
      case 'mtext': { const t = n.textContent.replace(/ /g, NB); return [plain(t, t.trim() ? 'ord' : 'space')]; }
      case 'mspace': { const w = parseFloat(n.getAttribute('width') || '0'); return w > 0 ? [plain(NB.repeat(Math.max(1, Math.min(8, Math.round(w * 3)))), 'space')] : []; }
      case 'annotation': case 'mphantom': return [];
      case 'semantics': return layout(c[0], d);
      case 'mfrac': {
        const bare = /^0/.test(n.getAttribute('linethickness') || '');
        const a = row([c[0]], d), b = row([c[1]], d);
        if (d) return [B(stack([line(a), line(b)], !bare), rowsOf(a) + rowsOf(b), `${group(words(a))}/${group(words(b))}`)];
        if (bare) return [...a, plain(NB + 'choose' + NB), ...b];
        return [...grouped(a), plain('/'), ...grouped(b)];
      }
      case 'msup': return scripts(c[0], null, c[1], d);
      case 'msub': return scripts(c[0], c[1], null, d);
      case 'msubsup': return scripts(c[0], c[1], c[2], d);
      case 'mover': return limits(n, null, c[1], d);
      case 'munder': return limits(n, c[1], null, d);
      case 'munderover': return limits(n, c[1], c[2], d);
      case 'msqrt': return [plain('√'), ...grouped(inner(n, d))];
      case 'mroot': { const i = words(flat(c[1])); return [plain((convert(i, SUP) || i) + '√'), ...grouped(row([c[0]], d))]; }
      case 'mtable': {
        const rows = [...c].map((r) => [...r.children].map((x) => inner(x, d)));
        if (!d) return [plain(rows.map((r) => r.map(words).join(',' + NB)).join(';' + NB))];
        const al = (n.getAttribute('columnalign') || 'center').split(/\s+/);
        const html = `${TABLE} style="${STYLE}"><tbody>${rows.map((r) => `<tr>${r.map((x, i) => {
          const a = al[Math.min(i, al.length - 1)];
          return `<td align="${a}" style="${TD.replace('center', a).replace('0 1px', a === 'center' ? '0 6px' : a === 'left' && i < r.length - 1 ? '0 14px 0 1px' : '0 1px')}">${line(x) || NB}</td>`;
        }).join('')}</tr>`).join('')}</tbody></table>`;
        return [{ ...B(html, rows.length, words(rows.flat(2))), matrix: rows.length }];
      }
      default: {
        const s = n.getAttribute('displaystyle');
        return inner(n, d && s !== 'false' || name(n) !== 'mstyle' && d);
      }
    }
  }

  function renderMath(tex, display) {
    let mathml;
    try {
      mathml = root.katex.renderToString(tex, { output: 'mathml', displayMode: display, throwOnError: true, strict: 'ignore', trust: false });
    } catch (e) { return root.GmailLatex.renderMath(tex, display); }          // same error message as elsewhere
    const math = new DOMParser().parseFromString(mathml, 'text/html').querySelector('math');
    // Outside display math nothing may be a block: a table would break the sentence.
    const ps = inner(math, display);
    if (!display) return { ok: true, html: font(ps.map((p) => p.html).join(''), MATH) };
    const h = line(ps, true);
    return { ok: true, html: ps.some((p) => p.cell) ? `${h}<div><br></div>` : `<div style="text-align:center;margin:0 0 1em">${h}</div>` };
  }
  root.PostTeXOutlook = { renderMath };
})(globalThis);
