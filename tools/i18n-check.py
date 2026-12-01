#!/usr/bin/env python3
"""Prüft die Sprachdateien: jeder Schlüssel aus Vorlage und Code muss in de.json und en.json stehen.
Aufruf: python3 tools/i18n-check.py  (Rückgabewert 1 bei Fehlern)"""
import json,os,re,subprocess,sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
def flat(d,p=''):
    out={}
    for k,v in d.items():
        if isinstance(v,dict): out.update(flat(v,p+k+'.'))
        else: out[p+k]=v
    return out
de=flat(json.load(open(f'{ROOT}/lang/de.json'))); en=flat(json.load(open(f'{ROOT}/lang/en.json')))
need=set('NSCG.UI.'+k for k in re.findall(r'NSCG\.UI\.(\w+)',open(f'{ROOT}/templates/app.hbs').read()))
for f in os.listdir(f'{ROOT}/scripts'):
    need|=set(re.findall(r'"(NSCG\.[A-Za-z0-9_.]+)"',open(f'{ROOT}/scripts/'+f).read()))
subprocess.check_call([sys.executable,f'{ROOT}/tools/collect_js.py'],stdout=subprocess.DEVNULL)
need|=set('NSCG.JS.'+k for k in json.load(open('/tmp/js_de.json')))
err=0
for lang,d in (('de',de),('en',en)):
    miss=sorted(k for k in need if k not in d)
    if miss: err=1; print(f'{lang}: {len(miss)} fehlen:',*miss[:40],sep='\n  ')
    ph=[k for k in need if k in d and k in de and set(re.findall(r'\{(\w+)\}',de[k]))!=set(re.findall(r'\{(\w+)\}',d[k]))]
    if ph: err=1; print(f'{lang}: Platzhalter abweichend:',*ph,sep='\n  ')
unused=sorted(k for k in de if k not in need and not k.startswith('NSCG.Settings') and k!='NSCG.Title')
print(f'{len(need)} Schlüssel geprüft, {len(unused)} unbenutzt' + ('' if not unused else ': '+', '.join(unused[:10])))
sys.exit(err)
