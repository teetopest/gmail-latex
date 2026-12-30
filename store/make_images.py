"""Builds the icons and Chrome Web Store images from the real extension."""
import asyncio, pathlib, tempfile
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
SVG = (R/"store/icon.svg").read_text()
SMALL = (R/"store/icon-small.svg").read_text()   # bigger seal, less detail
SRC = r"""Hi Ada,

The **Gaussian integral** you asked about is

$$\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}$$

and the Bernoulli equation is

$$\frac{dy}{dx} + p(x)\,y = q(x)\,y^n$$

where $n \neq 0, 1$. Setting $v = y^{1-n}$ makes it linear.

See you on Monday!"""
DRAFT = """<!doctype html><body style="margin:0;background:#dfe9e6;font-family:Arial"><div role="dialog" style="width:1120px;height:720px;margin:40px auto;background:#fff;border-radius:10px">
<div id="b" contenteditable="true" role="textbox" style="height:620px;padding:24px;outline:0;font-size:14px"><br></div><table><tr class="btC"><td></td></tr></table></div>"""
async def main():
    async with async_playwright() as p:
        ext = R/"extension"
        c = await p.chromium.launch_persistent_context(tempfile.mkdtemp(), headless=True, channel="chromium", viewport={"width":1280,"height":800},
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}"])
        q = await c.new_page()
        for s in (16,32,48,128):
            art = s*0.75 if s==128 else s
            await q.set_viewport_size({"width":s,"height":s})
            await q.set_content(f'<body style="margin:0;display:grid;place-items:center;height:{s}px;background:transparent"><div style="width:{art}px;height:{art}px">{SVG if s > 32 else SMALL}</div>')
            await q.screenshot(path=ext/f"icons/icon{s}.png", omit_background=True)
        async def draft(r): await r.fulfill(content_type="text/html; charset=utf-8", body=DRAFT)
        await c.route("https://mail.google.com/**", draft)
        g = await c.new_page(); await g.goto("https://mail.google.com/mail/u/0/"); await g.wait_for_selector(".gl-open"); await g.evaluate("document.querySelector('.gl-open').click()"); await g.fill(".gl-src", SRC)
        await g.add_style_tag(content=".gl-panel{height:620px!important}")
        await g.evaluate("document.activeElement.blur()"); await g.screenshot(path=R/"store/screenshot-1-editor.png")
        html = await g.locator(".gl-view").inner_html()
        await q.set_viewport_size({"width":1280,"height":800})
        card = lambda w,bg,fg: f'<div style="width:{w}px;box-sizing:border-box;padding:28px 30px;border-radius:18px;background:{bg};color:{fg};font:20px/1.5 Arial;box-shadow:0 10px 30px #0002">{html}</div>'
        await q.set_content(f'<body style="margin:0;width:1280px;height:800px;box-sizing:border-box;padding:56px 70px;background:#dfe9e6;color:#0f3d38"><h1 style="font:700 44px/1.15 Arial;margin:0 0 10px">Sent as real text, not pictures</h1><p style="font:21px/1.4 Arial;margin:0 0 38px">Stays sharp, follows dark mode, and recipients need nothing installed.</p><div style="display:flex;gap:36px;align-items:flex-start">{card(610,"#fff","#222")}{card(494,"#141616","#eee")}</div>')
        await q.screenshot(path=R/"store/screenshot-2-received.png")
        await q.set_viewport_size({"width":440,"height":280})
        await q.set_content(f'<body style="margin:0;width:440px;height:280px;background:#dfe9e6;color:#0f3d38;display:flex;align-items:center;justify-content:center;gap:24px"><div style="width:112px;height:112px">{SVG}</div><div><div style="font:700 42px Arial">PostTeX</div><div style="font:18px/1.35 Arial;margin-top:4px">LaTeX math<br>in your email</div></div>')
        await q.screenshot(path=R/"store/promo-440x280.png")
        await q.set_viewport_size({"width":1200,"height":630})
        await q.set_content(f'<body style="margin:0;width:1200px;height:630px;box-sizing:border-box;padding:0 90px;background:#fff;color:#1d1d1f;display:flex;align-items:center;gap:70px;font-family:-apple-system,Inter,Helvetica,Arial,sans-serif"><div style="width:230px;height:230px;flex:none">{SVG}</div><div><div style="font-weight:600;font-size:46px;color:#0c4a44">PostTeX</div><div style="font-weight:600;font-size:74px;line-height:1.05;letter-spacing:-.025em;margin:10px 0 20px">Send the equation, not a photo of it.</div><div style="font-size:31px;color:#6e6e73">LaTeX math for Gmail and Outlook</div></div>')
        await q.screenshot(path=R/"store/social-1200x630.png")
        await q.set_viewport_size({"width":520,"height":300})
        import base64
        ic = lambda s: "data:image/png;base64,"+base64.b64encode((ext/f"icons/icon{s}.png").read_bytes()).decode()
        row = "".join(f'<img src="{ic(s)}" style="margin:12px">' for s in (128,48,32,16))
        await q.set_content(f'<body style="margin:0"><div style="background:#fff;height:150px">{row}</div><div style="background:#202124;height:150px">{row}</div>')
        await q.screenshot(path="/home/claude/testbed/shots/icons.png")
        await c.close()
asyncio.run(main())
