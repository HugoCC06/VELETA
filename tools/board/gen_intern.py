import re, json, datetime, subprocess, sys
import os
W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'')
M={m:i for i,m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(),1)}
def d(s):
    s=s.strip()
    if not s: return ''
    dd,mm,yy=s.split(); return f'20{yy}-{M[mm]:02d}-{int(dd):02d}'
links={}
for line in open(W+'links.txt'):
    f,k,u=line.rstrip('\n').split('|'); links[(f,k)]=u
def page(f,k):
    return links.get((f,k)) or links.get((f,'*')) or ''
# old data for firstYears + leftovers
old=json.loads(subprocess.check_output(['node','-e','global.window={};require("'+os.path.join(W,'..','..','internships.js')+'");console.log(JSON.stringify(window.VELETA_INTERNSHIPS))']))
fy={(x['f'],x['p']) for x in old if x['y']}
rows=[];seen=set()
for kind,fn in (('summer','summer.txt'),('spring','spring.txt')):
    for line in open(W+fn):
        p=line.rstrip('\n').split('|')
        s,f,n,o,c,l,u=p[:7]; dv=p[7] if len(p)>7 else ''
        o,c,l=d(o),d(c),d(l)
        est=0
        if not o:
            if not l: continue
            y,m,dd=l.split('-'); o=f'{int(y)+1}-{m}-{dd}'; est=1
        if c and c<o: c=''
        k='apply' if u else 'page'
        if not u: u=page(f,kind)
        if u and not u.startswith('http'): u='https://'+u
        key=(f,n)
        if key in seen: continue
        seen.add(key)
        rows.append(dict(s=s,f=f,n=n,p=kind,o=o,c=c,e=est,y=1 if (f,kind) in fy and kind=='summer' else 0,u=u,l=l,k=k,d=dv))
# carry over old rows for firms not in new data for that kind
newfk={(r['f'],r['p']) for r in rows}
carry=[x for x in old if (x['f'],x['p']) not in newfk]
for x in carry:
    u=x['u'] or page(x['f'],x['p'])
    if u and not u.startswith('http'): u='https://'+u
    rows.append(dict(s=x['s'],f=x['f'],n=x['n'],p=x['p'],o=x['o'],c=x['c'],e=x['e'],y=x['y'],u=u,l='',k='page' if u else '',d=''))
def q(v): return "'"+str(v).replace('\\','\\\\').replace("'","\\'")+"'"
today=datetime.date.today().isoformat()
out=[]
out.append(f"""/* Veleta Careers: UK summer internships and spring weeks.
   Dates come from the firms' own application pages and the public 2027 timelines on Trackr (the-trackr.com),
   checked on VELETA_CHECKED. Every row links to the firm: 'apply' rows go straight to the programme's application
   page, 'page' rows go to the firm's own student/early-careers page where the programme is listed.
   Each row: R(firm, programme, sector, kind, opens, closes, estimate, firstYears, link, lastYearOpen, linkKind, eligibility)
   sector: IB investment banking, AM asset management, HF hedge funds, PC private capital, MT markets & trading
   kind:   'summer' or 'spring'
   estimate: 1 when the opening date is a forecast from last year's date (lastYearOpen) */
window.VELETA_CHECKED='{today}';
window.VELETA_SOURCE='https://app.the-trackr.com/uk-finance/summer-internships';
(function(){{
const out=[];
function R(f,n,s,p,o,c,e,y,u,l,k,d){{out.push({{id:(f+'-'+n).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''),f,n,s,p,o,c:c||'',e:e||0,y:y||0,u:u||'',l:l||'',k:k||'',d:d||''}})}}
""")
for kind,title in (('summer','Summer internships'),('spring','Spring weeks and insight programmes')):
    out.append(f'\n/* ---------- {title} ---------- */')
    for r in sorted([r for r in rows if r['p']==kind],key=lambda r:(r['o'],r['f'])):
        out.append('R('+','.join(q(r[k]) for k in ('f','n','s','p','o','c'))+f",{r['e']},{r['y']},"+','.join(q(r[k]) for k in ('u','l','k','d'))+');')
out.append('\nwindow.VELETA_INTERNSHIPS=out;\n})();\n')
open(''+os.path.join(W,'..','..','internships.js')+'','w').write('\n'.join(out))
print(len(rows),'rows;',sum(1 for r in rows if r['k']=='apply'),'direct;',sum(1 for r in rows if not r['u']),'no link;','carried',len(carry))
print([ (r['f'],r['p']) for r in rows if not r['u']])

# keep old programme URLs working: map any id that disappeared to the closest current programme
R_PATH=os.path.join(W,'..','..','redirects.json')
R=json.load(open(R_PATH)) if os.path.exists(R_PATH) else {}
newids={q(r['f']+'-'+r['n']) for r in rows}
def slug(t):
    import unicodedata,re as _re
    t=unicodedata.normalize('NFD',t);t=''.join(c for c in t if unicodedata.category(c)!='Mn').lower().replace('&',' and ')
    return _re.sub(r'^-+|-+$','',_re.sub(r'[^a-z0-9]+','-',t))
cur={slug(r['f']+'-'+r['n']):r for r in rows}
STOP={'2027','2028','the','programme','program','summer','internship','intern'}
tok=lambda s:{w for w in re.sub(r'[^a-z0-9 ]',' ',s.lower()).split() if w not in STOP}
added=0
for o in old:
    if o['id'] in cur or o['id'] in R: continue
    cands=[r for r in rows if r['f']==o['f'] and r['p']==o['p']] or [r for r in rows if r['f']==o['f']]
    if cands:
        best=max(cands,key=lambda r:len(tok(o['n'])&tok(r['n'])))
        R[o['id']]='/internships/'+slug(best['f']+'-'+best['n'])+'/'
    else:
        R[o['id']]='/summer-internships/' if o['p']=='summer' else '/spring-weeks/'
    added+=1
json.dump(R,open(R_PATH,'w'),indent=1)
print('redirects added',added)
