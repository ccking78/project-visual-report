"""Compile an offline six-layer project blueprint. Python 3.9+, standard library."""
import argparse
import base64
from html import escape
import json
from pathlib import Path
import re
import runpy
import struct

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / 'assets'
KINDS = ('goal','scene','decision','data','system','guard')
IDENT = re.compile(r'[a-z][a-z0-9_-]{0,47}\Z')
PRIVATE = re.compile(r'(?i)(?:\b[A-Z]:[\\/]|/(?:home|Users)/|sk-[\w-]{18,}|-----BEGIN .*PRIVATE KEY|Bearer\s+[\w.-]{12,})')


def need(ok, msg):
    if not ok:
        raise ValueError(msg)


def unique(pairs):
    out = {}
    for k,v in pairs:
        need(k not in out, 'Repeated key '+k)
        out[k] = v
    return out


def load(path):
    def fail(_):
        raise ValueError('Use finite JSON numbers')
    return json.loads(path.read_text(encoding='utf-8-sig'), object_pairs_hook=unique, parse_constant=fail)


def fields(obj, required, extra='', where='plan'):
    need(isinstance(obj,dict), f'{where}: expected object')
    missing = set(required.split())-obj.keys()
    unknown = obj.keys()-set((required+' '+extra).split())
    need(not missing and not unknown,f'{where}: missing {sorted(missing)}, unknown {sorted(unknown)}')


def word(value, where):
    need(isinstance(value,str) and value.strip(),f'{where}: expected nonempty text')


def seq(rows, where, n=1):
    need(isinstance(rows,list) and len(rows)>=n, f'{where}: expected at least {n} items')
    return rows


def texts(row, keys, where='plan'):
    for k in keys.split():
        word(row[k],where+'.'+k)


def pair(value,where,n=2):
    need(len(seq(value,where))==n,where+': wrong length')
    for s in value:
        word(s,where)


def validate(d):
    fields(d,'brand byline topic title scope default layers scenes evidence','date')
    texts(d,'brand byline topic scope default')
    if 'date' in d:
        word(d['date'],'date')
    pair(d['title'],'title')
    rows=seq(d['layers'],'layers')
    need(len(rows)==len(KINDS),'Expected six layers')
    ids, scenes, linked = {}, set(), set()
    for level, row in enumerate(rows):
        where=KINDS[level]
        fields(row,'kind name hint nodes','groups weights',where)
        need(row['kind']==where,'Expected layer '+where)
        texts(row,'name hint',where)
        if level==2:
            pair(row.get('groups'), 'decision.groups',3)
        else:
            need('groups' not in row,'groups only on decision layer')
        nodes=seq(row['nodes'],where+'.nodes')
        need(len(nodes)<= (9 if level==2 else 6),where+': over capacity, group secondary detail first')
        if 'weights' in row:
            weights=seq(row['weights'],where+'.weights')
            need(level not in (1,2) and len(weights)==len(nodes) and
                 all(type(x) in (int,float) and .65<=x<=1.6 for x in weights),
                 where+': weights require one number (0.65–1.6) per node outside scene/decision')
        if level==2:
            need(len(nodes)%3==0,'Give the three decision groups equal columns')
        if level==1:
            need(2<=len(nodes)<=6,'Use 2–6 scenes')
        for node in nodes:
            suffix=('value unit' if level==0 else 'tag icon' if level==1 else '')
            fields(node,'id label note '+suffix,'source',where)
            texts(node,'id label note '+suffix,where)
            i=node['id']
            need(IDENT.fullmatch(i) and i not in ('constructor','prototype') and i not in ids,'Invalid or duplicate ID '+i)
            ids[i]=level
            if level==1:
                scenes.add(i)
                need(node['icon'] in 'inbox pulse stack check users query flow shield box clock switch data'.split(),'Unknown icon')
    need(d['default'] in scenes,'Unknown opening scene')
    need(isinstance(d['scenes'],dict) and scenes==d['scenes'].keys(),'Scene keys do not match scene row')
    ev=d['evidence']
    need(isinstance(ev,dict) and ev,'Provide evidence records')
    used_evidence=set()
    for key,e in ev.items():
        need(IDENT.fullmatch(key),'Invalid evidence ID')
        fields(e,'title scope claim limit source','columns rows emphasis',key)
        texts(e,'title scope claim limit source',key)
        if any(k in e for k in ('columns','rows','emphasis')):
            columns=seq(e.get('columns'),key+'.columns',2)
            for title in columns:
                word(title,key+'.column')
            for record in seq(e.get('rows'),key+'.rows'):
                pair(record,key+'.record',len(columns))
            marks=e.get('emphasis',[])
            need(isinstance(marks,list) and all(type(i) is int and 0<=i<len(e['rows']) for i in marks) and len(marks)==len(set(marks)),'Invalid or duplicated highlighted record')
    for row in rows:
        for node in row['nodes']:
            if 'source' in node:
                need(isinstance(node['source'],str) and node['source'] in ev, 'Unknown node source')
                used_evidence.add(node['source'])
    edges=0
    for k,scene in d['scenes'].items():
        fields(scene,'question role problem answer steps boundary outcome evidence edges','compare',k)
        texts(scene,'question role problem answer boundary outcome',k)
        for step in seq(scene['steps'],k+'.steps',2):
            pair(step,k+'.step')
        need(len(scene['steps'])<=3,k+': keep two or three actions')
        refs=seq(scene['evidence'],k+'.evidence')
        need(all(isinstance(ref,str) and ref in ev for ref in refs) and len(refs)==len(set(refs)),k+': broken or repeated evidence reference')
        used_evidence.update(refs)
        if 'compare' in scene:
            c=scene['compare']
            fields(c,'labels values unit max',where=k+'.compare')
            pair(c['labels'],'labels')
            pair(c['values'],'display values')
            word(c['unit'],'unit')
            need(type(c['max']) in (float,int) and 0 < c['max'] < float('inf'),'Invalid scale')
            need(all(0<=float(x.replace(',',''))<=c['max'] for x in c['values']),k+': comparison outside scale')
        # Each edge has an explicit pair of endpoints and an explanation, never positional pairing.
        local, paths, parents = {k}, set(), {}
        for link in seq(scene['edges'],k+'.edges'):
            pair(link,'edge',3)
            a,b,_=link
            need(a in ids and b in ids,k+': unknown endpoint '+a+'/'+b)
            need(ids[b]==ids[a]+1 and (a,b) not in paths,k+': duplicated edge or wrong direction '+a+'/'+b)
            need(all(ids[v]!=1 or v==k for v in (a,b)),k+': crosses into another scene')
            local.update([a,b])
            paths.add((a,b))
            parents.setdefault(b,set()).add(a)
        need({ids[x] for x in local}==set(range(6)),k+': incomplete path')
        for node in local:
            if ids[node]>=2:
                need(node in parents,k+': unreachable '+node)
        linked.update(local)
        edges+=len(paths)
    need(used_evidence==ev.keys(),'Unreferenced evidence '+str(sorted(ev.keys()-used_evidence)))
    need(linked==ids.keys(),'Isolated nodes '+str(sorted(ids.keys()-linked)))
    need(not PRIVATE.search(json.dumps(d,ensure_ascii=False)),'Check for private paths or credentials')
    return {'nodes':len(ids),'scenes':len(scenes),'edges':edges,'sources':len(ev)}


def make(d, logo=None, talk=None, *, extra=None):
    validate(d)
    content=dict(d,core=extra["core"]) if extra else d
    raw=json.dumps(content,ensure_ascii=False,allow_nan=False,separators=(',',':'),sort_keys=True)
    raw=raw.replace('&',r'\u0026').replace('<',r'\u003c').replace('>',r'\u003e')
    def read(filename):
        return (ASSETS/filename).read_text(encoding='utf-8')
    mark='<span class="bp-initial" aria-hidden="true">'+escape(d['brand'][0])+'</span>'
    if logo:
        need(24<=len(logo)<=524288 and logo.startswith(b'\x89PNG\r\n\x1a\n') and logo[12:16]==b'IHDR','Only compact PNG marks supported')
        need(max(struct.unpack('>II',logo[16:24]))<=2048,'Oversize mark')
        mark='<img alt="" src="data:image/png;base64,'+base64.b64encode(logo).decode('ascii')+'">'
    values={'TITLE':escape(d['brand']+' · '+d['topic']),'LOGO':mark,'CSS':read('blueprint.css'),'DATA':raw,'JS':read('blueprint.js')}
    values.update(NAV='',PAGES='',SLIDE='data-pv-slide="1" aria-current="page"')
    if extra:
        values.update(NAV=extra['nav'],PAGES=extra['main'],SLIDE='')
        values['TITLE']=escape(d['brand']+' · '+' / '.join(page['label'] for page in extra['core']['pages']))
        values['CSS']+='\n'+extra['css']
        additions=extra['js']
        if extra['core'].get('report') or 'stats' in extra['core']:
            additions=read('numbers.js')+'\n'+additions
        values['JS']=additions+'\n'+values['JS']
    html=re.sub(r'@@(TITLE|LOGO|CSS|DATA|JS|NAV|PAGES|SLIDE)@@',lambda m:values[m[1]],read('blueprint.html'))
    html=runpy.run_path(str(HERE/'finish.py'))['mount'](html)
    if talk is not None:
        need(isinstance(talk,dict) and isinstance(talk.get('pages'),list) and len(talk['pages'])==(len(extra['core']['pages']) if extra else 1),'One talk item per page is required')
        html=runpy.run_path(str(HERE/'talk.py'))['attach'](html,talk)
    return html


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model',type=Path)
    parser.add_argument('output',type=Path,nargs='?')
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--logo',type=Path)
    parser.add_argument('--talk',type=Path)
    a=parser.parse_args()
    try:
        d=load(a.model)
        stats=validate(d)
        if not a.check or a.talk or a.logo:
            rendered=make(d,a.logo.read_bytes() if a.logo else None,load(a.talk) if a.talk else None)
            stats['bytes']=len(rendered.encode())
            if not a.check:
                need(a.output and a.output.suffix.lower()=='.html' and not a.output.is_symlink(),'Choose a new .html output')
                a.output.parent.mkdir(parents=True,exist_ok=True)
                with a.output.open('x',encoding='utf-8',newline='\n') as out:
                    out.write(rendered)
        print(json.dumps(stats))
    except (OSError,TypeError,ValueError,KeyError,AttributeError) as exc:
        parser.error(str(exc))


if __name__=='__main__':
    main()
