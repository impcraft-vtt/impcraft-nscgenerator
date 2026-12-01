import re,json,subprocess,sys,os
sys.path.insert(0,os.path.dirname(__file__)); from i18nkey import key
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S=lambda f: open(os.path.join(ROOT,f)).read()
strings=set()
LIT=re.compile(r'"((?:[^"\\]|\\.)*)"')
for f in os.listdir(os.path.join(ROOT,'scripts')):
    if not f.endswith('.js'): continue
    s=S('scripts/'+f)
    for m in re.finditer(r'\bT\(',s):
        i=m.end(); depth=1; j=i; first=None; inq=None
        while j<len(s) and depth:
            c=s[j]
            if inq:
                if c=='\\': j+=2; continue
                if c==inq: inq=None
            elif c in '"\'`': inq=c
            elif c in '([{': depth+=1
            elif c in ')]}': depth-=1
            elif c==',' and depth==1 and first is None: first=j
            j+=1
        arg=s[i:(first if first else j-1)]
        for lm in LIT.finditer(arg): strings.add(json.loads('"'+lm.group(1)+'"'))
# constants with label/title/hint/clanWord in app.js top and data modules
app=S('scripts/app.js')
top=app[:app.index('let _localized')]+app[app.index('const ABILITY_METHODS'):app.index('const ARMOR_SUBS')]
for m in re.finditer(r'\b(label|title|hint): "((?:[^"\\]|\\.)*)"',top): strings.add(json.loads('"'+m.group(2)+'"'))
for f,pat in [('scripts/builder.js',r'const ACTIVATION_LABELS = \{([^}]*)\}'),('scripts/features.js',r'const ACT_LABEL = \{([^}]*)\}')]:
    blk=re.search(pat,S(f)).group(1)
    for lm in LIT.finditer(blk): strings.add(json.loads('"'+lm.group(1)+'"'))
js=r'''
const td=await import(process.argv[2]+'/templates-data.js');
const sp=await import(process.argv[2]+'/species-profiles.js');
const nm=await import(process.argv[2]+'/names.js');
const out=[...td.TEMPLATE_CATEGORIES.map(c=>c.label), ...sp.SPECIES_PROFILES.map(p=>p.label)];
for (const c of Object.values(nm.NAME_CULTURES)) { if (c.label) out.push(c.label); if (c.clanWord) out.push(c.clanWord); }
console.log(JSON.stringify(out));'''
open('/tmp/collect.mjs','w').write(js)
import shutil,tempfile
tmp=tempfile.mkdtemp(); shutil.copytree(os.path.join(ROOT,'scripts'),tmp+'/s'); open(tmp+'/s/package.json','w').write('{"type":"module"}')
shutil.copy('/tmp/collect.mjs',tmp+'/s/collect.mjs')
strings|=set(json.loads(subprocess.check_output(['node',tmp+'/s/collect.mjs',tmp+'/s']).decode()))
strings={x for x in strings if x and re.search(r'[A-Za-zÄÖÜäöüß]',x)}
out={key(x)[len('NSCG.JS.'):]:x for x in sorted(strings)}
assert len(out)==len(strings), 'collision'
json.dump(out,open('/tmp/js_de.json','w'),ensure_ascii=False,indent=0)
print(len(out))
