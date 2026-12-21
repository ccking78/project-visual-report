"""Validate a reviewed data map and emit an offline project explorer."""
import argparse
import base64
import json
import math
from pathlib import Path
import runpy

ROOT = Path(__file__).resolve().parents[1]
pm = runpy.run_path(str(ROOT/'scripts/project_map.py'))
require, fields, ids = (pm[k] for k in ('require','fields','ids'))

def rows(o, key, allow_empty=False):
    seq=o.get(key)
    require(isinstance(seq,list) and (seq or allow_empty) and all(isinstance(x,dict) for x in seq),'Bad list: '+key)
    return seq

def index(seq):
    d={}
    for x in seq:
        k=x.get('id')
        require(isinstance(k,str) and pm['ID'].fullmatch(k) and k not in d,'Bad or duplicate ID')
        d[k]=x
    return d

def subset(item, keys, choices):
    for k in keys.split():
        require(item[k] in choices,'Unknown '+k+': '+str(item[k]))

def texts(seq):
    require(isinstance(seq,list) and seq,'Provide nonempty labels')
    for s in seq:pm['words'](s,'label')
    require(len(set(seq))==len(seq),'Duplicate label')
    return seq

def check(data, atlas):
    ix=pm['check'](data)
    fields(atlas,'project version initial','objects links features uses flows analysis gap','atlas')
    require(all(data[k]==atlas[k] for k in ['project','version']),'Map version or project mismatch')
    def sources(x):
        ids(x.get('refs'),ix['evidence'],'evidence')
    ob=index(rows(atlas,'objects'))
    subset(atlas,'initial',ob)
    for o in ob.values():
        fields(o,'id name layer kind summary grain key fields source update access quality node','refs',o['id'])
        subset(o,'node',ix['nodes'])
        sources(o)
    feat=index(rows(atlas,'features'))
    for f in feat.values():
        fields(f,'id name')
        subset(f,'id',ix['nodes'])
    seen=set()
    for e in rows(atlas,'links',True):
        fields(e,'a b card on rule type','via refs')
        subset(e,'a b',ob)
        subset(e,'type',['概念','实证','设计中','待核'])
        subset(e,'card',['1:1','1:N','N:1','N:M','待核'])
        k=(e['a'],e['b'],e['on'])
        require(e['a']!=e['b'] and k not in seen,'Duplicate or reflexive link')
        seen.add(k)
        if e['card']=='N:M' or 'via' in e:
            require(isinstance(e.get('via'),str) and e['via'] in ob and e['via'] not in k[:2],'Supply the bridge object')
        sources(e)
    seen.clear()
    for u in rows(atlas,'uses',True):
        fields(u,'object feature kind why missing','refs')
        subset(u,'object',ob)
        subset(u,'feature',feat)
        subset(u,'kind',['直接','间接','设计中','待核'])
        k=(u['object'],u['feature'])
        require(k not in seen,'Duplicate use')
        seen.add(k)
        sources(u)
    for f in index(rows(atlas,'flows')).values():
        fields(f,'id name scope','steps replay')
        for st in rows(f,'steps'):
            fields(st,'object name method out fail','refs')
            subset(st,'object',ob)
            sources(st)
        if 'replay' in f:
            r=f['replay']
            fields(r,'scope kind','frames refs')
            subset(r,'kind',['历史快照','模拟回放','教学推演'])
            sources(r)
            ts=[]
            for p in rows(r,'frames'):
                fields(p,'time label result reason','values')
                require(isinstance(p.get('values'),dict) and p['values'],'Expected snapshot fields')
                for k,v in p['values'].items():
                    pm['words'](k,'field')
                    pm['words'](v,'value')
                ts.append(p['time'])
            require(ts==sorted(set(ts)),'Use distinct ordered ISO times')
    if 'analysis' not in atlas:
        pm['words'](atlas.get('gap'),'analysis.gap')
        return
    require('gap' not in atlas,'Do not publish contradictory analysis states')
    a=atlas['analysis']
    fields(a,'scope unit fact limit','refs axes metrics samples groups')
    sources(a)
    subset(a,'fact',ob)
    groups=texts(a.get('groups'))
    axes=rows(a,'axes')
    require(len(axes) in (1,2) and len(groups) in (1,2),'One or two axes and one or two cohorts per scope')
    for axis in axes:
        fields(axis,'name object','values')
        subset(axis,'object',ob)
        texts(axis.get('values'))
    texts([x['name'] for x in axes])
    measures=rows(a,'metrics')
    for m in measures:
        fields(m,'name unit rule object op better','digits')
        subset(m,'object',ob)
        subset(m,'op',['总和','比值','百分比'])
        subset(m,'better',['高','低','中性'])
        require(type(m.get('digits')) is int and 0<=m['digits']<=6,'Invalid precision')
        require(m['op']!='百分比' or m['unit']=='%','Use % for percentages')
    texts([m['name'] for m in measures])
    cases=rows(a,'samples')
    for r in cases:
        fields(r,'label','at values')
        require(isinstance(r.get('at'),list) and len(r['at'])==len(axes) and all(type(i) is int and 0<=i<len(ax['values']) for i,ax in zip(r['at'],axes)),'Invalid dimension slice')
        require(isinstance(r.get('values'),list) and len(r['values'])==len(groups),'Missing comparison branch')
        for branch in r['values']:
            require(isinstance(branch,list) and len(branch)==len(measures),'Missing metric')
            for pair,m in zip(branch,measures):
                if pair is None:continue
                require(isinstance(pair,list) and len(pair)==2 and all(type(v) in (int,float) and abs(v)<=2**53-1 and math.isfinite(v) for v in pair),'Invalid value')
                n,d=pair
                require(d>=0 and (d or n==0) and (m['op']!='总和' or d==1),'Invalid denominator')
    texts([r['label'] for r in cases])
    for i in range(len(groups)):
        for j in range(len(measures)):
            for k in (0,1):
                require(sum(abs((r['values'][i][j] or [0,0])[k]) for r in cases)<=2**53-1,'Sum exceeds browser precision')

def render(data,atlas,only=False,logo=None):
    check(data,atlas)
    doc=pm['html'](data,None)
    styles=(ROOT/'assets/atlas.css').read_text(encoding='utf8')
    js=(ROOT/'assets/atlas.js').read_text(encoding='utf8')
    payload=json.dumps(dict(atlas=atlas,only=only),ensure_ascii=False,allow_nan=False,separators=(',',':')).replace('<',r'\u003c')
    if logo:
        bits=logo.read_bytes()
        require(bits.startswith(b'\x89PNG\r\n\x1a\n') and len(bits)<1000000,'Expected small PNG')
        doc=doc.replace("default-src 'none';","default-src 'none';img-src data:;")
        doc=doc[:doc.index('<svg ')]+('<img width="34" height="34" alt="" src="data:image/png;base64,'+base64.b64encode(bits).decode()+'">')+doc[doc.index('</svg>')+6:]
    def sub(a,b):
        nonlocal doc
        require(a in doc,'Explorer template changed: '+a[:30])
        doc=doc.replace(a,b,1)
    sub('</style>',styles+'</style>')
    sub('<div class="tools">','<nav id="pages" aria-label="拆解模块"></nav><div class="tools">')
    sub('<main>','<main><section id="atlas"></section><div id="business">')
    sub('<div class="foot">','</div><div class="foot">')
    sub('<script type="application/json" id="archive">','<script type="application/json" id="dataset">'+payload+'</script><script type="application/json" id="archive">')
    sub("const initial=()=>({",js+"\nconst initial=()=>({...startAtlas(),")
    sub("function render(){","function render(){if(drawAtlas())return;")
    sub("$('body').innerHTML=content;","$('body').innerHTML=atlasLinks()+content;")
    sub("historyStack.push({...state,y:scrollY});", "syncAtlas(patch);historyStack.push({...state,y:scrollY});")
    sub("render();if(area==='top')","render();if(area==='stay')return;if(area==='top')")
    sub("if(e.key==='ArrowLeft'||e.key==='ArrowRight'){","if(state.page!==1){if(e.key==='Escape')back();return}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){")
    sub('text(\'title\',m.title);',"initAtlas();text('title',m.title);")
    sub("...state,y:scrollY", "...state,savedY:scrollY")
    sub("const {y,...old}=historyStack.pop();", "const {savedY:y,...old}=historyStack.pop();")
    return doc

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('project',type=Path)
    ap.add_argument('data',type=Path)
    ap.add_argument('--html',type=Path)
    ap.add_argument('--data-only',action='store_true')
    ap.add_argument('--logo',type=Path)
    a=ap.parse_args()
    data,_=pm['checked_path'](a.project)
    atlas=json.loads(a.data.read_text(encoding='utf-8-sig'),object_pairs_hook=pm['unique'])
    doc=render(data,atlas,a.data_only,a.logo)
    if a.html:
        require(a.html.suffix.lower()=='.html' and not a.html.is_symlink(),'Use a new HTML file')
        with a.html.open('x',encoding='utf8',newline='\n') as out:out.write(doc)
    print('OK', {k:len(atlas[k]) for k in ('objects','links','uses','flows')})

if __name__=='__main__':
    try:main()
    except (ValueError,OSError) as exc:raise SystemExit(str(exc))
