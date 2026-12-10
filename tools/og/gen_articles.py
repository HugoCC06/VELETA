# Makes link-preview images for articles: assets/og/a/<id>.jpg (skips ones that exist). Run from repo root.
import asyncio, json, subprocess, os, sys
data=json.loads(subprocess.check_output(['node','-e','''
global.window={};require("vm").runInThisContext(require("fs").readFileSync("articles.js","utf8"));
const C={investing:"Investing",stocks:"Stocks",research:"Research",etfs:"ETFs",dividends:"Dividends",vc:"Venture capital",startups:"Startups","personal-finance":"Personal finance",careers:"Careers"};
const strip=h=>h.replace(/<[^>]+>/g," ").replace(/\\s+/g," ").trim();
console.log(JSON.stringify(window.VELETA_ARTICLES.map(a=>({file:"a/"+a.id+".jpg",k:C[a.cat]+" · "+Math.max(2,Math.round(strip(a.body).split(" ").length/200))+" min read",f:strip(a.title),n:""}))));''']))
from playwright.async_api import async_playwright
OUT='assets/og'
exe=os.environ.get('CHROME')
async def main():
    async with async_playwright() as p:
        b=await (p.chromium.launch(executable_path=exe) if exe else p.chromium.launch());pg=await b.new_page(viewport={'width':1200,'height':630})
        await pg.goto('file://'+os.path.abspath('tools/og/og.html'))
        todo=[d for d in data if not os.path.exists(os.path.join(OUT,d['file']))]
        for d in todo:
            path=os.path.join(OUT,d['file']);os.makedirs(os.path.dirname(path),exist_ok=True)
            await pg.evaluate("""d=>{k.textContent=d.k;f.textContent=d.f;n.textContent=d.n;document.querySelector('span[style*="3ddc84"]').textContent='INVESTING · CAREERS · EXPLAINED CLEARLY';
              let s=72;f.style.fontSize=s+'px';f.style.letterSpacing='-1.5px';while(f.scrollHeight>300&&s>40){s-=4;f.style.fontSize=s+'px'}
              n.style.top=(192+f.scrollHeight+18)+'px'}""",d)
            await pg.screenshot(path=path,type='jpeg',quality=80)
        await b.close()
    print(len(todo),'made')
asyncio.run(main())
