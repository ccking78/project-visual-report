"""Check a reviewed project map, compare snapshots and optionally render one offline explorer."""
import argparse
import json
import re
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
CATEGORIES = ('nodes', 'edges', 'paths', 'evidence', 'findings')
PRIVATE = re.compile(r'(?i)(?:\b[a-z]:[\\/]|file://|/(?:home|Users)/|-----BEGIN .*PRIVATE KEY|sk-[\w-]{18,}|Bearer\s+\S{10,}|gh[pousr]_[a-z0-9]{20,})')
ID = re.compile(r'[a-z][a-z0-9_-]{0,63}\Z')

def require(ok, message):
    if not ok:
        raise ValueError(message)

def words(value, label):
    require(isinstance(value, str) and value.strip() and not PRIVATE.search(value), 'Empty or private text in ' + label)

def fields(obj, keys, others='', where='map'):
    require(type(obj) is dict, 'Expected an object in ' + where)
    allowed = set((keys + ' ' + others).split())
    require(set(obj) <= allowed, 'Unknown field in ' + where)
    for k in keys.split():
        words(obj.get(k), where + '.' + k)

def ids(values, known, where, needed=True):
    require(isinstance(values, list) and (values or not needed), 'Missing references in ' + where)
    require(all(isinstance(v, str) and v in known for v in values), 'Unknown reference in ' + where)
    require(len(values) == len(set(values)), 'Duplicate reference in ' + where)

def unique(items):
    result = {}
    for k, v in items:
        require(k not in result, 'Duplicate JSON key')
        result[k] = v
    return result

def check(m):
    fields(m, 'project title version scope', ' '.join(CATEGORIES))
    require(ID.fullmatch(m['project']), 'Use a stable project ID')
    ix = {}
    for k in CATEGORIES:
        rows = m.get(k)
        require(isinstance(rows, list), 'Missing array ' + k)
        ix[k] = {}
        for x in rows:
            require(isinstance(x, dict) and isinstance(x.get('id'), str) and ID.fullmatch(x['id']), 'Invalid ID in '+k)
            i = x['id']
            require(i not in ix[k], 'Duplicate ID in '+k)
            ix[k][i] = x
    nodes, edges, paths, evidence, findings = (ix[k] for k in CATEGORIES)
    require(paths and nodes, 'Supply a path with at least one object')
    for i, x in evidence.items():
        fields(x, 'id title locator scope summary', where=i)
    for i, x in nodes.items():
        fields(x, 'id title kind state summary', 'details refs', i)
        require(x['state'] in ('已实现','已验证','模拟验证','设计中','待核','虚构示例'), 'Unknown state in '+i)
        ids(x.get('refs'), evidence, i, x['state'] not in ('待核','虚构示例'))
        details = x.get('details')
        require(isinstance(details,dict) and details, 'Missing technical details in '+i)
        for label, v in details.items():
            words(label, i)
            words(v, i)
        if x['state']=='待核':
            require('待核' in details, 'State the missing evidence in '+i)
    for i, x in edges.items():
        fields(x, 'id source target label kind basis reason', 'refs', i)
        require(x['source'] in nodes and x['target'] in nodes and x['source']!=x['target'], 'Invalid endpoints in '+i)
        require(x['kind'] in ('依赖','流程','关联'), 'Unknown edge kind in '+i)
        require(x['basis'] in ('有据','推测','待核'), 'Unknown relationship basis in '+i)
        ids(x.get('refs'),evidence,i,x['basis']=='有据')
    used=set()
    for i, x in paths.items():
        fields(x, 'id title question unit scope start', 'edges', i)
        require(x['start'] in nodes, 'Unknown starting node in '+i)
        ids(x.get('edges'),edges,i,False)
        at=x['start']
        used.add(at)
        for k in x['edges']:
            require(edges[k]['source']==at, 'Broken directed path in '+i+' at '+k)
            at=edges[k]['target']
            used.add(at)
    require(set(nodes)==used, 'Some objects are not on a browsable path')
    for i, x in findings.items():
        fields(x, 'id node title kind observation impact check accept', 'refs expected', i)
        require(x['node'] in nodes, 'Unknown finding target in '+i)
        require(x['kind'] in ('已确认问题','风险假设','证据缺口'), 'Unsupported diagnostic claim in '+i)
        confirmed=x['kind']=='已确认问题'
        ids(x.get('refs'),evidence,i,confirmed)
        if confirmed or 'expected' in x:
            words(x.get('expected'),i+'.expected')
        if confirmed:
            require(x['expected'].strip()!=x['observation'].strip(),'Specify the actual deviation in '+i)
    return ix

def changes(current, earlier):
    result={}
    for group in CATEGORIES:
        a,b=current[group],earlier[group]
        result[group]={'added':sorted(a.keys()-b.keys()),'removed':sorted(b.keys()-a.keys()),
                       'changed':sorted(i for i in a.keys() & b.keys() if a[i]!=b[i])}
    return result

def impact(ix,start):
    # Tap only explicit upstream -> downstream dependencies. No traversal through guesses.
    require(start in ix['nodes'],'Impact origin not found')
    out={i:[] for i in ix['nodes']}
    for k,e in ix['edges'].items():
        if e['kind']=='依赖':
            out[e['source']].append((e['target'], k, e['basis']=='有据'))
    queue=[start]
    known={start:[]}
    uncertain={}
    for key in queue:
        for target,eid,sure in out[key]:
            route=known[key]+[eid]
            if not sure:
                uncertain.setdefault(target,route)
            elif target not in known:
                known[target]=route
                queue.append(target)
    return {'known':{k:v for k,v in known.items() if k!=start},
            'uncertain':{k:v for k,v in uncertain.items() if k not in known}}

def checked_path(path):
    data=json.loads(path.read_text(encoding='utf-8-sig'),object_pairs_hook=unique)
    return data,check(data)

def html(data, delta):
    template=(ASSETS/'explore.html').read_text(encoding='utf-8')
    theme=(ASSETS/'theme.css').read_text(encoding='utf-8').split('*{box-sizing:',1)[0]
    require('--teal:' in theme and 'data-theme=light' in theme,'Theme not found')
    payload=json.dumps({'map':data,'diff':delta},ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    from runpy import run_path
    mount = run_path(str(Path(__file__).with_name('finish.py')))['mount']
    return mount(template.replace('/*THEME*/',theme).replace('<!--PROJECT-->',payload))

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('map',type=Path)
    ap.add_argument('--previous',type=Path)
    ap.add_argument('--impact',metavar='NODE')
    ap.add_argument('--html',type=Path)
    args=ap.parse_args()
    data,ix=checked_path(args.map)
    report={'counts':{k:len(ix[k]) for k in CATEGORIES}}
    delta=None
    if args.previous:
        earlier,prev=checked_path(args.previous)
        require(earlier['project']==data['project'],'Snapshots belong to different projects')
        delta=changes(ix,prev)
        report['diff']=delta
    if args.impact:
        report['impact']=impact(ix,args.impact)
    if args.html:
        require(args.html.suffix.lower()=='.html' and not args.html.is_symlink(),'Choose a new .html file')
        body=html(data,delta)
        with args.html.open('x',encoding='utf8',newline='\n') as dest:
            dest.write(body)
    print(json.dumps(report,ensure_ascii=False))

if __name__=='__main__':
    try:
        main()
    except (OSError,ValueError) as exc:
        raise SystemExit(str(exc))
