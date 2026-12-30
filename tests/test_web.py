"""Tests PostTeX Web: rendering, real copy and paste, saved drafts and phone layout.
Run: python3 tests/test_web.py [screenshot_dir] [chromium|firefox|webkit]"""
import asyncio, functools, http.server, pathlib, sys, threading
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
ENGINE = sys.argv[2] if len(sys.argv) > 2 else "chromium"
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://localhost:{srv.server_port}/"
MATH = r"""Sum: $x_1 + y^2$

$$\sum_{k=1}^{n} k = \frac{n(n+1)}{2}$$

$$A = \begin{pmatrix} a & b \\ c & d \end{pmatrix}$$"""
res = []
def check(n, ok, d=""):
    res.append(bool(ok)); print(("PASS " if ok else "FAIL ") + n + (f"  [{d}]" if d else ""))
async def main():
    async with async_playwright() as p:
        b = await getattr(p, ENGINE).launch()
        c = await b.new_context(viewport={"width": 1240, "height": 900})
        q = await c.new_page(); errs = []; out = []
        q.on("pageerror", lambda e: errs.append(str(e)))
        q.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        q.on("request", lambda r: out.append(r.url) if not r.url.startswith((URL, "data:")) else None)
        await q.goto(URL)
        check("example is rendered on arrival", await q.locator("#view sup").count() >= 1)
        if SHOTS: await q.screenshot(path=SHOTS/"web-desktop.png", full_page=True)
        check("tile equations are drawn", await q.locator("[data-math] sup").count() >= 3)
        for i in range(3):
            await q.locator("#try button").nth(i).click()
            check(f"example {i+1} renders without errors", await q.locator("#status.bad").count() == 0 and ["∫", "√", "∑"][i] in await q.inner_text("#view"))
            if SHOTS and i == 2: await q.locator("#write").screenshot(path=SHOTS/"web-example3.png")
            if SHOTS and i == 0: await q.locator("#write").screenshot(path=SHOTS/"web-example1.png")
        await q.locator("#try button").nth(0).click(); await q.locator(".pick label").nth(1).click()
        if SHOTS: await q.locator("#write").screenshot(path=SHOTS/"web-outlook.png")
        h = await q.inner_html("#view")
        check("Outlook layout uses no styling that Outlook drops", "∫" in h and "<table" in h and "inline-block" not in h and "<sup" not in h)
        check("button names the chosen app", await q.inner_text("#copy") == "Copy for Outlook")
        await q.reload()
        check("Outlook choice is remembered", await q.locator("input[value=outlook]").is_checked())
        await q.locator(".pick label").nth(0).click()
        await q.fill("#src", MATH)
        sent = await q.locator("#view").inner_html()
        await q.click("#copy")
        check("says it copied", "Copied" in await q.inner_text("#status"))
        m = await c.new_page()
        await m.set_content('<div id=e contenteditable style="font:14px Arial;width:600px;min-height:80px;outline:0"></div>')
        await m.evaluate("document.querySelector('#e').addEventListener('paste',e=>{window.h=e.clipboardData.getData('text/html');window.t=e.clipboardData.getData('text/plain')})")
        await m.click("#e"); await m.keyboard.press("ControlOrMeta+v"); await m.wait_for_timeout(400)
        raw = await m.evaluate("window.h || ''"); got = await m.inner_html("#e")
        check("clipboard holds exactly what was previewed", await q.evaluate("""([a,b])=>{const d=h=>{const x=document.createElement('div');x.innerHTML=h;x.querySelectorAll('*').forEach(e=>{if(e.style.color==='rgb(0, 0, 0)')e.style.color=''});return x.textContent};return d(a)===d(b).trim()||d(a).trim()===d(b).trim()}""", [sent, raw]), f"{len(raw)} chars")
        check("plain paste gives the LaTeX source", (await m.evaluate("window.t") or "").strip().replace("\r","") == MATH)
        check("pasted math keeps fraction, limits, scripts and matrix", all(k in got for k in ("border-bottom", "inline-block", "<sup", "<sub", "<table")))
        check("pasted text is black with no background", set(__import__("re").findall(r"(?<![-\w])color: ?([^;\"]+)", got)) <= {"rgb(0, 0, 0)", "#000000"} and "background" not in got)
        if SHOTS: await m.screenshot(path=SHOTS/f"web-pasted-{ENGINE}.png", clip={"x":0,"y":0,"width":620,"height":260})
        await q.fill("#src", r"$\frac{1}{$")
        check("bad LaTeX blocks copying and says why", await q.is_disabled("#copy") and await q.locator("#status.bad").count() == 1)
        await q.fill("#src", ""); await q.click('#keys [aria-label="Inline math"]'); await q.click('#keys [aria-label="Fraction"]'); await q.keyboard.type("a")
        check("symbol buttons put the cursor in the right place", await q.input_value("#src") == r"$\frac{a}{}$", await q.input_value("#src"))
        await q.fill("#src", "Saved $x^2$"); await q.reload()
        check("draft survives a reload", await q.input_value("#src") == "Saved $x^2$")
        q.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await q.click("#clear"); await q.reload()
        check("clear deletes the draft", await q.input_value("#src") == "")
        check("nothing is sent to other sites", not out, str(out[:2]))
        check("no page errors", not errs, "; ".join(errs)[:200])
        # Every way of copying, from a dark page, must paste without this page's colors.
        k = await b.new_context(color_scheme="dark"); f = await k.new_page(); await f.goto(URL)
        PICK = "s=>{document.activeElement.blur();const r=document.createRange();r.selectNodeContents(document.querySelector(s));const t=getSelection();t.removeAllRanges();t.addRange(r)}"
        for way, target in (("button", None), ("preview selected by hand", "#view"), ("one equation", "#view sup"), ("select all", "body")):
            if target: await f.evaluate(PICK, target); await f.keyboard.press("ControlOrMeta+c")
            else: await f.click("#copy")
            g = await k.new_page(); await g.set_content('<div id=e contenteditable style="color:#222"></div>')
            await g.click("#e"); await g.keyboard.press("ControlOrMeta+v"); await g.wait_for_timeout(300)
            h = await g.inner_html("#e"); t = await g.inner_text("#e")
            # As if a dark-mode browser fills in white wherever no color was given.
            await g.set_content("<body style='color:#fff'>" + h)
            seen = await g.evaluate("(()=>{const w=document.createTreeWalker(document.body,4),s=new Set();let n;while(n=w.nextNode())if(n.data.trim())s.add(getComputedStyle(n.parentElement).color);return [...s]})()")
            check(f"dark page, {way}: every letter stays black", t.strip() and seen == ["rgb(0, 0, 0)"] and "background" not in h and "Get PostTeX" not in t, str(seen))
            await g.close()
        check("preview is dark text on white in dark mode", await f.evaluate("getComputedStyle(view).color+getComputedStyle(view).backgroundColor") == "rgb(34, 34, 34)rgb(255, 255, 255)")
        for scheme in ("light", "dark"):
            k = await b.new_context(viewport={"width": 390, "height": 844}, color_scheme=scheme, device_scale_factor=2)
            f = await k.new_page(); await f.goto(URL)
            if SHOTS: await f.screenshot(path=SHOTS/f"web-phone-{scheme}-full.png", full_page=True)
            await f.evaluate("document.documentElement.style.scrollBehavior='auto';document.querySelector('#write').scrollIntoView()")
            check(f"phone, {scheme}: no sideways scrolling, copy button on screen", await f.evaluate("document.documentElement.scrollWidth<=390 && document.querySelector('#copy').getBoundingClientRect().bottom<=innerHeight"))
            if SHOTS: await f.screenshot(path=SHOTS/f"web-phone-{scheme}.png")
        await b.close()
    print(f"\n{ENGINE}: {sum(res)}/{len(res)} checks passed"); sys.exit(0 if all(res) else 1)
asyncio.run(main())
