import re
TR={'ä':'ae','ö':'oe','ü':'ue','Ä':'Ae','Ö':'Oe','Ü':'Ue','ß':'ss'}
def b36(n):
    s='0123456789abcdefghijklmnopqrstuvwxyz'; o=''
    if n==0: return '0'
    while n: o=s[n%36]+o; n//=36
    return o
def h(st):
    x=5381
    for ch in st: x=((x*33) ^ ord(ch)) & 0xFFFFFFFF
    return b36(x)[-4:].rjust(4,'0')
def key(de):
    tr=''.join(TR.get(c,c) for c in de)
    words=re.findall(r'[A-Za-z0-9]+',tr)[:5]
    base=''.join(w[0].upper()+w[1:] for w in words) or 'Text'
    return f'NSCG.JS.{base}_{h(de)}'
