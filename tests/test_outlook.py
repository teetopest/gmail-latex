"""Pastes the Outlook layout into roosterjs, the editor Microsoft publishes and Outlook on the web is based on.
Setup in a scratch folder: npm i roosterjs esbuild; echo "import * as R from 'roosterjs'; window.R=R;" > e.js; npx esbuild e.js --bundle --outfile=b.js
Run: python3 tests/test_outlook.py path/to/b.js [screenshot_dir]"""
import asyncio, pathlib, re, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
app = (ROOT/"web/app.js").read_text()
EX = re.findall(r"String\.raw`(.*?)`", app, re.S)
CASES = {"professor": EX[0], "classmate": EX[1], "team": EX[2],
 "bernoulli": "The Bernoulli equation is\n\n$$\\frac{dy}{dx} + p(x)\\,y = q(x)\\,y^n$$\n\nwhere $n \\neq 0, 1$. Setting $v = y^{1-n}$ makes it linear.",
 "gallery": r"""Inline: $\frac{a+b}{2}$, $x_i^2$, $e^{-x^2}$, $\sqrt{x+1}$, $\bar{y}$, $\vec{v}$, $f'(x)$, $\sin x$, $-3$

$$\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}, \quad \lim_{h \to 0} \frac{\sin h}{h} = 1$$

$$A = \begin{pmatrix} a & b & c \\ d & e & f \\ g & h & i \end{pmatrix}, \quad |x| = \begin{cases} x & \text{if } x \ge 0 \\ -x & \text{otherwise} \end{cases}$$

$$\begin{aligned} \nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \\ \nabla \times \mathbf{B} &= \mu_0 \mathbf{J} \end{aligned}$$

$$\left( \sum_{i=1}^{n} \frac{x_i}{\sigma_i} \right)^2 \le 5, \quad \binom{n}{k} = \frac{n!}{k!(n-k)!}$$"""}
PASTE = """([h,m])=>{const d=document.querySelector('#e');d.innerHTML='';const f={fontFamily:'Arial',fontSize:'12pt'};
 const ed=new R.Editor(d,{initialModel:{blockGroupType:'Document',blocks:[{blockType:'Paragraph',segments:[{segmentType:'SelectionMarker',isSelected:true,format:f}],format:{}}]}});
 R.paste(ed,{types:['text/html'],text:'',image:null,files:[],rawHtml:'<html><body><!--StartFragment-->'+h+'<!--EndFragment--></body></html>',customValues:{}},m);const o=d.innerHTML;ed.dispose();d.innerHTML=o;return d.innerText}"""
res = []
def check(n, ok, d=""):
    res.append(bool(ok)); print(("PASS " if ok else "FAIL ") + n + (f"  [{d}]" if d else ""))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); q = await b.new_page(viewport={"width": 680, "height": 300})
        await q.set_content("<div id=e contenteditable style='outline:0;font:12pt Arial'></div>")
        for f in ("extension/vendor/katex.min.js", "extension/vendor/marked.min.js", "extension/render.js", "web/outlook.js"): await q.add_script_tag(path=ROOT/f)
        await q.add_script_tag(path=sys.argv[1])
        want = {"professor": ["∫", "eˣ"], "classmate": ["x²", "√(25", "±"], "team": ["β̂", "∑", "xᵢ", "x̄", "₎²" if False else ")²"], "bernoulli": ["yⁿ", "y¹⁻ⁿ"], "gallery": ["(a + b)/2", "xᵢ²", "e^(−x²)", "√(x + 1)", "∞", "⎛", "−∞", "f′(x)", "sin\u00a0x"]}
        for mode in ("mergeFormat", "normal"):
            for k, src in CASES.items():
                r = await q.evaluate("t=>GmailLatex.build(t,{math:PostTeXOutlook.renderMath})", src)
                got = (await q.evaluate(PASTE, [r["html"], mode]))
                norm = got.replace("\u00a0", " ")
                miss = [w for w in want[k] if w.replace("\u00a0", " ") not in norm]
                check(f"{mode} {k}", not r["errors"] and not miss, "missing " + str(miss) if miss else "")
                if SHOTS: await q.locator("#e").screenshot(path=SHOTS/f"ol-{mode}-{k}.png")
        await b.close()
    print(f"\n{sum(res)}/{len(res)} checks passed"); sys.exit(0 if all(res) else 1)
asyncio.run(main())
