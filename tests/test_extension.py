"""Loads the real extension in Chromium against a stand-in Gmail page.

The stand-in uses Gmail's address, compose markup and Trusted Types policy. After
inserting, every style Gmail does not list as supported is an error, because it
would be dropped from the sent message.
Run: python3 tests/test_extension.py [screenshot_dir]
"""
import asyncio, pathlib, re, sys, tempfile
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
PAGE = """<!doctype html><body style="font-family:Arial;background:#f6f8fc"><script>window.sent=0;
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))window.sent++;});
window.inputs=0;document.addEventListener('input',e=>{if(e.target.id==='b')window.inputs++;});</script>
<div role="dialog" style="width:640px;margin:20px;background:#fff;padding:12px;border-radius:8px">
<div id="b" contenteditable="true" role="textbox" g_editable="true" style="min-height:330px;font:14px/1.5 Arial;outline:0"><div>Hi Ada,</div><div id="caret"><br></div><div id="sig">-- <br>Signature</div></div>
<input type="hidden" name="subject" value="secret plans"><input type="hidden" name="ishtml" value="1"><table><tbody><tr class="btC"><td><button>Send</button></td><td>A</td></tr></tbody></table></div></body>"""
SRC = r"""# Test

Energy: $E = mc^2$.

$$\int_0^1 x^2\,dx = \tfrac{1}{3}$$

$x_1,\ldots , x_n$

you can now find $x_1$ by annihilating the rest of the unknowns $x_n$

Sum: $$\sum_{k=1}^{n} k = \frac{n(n+1)}{2}$$"""
GALLERY = r"""Root: $x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$ and $\sqrt[3]{x+1}$, also $f'(x)$, $x_i^2$, $\hat{x} + \bar{y} + \vec{v}$

$$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}, \qquad \lim_{h \to 0} \frac{\sin h}{h} = 1$$

$$A = \begin{pmatrix} a_{11} & a_{12} \\ a_{21} & a_{22} \end{pmatrix}, \quad |x| = \begin{cases} x & \text{if } x \ge 0 \\ -x & \text{otherwise} \end{cases}$$

$$\begin{aligned} \nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \\ \nabla \times \mathbf{B} &= \mu_0 \mathbf{J} \end{aligned}$$

$$\left( \sum_{i=1}^{n} \frac{x_i}{\sigma_i} \right)^2 \le \int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}, \quad \forall x \in \mathbb{R}$$

$$\binom{n}{k} = \frac{n!}{k!(n-k)!}, \quad \prod_{p} \frac{1}{1-p^{-s}}, \quad \log x \ln y$$

Accents: $\bar{y}, \vec{v}, \dot{x}, \tilde{y}, \overline{AB}, \overrightarrow{AB}, \widehat{AB}, f'', \underline{x}$

$$\underbrace{a+b}_{n} + \overbrace{c+d}^{m} + \oint_C \mathbf{F}\cdot d\mathbf{r}, \quad \{x \mid x \notin \mathcal{L}\}$$"""
UNSUPPORTED = {"position", "top", "left", "right", "bottom", "transform", "flex", "grid"}
results = []

def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))

async def main():
    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(tempfile.mkdtemp(), headless=True, channel="chromium",
            viewport={"width": 1100, "height": 820},
            args=[f"--disable-extensions-except={ROOT/'extension'}", f"--load-extension={ROOT/'extension'}"])
        async def gmail(route):
            await route.fulfill(status=200, content_type="text/html; charset=utf-8", body=PAGE,
                headers={"Content-Security-Policy": "require-trusted-types-for 'script'; script-src 'unsafe-inline'"})
        await ctx.route("https://mail.google.com/**", gmail)
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        await page.goto("https://mail.google.com/mail/u/0/")
        await page.wait_for_selector(".gl-open", timeout=5000)
        check("one button, in the compose toolbar", await page.locator("tr.btC .gl-open").count() == 1)

        await page.click("#caret")
        await page.click(".gl-open")
        await page.locator(".gl-src").press_sequentially("Energy: $E = mc^2$", delay=5)
        view = page.locator(".gl-view")
        check("preview renders while typing", await view.locator("sup").count() == 1, await view.inner_text())
        await page.fill(".gl-src", r"broken $\frac{1}{$")
        check("bad LaTeX blocks insert and explains why", await page.locator(".gl-primary").is_disabled() and await page.locator(".gl-bad").count() == 1)
        await page.fill(".gl-src", "It costs $5 and $10. <img src=x onerror=alert(1)> [a](javascript:alert(1)) `$x$`")
        check("prices, raw HTML and script links stay plain text", await view.locator("img, a, sup, span").count() == 0, await view.inner_text())

        await page.fill(".gl-src", SRC)
        if SHOTS: await page.screenshot(path=SHOTS / "editor.png")
        shown = await view.inner_html()
        await page.keyboard.press("Control+Enter")
        body = page.locator("#b")
        check("Ctrl+Enter inserts, does not send", await page.evaluate("window.sent") == 0 and await page.locator(".gl-panel").count() == 0)
        order = await page.evaluate("""() => { const t=document.querySelector('#b').innerText; return [t.indexOf('Hi Ada'), t.indexOf('Energy'), t.indexOf('Signature')]; }""")
        check("inserted at the caret, above the signature", order[0] < order[1] < order[2] and order[0] >= 0, str(order))
        check("draft matches the preview", shown in await body.inner_html())
        check("Gmail is told the draft changed", await page.evaluate("window.inputs") >= 1)

        # What a recipient gets: serialised, reparsed, in a page with no stylesheet.
        async def audit(html, label):
            check(f"{label}: no images, classes or style blocks", not re.search(r"<img|<style|class=|<svg|<math", html))
            props = {d.split(":")[0].strip() for s in re.findall(r'style="([^"]*)"', html) for d in s.split(";") if d.strip()}
            check(f"{label}: only styles Gmail supports", not props & UNSUPPORTED and not re.search(r"margin[^;\"]*:\s*-", html), ", ".join(sorted(props)))
            r = await ctx.new_page()
            await r.set_content(f'<body style="font:14px/1.5 Arial;margin:16px;width:620px">{html}</body>')
            again = await r.evaluate("document.body.innerHTML")
            check(f"{label}: structure survives reparsing", again == html)
            return r
        r = await audit(await body.inner_html(), "sent message")
        if SHOTS: await r.screenshot(path=SHOTS / "received.png", full_page=True)

        await page.click(".gl-open")
        check("source is kept for editing", await page.input_value(".gl-src") == SRC)
        await page.fill(".gl-src", SRC.replace("Energy", "Mass"))
        await page.click(".gl-primary")
        t = await body.inner_text()
        check("update replaces instead of duplicating", "Energy" not in t and t.count("Mass") == 1)

        await page.evaluate("document.querySelector('[name=ishtml]').value='0'")
        await page.click(".gl-open")
        check("plain text draft: insert is blocked with a reason", await page.locator(".gl-primary").is_disabled() and "Plain text mode" in await page.locator(".gl-bad").inner_text())
        await page.get_by_role("button", name="Close", exact=True).click()
        await page.wait_for_selector(".gl-notice")
        check("plain text turned on after inserting: warned in the draft", "Plain text mode is on" in await page.locator(".gl-notice").inner_text())
        check("the warning is not part of the message", await body.locator(".gl-notice").count() == 0)
        await page.evaluate("document.querySelector('[name=ishtml]').value='1'")
        await page.wait_for_timeout(1000)
        check("warning clears if the math is intact", await page.locator(".gl-notice").count() == 0)
        await page.evaluate("document.querySelector('[name=ishtml]').value='0'")
        await page.wait_for_selector(".gl-notice")
        await page.evaluate("const b=document.querySelector('#b'); b.textContent=b.innerText; document.querySelector('[name=ishtml]').value='1'")
        await page.wait_for_timeout(1000)
        check("flattened math still warns after switching back", "insert it again" in await page.locator(".gl-notice").inner_text())
        await page.click(".gl-open")
        await page.click(".gl-primary")
        await page.wait_for_timeout(1000)
        check("inserting again clears the warning", await page.locator(".gl-notice").count() == 0 and await body.locator("sup").count() > 0)

        await page.click(".gl-open")
        await page.fill(".gl-src", GALLERY)
        check("gallery has no LaTeX errors", await page.locator(".gl-bad").count() == 0, await page.locator(".gl-status").inner_text())
        r = await audit(await view.inner_html(), "gallery")
        await r.set_viewport_size({"width": 700, "height": 800})
        if SHOTS: await r.screenshot(path=SHOTS / "gallery.png", full_page=True)
        # Every accent must be visible: a dropped one silently changes the math.
        for tex, ok in {r"\bar{y}": "border-top", r"\vec{v}": "→", r"\tilde{y}": "y\u0303", r"\hat{x}": "x\u0302", "f'": "′"}.items():
            await page.fill(".gl-src", f"${tex}$")
            h = await view.inner_html()
            check(f"{tex} keeps its mark and valid markup", ok in h and 'style="font-style:italic"' in h)
        check("no errors in the page", not errs, "; ".join(errs)[:300])
        await ctx.close()
    print(f"\n{sum(results)}/{len(results)} checks passed")
    sys.exit(0 if all(results) else 1)

asyncio.run(main())
