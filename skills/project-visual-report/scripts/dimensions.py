"""Prepare public relation metadata and recomputed slices, never publish fact rows."""
from collections import defaultdict
import math
import re
from statistics import median

IDENT = re.compile(r'[a-z][a-z0-9_-]{0,47}\Z')
SENSITIVE = re.compile(r'(?:\b[A-Za-z]:[\\/]|/(?:home|Users)/|sk-[\w-]{18,}|-----BEGIN .*PRIVATE KEY|Bearer\s+[\w.-]{12,})',re.I)

def require(condition, msg):
    if not condition:
        raise ValueError('dimensions: '+msg)

def public(value):
    require(isinstance(value,str) and value.strip() and not SENSITIVE.search(value),'missing or private display text')
    return value.strip()

def text_fields(obj, names):
    require(isinstance(obj,dict),'expected an object')
    return {k:public(obj.get(k)) for k in names.split()}

def ident(s):
    require(isinstance(s,str) and IDENT.fullmatch(s) and s not in ('constructor','prototype'),'invalid identifier')
    return s

def catalog(model, key):
    rows=model.get(key)
    require(isinstance(rows,list) and rows and all(isinstance(o,dict) for o in rows),f'empty {key}')
    ids=[ident(o.get('id')) for o in rows]
    require(len(set(ids))==len(ids),f'duplicate {key} ID')
    return rows,ids

def number(n):
    require(n is None or (type(n) in (int,float) and abs(n)<=9007199254740991 and math.isfinite(n)),'expected finite number or null')
    return n

def calc(rows, m):
    # Null numeric inputs never contribute. A missing cohort is different from zero.
    op=m['op']
    n=len(rows)
    if op=='count':
        return [n or None,n,n,None,None]
    if op=='ratio':
        pairs=[(number(row[m['num']]),number(row[m['den']])) for row in rows]
        valid=[]
        for a,b in pairs:
            if a is None or b is None:
                continue
            require(b>=0 and not (b==0 and a!=0),'inconsistent denominator')
            if b>0:
                valid.append((a,b))
        top=number(sum(a for a,b in valid))
        base=number(sum(b for a,b in valid))
        value=number(top/base*100) if base else None
        return [value,len(valid),n,top,base]
    values=[number(row[m['value']]) for row in rows if row[m['value']] is not None]
    value={'sum':sum,'mean':lambda xs:sum(xs)/len(xs),'median':median}[op](values) if values else None
    return [number(value),len(values),n,None,None]

def prepare(model, scene_ids=None):
    report=text_fields(model,'scope status evidence grain fact')
    require(report['status'] in ('已实现','已验证','模拟验证','设计中','待核','虚构示例'),'unsupported evidence status')
    objects,ids=catalog(model,'objects')
    require(report['fact'] in ids,'unknown fact')
    report['objects']=[]
    for obj in objects:
        src=text_fields(obj,'id name grain key source update')
        scenes=obj.get('scenes',[])
        require(isinstance(scenes,list) and all(ident(s) and (scene_ids is None or s in scene_ids) for s in scenes),'unknown scene')
        src['scenes']=scenes
        if 'access' in obj:src['access']=public(obj['access'])
        report['objects'].append(src)
    edges=model.get('links',[])
    require(isinstance(edges,list),'links must be a list')
    report['links']=[]
    seen=set()
    for e in edges:
        link=text_fields(e,'from to on cardinality rule')
        a,b=link['from'],link['to']
        signature=(a,b,link['on'])
        require(a in ids and b in ids and a!=b and signature not in seen,'invalid, duplicate or unknown relationship')
        seen.add(signature)
        require(link['cardinality'] in ('1:1','1:N','N:1','N:M','待核'),'unsupported cardinality')
        if link['cardinality']=='N:M':link['bridge']=public(e.get('bridge'))
        report['links'].append(link)
    connected={report['fact']}
    for _ in ids:
        for a,b,k in seen:
            if a in connected or b in connected:connected.update((a,b))
    require(connected==set(ids),'unconnected data objects, separate unrelated scopes')
    dims,keys=catalog(model,'dimensions')
    require('id' not in keys,'id reserved for the observation key')
    measures,mids=catalog(model,'metrics')
    report['dimensions']=[text_fields(o,'id name object') for o in dims]
    report['metrics']=[]
    numeric=set()
    for m in measures:
        meta=text_fields(m,'id name object op unit rule')
        meta['better']=m.get('better','neutral')
        require(meta['better'] in ('up','down','neutral'),'invalid better')
        op=meta['op']
        require(op in ('count','ratio','median','mean','sum'),'unknown aggregation')
        if op=='ratio':
            require(meta['unit']=='%','ratio unit must be %')
        for k in (['num','den'] if op=='ratio' else [] if op=='count' else ['value']):
            v=ident(m.get(k))
            require(v not in keys+['id'],'metric uses a dimension as a value')
            numeric.add(v)
        report['metrics'].append(meta)
    require(all(o['object'] in ids for o in report['dimensions']+report['metrics']),'unknown object in dimension or metric')
    samples=model.get('samples',[])
    require(isinstance(samples,list) and len(samples)<=2,'one scope, at most two cohorts')
    if not samples:
        report['gap']=public(model.get('gap'))
        return report
    mode=model.get('mode')
    require(mode in (('paired','independent') if len(samples)==2 else ('single',)),'specify single, paired or independent')
    report['mode']=mode
    report['labels']=[text_fields(s,'name')['name'] for s in samples]
    require(len(set(report['labels']))==len(samples),'duplicate cohort labels')
    groups=[]
    for sample in samples:
        rows=sample.get('rows')
        require(isinstance(rows,list) and rows,'no fact rows')
        units={}
        for raw in rows:
            require(isinstance(raw,dict) and isinstance(raw.get('id'),str) and raw['id'].strip(),'missing observation key')
            uid=raw['id'].strip()
            require(uid not in units,'duplicate observation at declared grain')
            require(set(keys).union(numeric)<=raw.keys(),'missing dimension or measure field')
            values={k:('未记录' if raw[k] is None else public(raw[k])) for k in keys}
            values.update({k:number(raw[k]) for k in numeric})
            units[uid]=values
        groups.append(units)
    if mode=='paired':
        left,right=groups
        require(left.keys()==right.keys(),'unmatched pairs')
        require(all(all(left[i][k]==right[i][k] for k in keys) for i in left),'paired dimension mismatch')
    def summarize(parts):
        return [[calc(rows,m) for rows in parts] for m in measures]
    def slice_axis(parts,key):
        buckets=[defaultdict(list) for _ in parts]
        for j,items in enumerate(parts):
            for row in items:buckets[j][row[key]].append(row)
        groupset=dict.fromkeys(label for bucket in buckets for label in bucket)
        require(len(groupset)<=40,'group high-cardinality values into reviewed public bands')
        for label in groupset:
            yield label,[bag.get(label,[]) for bag in buckets]
    full=[list(g.values()) for g in groups]
    report['total']=summarize(full)
    report['axes']=[]
    cross=model.get('cross',False)
    require(type(cross) is bool,'cross must be boolean')
    for key in keys:
        axis=[]
        for label,parts in slice_axis(full,key):
            row={'label':label,'values':summarize(parts)}
            if cross:
                row['split']=[[] if other==key else [{'label':lab,'values':summarize(seg)} for lab,seg in slice_axis(parts,other)] for other in keys]
            axis.append(row)
        report['axes'].append(axis)
    return report
