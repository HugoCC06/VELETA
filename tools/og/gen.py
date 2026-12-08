import asyncio, json, subprocess, os, sys
data=json.loads(subprocess.check_output(['node','-e','''
global.window={};require("vm").runInThisContext(require("fs").readFileSync("internships.js","utf8"));
const SEC={IB:"Investment banking",AM:"Asset management",HF:"Hedge funds",PC:"Private capital",MT:"Markets & trading"};
const slug=t=>t.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const L=window.VELETA_INTERNSHIPS;const out=[];
for(const x of L)out.push({file:"p/"+x.id+".jpg",k:(x.p=="summer"?"Summer internship":"Spring week")+" · "+SEC[x.s],f:x.f,n:x.n});
const firms=[...new Set(L.map(x=>x.f))];
for(const f of firms){const r=L.filter(x=>x.f==f);out.push({file:"f/"+slug(f)+".jpg",k:[...new Set(r.map(x=>SEC[x.s]))].join(" · "),f:f,n:(()=>{const a=r.filter(x=>x.p=="summer").length,b=r.length-a,parts=[];if(a)parts.push(a+" summer internship"+(a>1?"s":""));if(b)parts.push(b+" spring week"+(b>1?"s":""));return parts.join(" and ")+" in the UK"})()});}
console.log(JSON.stringify(out));''']))
from playwright.async_api import async_playwright
OUT='assets/og'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page(viewport={'width':1200,'height':630})
        await pg.goto('file://'+os.path.abspath('tools/og/og.html')+'')
        for d in data:
            path=os.path.join(OUT,d['file']);os.makedirs(os.path.dirname(path),exist_ok=True)
            await pg.evaluate("""d=>{k.textContent=d.k;f.textContent=d.f;n.textContent=d.n;
              let s=88;f.style.fontSize=s+'px';while(f.scrollHeight>200&&s>48){s-=4;f.style.fontSize=s+'px'}
              n.style.top=(192+f.scrollHeight+18)+'px'}""",d)
            await pg.screenshot(path=path,type='jpeg',quality=80)
        await b.close()
    print(len(data))
asyncio.run(main())
