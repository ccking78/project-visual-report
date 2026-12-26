"""Compile one reviewed project into a seven-view offline explorer. Python 3.9+, no project imports."""
from collections import defaultdict
from datetime import datetime
from html import escape
from pathlib import Path, PurePosixPath
import argparse
import json
import re
import runpy

HERE=Path(__file__).resolve().parent
base=runpy.run_path(str(HERE/'project.py'))
archive=runpy.run_path(str(HERE/'project_map.py'))
calc=runpy.run_path(str(HERE/'trial_math.py'))
bp=base['bp']
assets=base['ASSETS']
need,word,fields,texts,seq,valid=(base[k] for k in ('need','word','fields','texts','seq','valid'))
ids=archive['ids']

PAGES=[
    ('blueprint','全景蓝图','目标与业务场景',['从目标出发，','选择一项决定']),
    ('journey','场景拆解','业务、实现与例外',['沿着业务路径，','定位关键一步']),
    ('architecture','技术架构','实现与依据',['判断在哪里发生，','结果交给谁？']),
    ('data','数据维度','字典、关联、流转与应用',['一条记录，','如何被使用？']),
    ('rules','规则推演','离线推演 · 不提交动作',['换一个条件，','判断如何变化？']),
    ('analysis','数据分析','按指标与范围核算',['同批样本，','换个维度看差异']),
    ('health','进度诊断','验证范围与复核条件',['哪些已经证实，','哪里还需复核？'])
]


def items(value,key,choices=None,required=False):
    need(isinstance(value,dict) and (value or not required),key+' must be a keyed object')
    need(all(valid(k) and (choices is None or k in choices) for k in value),'Invalid identifiers in '+key)
    return value.items()


def references(x,evidence,key):
    ids(x.get('refs'),evidence,key)


def check_fields(x,props,key,extra='',arrays=''):
    fields(x,props+' '+arrays,extra,key)
    texts(x,props,key)


def check_clock(replay,evidence,key):
    check_fields(replay,'scope kind',key,arrays='refs frames')
    references(replay,evidence,key)
    need(replay['kind'] in ('历史快照','模拟回放','教学推演'),'Invalid replay type '+key)
    previous=zone=None
    for f in seq(replay['frames'],key,2):
        check_fields(f,'time label result reason',key,arrays='values')
        ts=f['time']
        same_day=bool(re.fullmatch(r'\d\d:\d\d:\d\d',ts))
        need(same_day or re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:[+-]\d\d:\d\d|Z)?',ts),'Expected HH:MM:SS or ISO date-time')
        at=datetime.fromisoformat('2000-01-01T'+ts if same_day else ts.replace('Z','+00:00'))
        stamp=(same_day,at.utcoffset())
        need(previous is None or (stamp==zone and at>previous),'Unordered or mixed replay times '+key)
        previous,zone=at,stamp
        need(isinstance(f['values'],dict) and f['values'],'No visible facts '+key)
        for k,v in f['values'].items():word(k,key);word(v,key)


def check_structure(cfg,ix,core):
    objects=core['atlas']['objects']
    joins={(r['a']+'/'+r['b']) for r in core['atlas']['joins']}
    ev,nodes=ix['evidence'],ix['nodes']
    features=cfg['features']
    for key,label in items(features,'features',nodes,True):word(label,key)
    need(set(cfg['dictionary'])==set(objects),'Incomplete dictionary provenance')
    for k,x in items(cfg['dictionary'],'dictionary',objects):
        check_fields(x,'node kind',k,arrays='refs')
        need(x['node'] in nodes,'Unknown owner '+k)
        references(x,ev,k)
    need(isinstance(cfg['joinRefs'],dict) and set(cfg['joinRefs'])==joins,'One source per relationship')
    for k,refs in cfg['joinRefs'].items():ids(refs,ev,k)
    used=set()
    for x in seq(cfg['uses'],'uses',0):
        check_fields(x,'object feature kind why missing','uses',arrays='refs')
        k=(x['object'],x['feature'])
        need(k[0] in objects and k[1] in features and k not in used,'Unknown or repeated matrix cell')
        need(x['kind'] in ('直接','间接','设计中','待核'),'Invalid application status')
        used.add(k)
        references(x,ev,str(k))
    for k,f in items(cfg['flows'],'flows',required=True):
        check_fields(f,'name scope',k,'replay','steps')
        for s in seq(f['steps'],k):
            check_fields(s,'object name method out fail',k,'node','refs')
            need(s['object'] in objects and ('node' not in s or s['node'] in nodes),'Missing flow object or node '+k)
            references(s,ev,k)
        if 'replay' in f:check_clock(f['replay'],ev,k)


def check_symbols(values,ix):
    for n,symbols in items(values,'symbols',ix['nodes']):
        for row in seq(symbols,n):
            check_fields(row,'file symbol note',n,'lines digest','refs')
            references(row,ix['evidence'],n)
            path=row['file']
            need(not PurePosixPath(path).is_absolute() and '\\' not in path and ':' not in path and
                 all(x not in ('','.','..') for x in path.split('/')),'Use a reviewed relative locator')
            need(('lines'in row)==('digest'in row),'Only paired line ranges and fingerprints')
            if 'digest' in row:
                loc=row['lines']
                need(isinstance(row['digest'],str) and re.fullmatch('[0-9a-f]{64}',row['digest']),'Invalid source fingerprint')
                need(isinstance(loc,list) and len(loc)==2 and all(type(x)==int for x in loc) and 0<loc[0]<=loc[1],'Invalid symbol range')


def verify_symbols(root, values):
    """Optionally bind documented positions to exactly the files selected by the author."""
    selections=defaultdict(list)
    for records in values.values():
        for record in records:
            path,symbol=record['file'],record['symbol']
            need(path.endswith('.py'),'--source-root requires Python locators')
            if symbol not in selections[path]:selections[path].append(symbol)
    need(selections,'No selected Python sources')
    locate=runpy.run_path(str(HERE/'locate_symbols.py'))
    found=locate['resolve'](Path(root),selections)
    out={}
    for key,records in values.items():
        out[key]=[]
        for record in records:
            reference=found[record['file']+'#'+record['symbol']]
            if 'digest' in record:
                need(all(record[v]==reference[v] for v in ('digest','lines')),'Stale source locator '+key)
            out[key].append(dict(record,**reference))
    return out


def check_paths(cfg,ix,core,scenes,b):
    paths,nodes,edges,ev=(ix[k] for k in ('paths','nodes','edges','evidence'))
    modules=core['arch']['modules']
    routes={}
    for k,p in paths.items():
        steps=[p['start']]+[edges[e]['target'] for e in p['edges']]
        routes[k]=steps
    need(set(cfg['paths'])==set(paths),'Every path needs an entry')
    for k,path in items(cfg['paths'],'paths',paths):
        check_fields(path,'scene flow',k,'case')
        need(path['scene'] in scenes and path['flow'] in cfg['flows'],'Unknown path scope '+k)
        if 'case' in path:
            case=cfg.get('cases',{}).get(path['case'])
            need(isinstance(case,dict) and case.get('path')==k,'Unknown or unrelated case '+k)
    need(set(cfg['start'])==set(scenes),'Every scene must have an entry')
    for k,v in items(cfg['start'],'start',scenes):
        bp['pair'](v,k)
        need(v[0] in paths and v[1] in routes[v[0]],'Invalid initial step '+k)
    for n,m in items(cfg['modules'],'modules',nodes):
        need(m in modules,'Unknown implementation '+n)
    for n,s in items(cfg.get('roles',{}),'roles',nodes):word(s,n)
    for k,v in items(cfg.get('cases',{}),'cases'):
        check_fields(v,'name scope limit proof path',k,arrays='steps')
        need(v['proof'] in b['evidence'] and v['path'] in paths,'No case evidence or path '+k)
        proof=b['evidence'][v['proof']]
        rows=proof.get('rows',[])
        steps=seq(v['steps'],k,2)
        need(len(rows)==len(steps),'Unmatched event records '+k)
        for i,x in enumerate(steps):
            check_fields(x,'node action result',k)
            need(x['node'] in routes[v['path']],'Unlinked event step '+k)
            need(rows[i] and isinstance(rows[i][0],str),'Missing event locator '+k)
        ordered=[r[0] for r in rows]
        stamps=[bool(re.fullmatch(r'\d\d:\d\d:\d\d',v)) for v in ordered]
        if any(stamps):
            need(all(stamps),'Mixed event locators '+k)
            for time in ordered:datetime.strptime(time,'%H:%M:%S')
            need(ordered==sorted(ordered),'Out-of-order case times '+k)
        elif any(re.match(r'\d{4}-\d\d-\d\dT',v) for v in ordered):
            parsed=[]
            for v in ordered:
                need(re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:[+-]\d\d:\d\d|Z)?',v),'Invalid case timestamp '+k)
                parsed.append(datetime.fromisoformat(v.replace('Z','+00:00')))
            need(len({v.utcoffset() for v in parsed})==1 and parsed==sorted(parsed),'Unordered or mixed case times '+k)
    check_symbols(cfg.get('symbols',{}),ix)
    return routes


def check_diagnosis(cfg,ix,core):
    nodes,ev=ix['nodes'],ix['evidence']
    for k,v in items(cfg.get('tests',{}),'tests',nodes):
        check_fields(v,'change keep probe pass',k,arrays='refs')
        references(v,ev,k)
    for k,v in items(cfg.get('revisions',{}),'revisions'):
        check_fields(v,'label node before after scope',k,arrays='refs')
        references(v,ev,k)
        need(v['node'] in nodes and v['before']!=v['after'],'Invalid comparison '+k)
    ids(cfg.get('closed',[]),ix['findings'],'closed',False)
    for key in cfg.get('closed',[]):
        finding=ix['findings'][key]
        need(finding['kind']=='已确认问题' and finding['refs'],'Close only a documented issue')
        need(any(v['node']==finding['node'] for v in cfg.get('revisions',{}).values()),'Link a correction on the same node before closing '+key)
    metrics={m['id'] for m in core['stats'].get('metrics',[])}
    for k,v in items(cfg.get('metrics',{}),'metrics',metrics):
        check_fields(v,'node read next',k,'finding','refs')
        need(v['node'] in nodes and ('finding' not in v or v['finding'] in ix['findings']),'Invalid metric chain '+k)
        references(v,ev,k)

def compile_explorer(guide, project=None, graph=None, table=None, previous=None, source_root=None):
    fields(guide,'version id snapshot paths start modules dictionary joinRefs flows features uses rules',
           'project map roles cases metrics tests revisions closed symbols headings gap')
    need(guide['version'] in ('3.0','3.0-b2'),'Use a 3.0 or 3.0-b2 guide')
    need((project is None)==('project' in guide) and (graph is None)==('map' in guide),
         'Provide project and map once each, inline or as command options')
    project=guide.get('project',project)
    graph=guide.get('map',graph)
    ix=archive['check'](graph)
    need(guide['id']==graph['project'] and guide['snapshot']==graph['version'],'Different map or snapshot')
    need(all(valid(i) for group in ix.values() for i in group),'Use safe, short identifiers')
    need(not archive['PRIVATE'].search(json.dumps(graph,ensure_ascii=False)), 'Review private graph metadata')
    need('architecture' in project and [p['type'] for p in project['pages']]==['blueprint','architecture','data'],
         'Supply blueprint, architecture and dictionary together')
    b,core,counts=base['compile_project'](project,table)
    ev=ix['evidence']
    cfg={k:v for k,v in guide.items() if k not in ('project','map','headings')}
    check_structure(cfg,ix,core)
    routes=check_paths(cfg,ix,core,b['scenes'],b)
    check_diagnosis(cfg,ix,core)
    if source_root is not None:
        cfg['symbols']=verify_symbols(source_root,cfg.get('symbols',{}))
    rules=cfg['rules']
    if not rules:word(cfg.get('gap'),'Missing reason for omitting numeric exercises')
    else:need('gap' not in cfg,'Use rules or gap')
    proofs={}
    for k,rule in items(rules,'rules'):
        proofs[k]=calc['check'](rule,k,(fields,texts,seq,valid,word))
        references(rule,ev,k)
        need(rule['node'] in ix['nodes'] and rule['object'] in core['atlas']['objects'],'Invalid rule target '+k)
    diff=None
    if previous is not None:
        earlier=archive['check'](previous)
        need(graph['project']==previous['project'] and previous['version']!=graph['version'],
             'Expected two distinct snapshots of one project')
        diff=dict(previous=previous['version'],groups=archive['changes'](ix,earlier))
    headings=guide.get('headings',{})
    need(isinstance(headings,dict) and set(headings)<={row[0] for row in PAGES},'Unknown heading')
    current={p['type']:p for p in core['pages']}
    pages=[]
    for k,label,scope,title in PAGES:
        if k in ('blueprint','architecture'):
            scope,title=current[k]['scope'],current[k]['title']
        if k in headings:
            row=headings[k]
            fields(row,'title scope',where=k)
            word(row['scope'],k)
            bp['pair'](row['title'],k)
            scope,title=row['scope'],row['title']
        pages.append(dict(type=k,label=label,title=title,scope=scope))
    b.update(title=pages[0]['title'],topic=pages[0]['label'],scope=pages[0]['scope'])
    core['pages']=pages
    # Sorting object keys makes builds reproducible. Preserve intentional reading order separately.
    order={k:list(ix[k]) for k in ('paths','nodes','findings')}
    order.update({k:list(cfg.get(k,{})) for k in ('features','flows','rules','cases','revisions')})
    order['objects']=list(core['atlas']['objects'])
    core['explore']=dict(cfg=cfg,ix=ix,order=order,paths=routes,diff=diff,scope=graph['scope'],title=graph['title'],
                         trials=proofs)
    raw=json.dumps(core,ensure_ascii=False,allow_nan=False)
    need(not bp['PRIVATE'].search(raw) and not archive['PRIVATE'].search(raw),'Review private paths and credentials')
    counts.update(pages=len(pages),actions=len(ix['nodes']),paths=len(routes),sourcesMap=len(ev),
                  flows=len(order['flows']),uses=len(cfg['uses']),rules=len(proofs),
                  cases=len(order['cases']),findings=len(ix['findings']),
                  symbols=sum(len(v) for v in cfg.get('symbols',{}).values()))
    return b,core,counts


def render(b,core,logo=None):
    parts=['deck','architecture','data','explorer','journey','lineage','diagnosis']
    if core['explore']['cfg']['rules']:parts.append('rules')
    def join(ext):
        names=parts+(['report'] if ext=='css' else ['connect'])
        return '\n'.join((assets/(name+'.'+ext)).read_text(encoding='utf-8') for name in names)
    nav='<nav id="chapters" aria-label="拆解视图">'
    for i,pg in enumerate(core['pages'],1):
        current=' aria-current="page"' if i==1 else ''
        nav+=f'<button type="button" data-page-key="{pg["type"]}" data-pv-slide="{i}"{current}><small>{i:02}</small><span>{escape(pg["label"])}</span></button>'
    extra=dict(core=core,nav=nav+'</nav>',css=join('css'),js=join('js'),main=(assets/'deck.html').read_text(encoding='utf-8'))
    return bp['make'](b,logo,None,extra=extra)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('guide',type=Path)
    ap.add_argument('output',type=Path,nargs='?')
    for option in ('base','map','table','previous','logo'):
        ap.add_argument('--'+option,type=Path)
    ap.add_argument('--check',action='store_true',help='assemble in memory, without writing')
    ap.add_argument('--impact',metavar='NODE')
    ap.add_argument('--source-root',type=Path,help='Recheck only the approved Python files and symbols below this directory')
    a=ap.parse_args()
    def read(file):return bp['load'](file) if file else None
    try:
        b,core,report=compile_explorer(read(a.guide),read(a.base),read(a.map),a.table,read(a.previous),a.source_root)
        if a.source_root:report['sourceMatches']=report['symbols']
        if a.impact:report['impact']=archive['impact'](core['explore']['ix'],a.impact)
        if core['explore']['diff']:report['changes']=core['explore']['diff']
        body=render(b,core,a.logo.read_bytes() if a.logo else None).encode('utf8')
        if not a.check:
            need(a.output and a.output.suffix.lower()=='.html' and not a.output.is_symlink(),'Choose a new HTML file')
            a.output.parent.mkdir(parents=True,exist_ok=True)
            with a.output.open('xb') as dest:dest.write(body)
        print(json.dumps(dict(report,bytes=len(body)),ensure_ascii=False))
    except SyntaxError:
        ap.error('Invalid syntax in selected Python file')
    except (ValueError,OSError,TypeError,KeyError,IndexError,AttributeError,ArithmeticError,
            RecursionError,base['aggregates']['csv'].Error) as exc:
        ap.error(str(exc) or 'Malformed explorer input')


if __name__=='__main__':
    main()
