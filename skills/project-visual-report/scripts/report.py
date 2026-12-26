"""Compile one or more linked offline reports from reviewed project inputs."""
import argparse
from copy import deepcopy
from html import escape
import json
from pathlib import Path
import re
import runpy

HERE=Path(__file__).resolve().parent
core=runpy.run_path(str(HERE/'project.py'))
bp=core['bp']
assets=core['ASSETS']
need,fields,seq,word,texts,pair=(bp[k] for k in ('need','fields','seq','word','texts','pair'))
valid=core['valid']
BASIC=('blueprint','architecture','data')
SPECIAL=('cover','value','loop','feature','team','review','close')
KINDS=BASIC+SPECIAL+('custom',)


def ids(items, where):
    names=[x.get('id') for x in seq(items,where)]
    need(all(valid(s) for s in names) and len(names)==len(set(names)),where+': missing or duplicate id')
    return names


def visible(x,flags):
    """An explicit boolean flag controls inclusion. No expressions or code in the model."""
    if isinstance(x,list):
        out=[]
        for item in x:
            if isinstance(item,dict) and 'when' in item:
                flag=item['when']
                need(flag in flags,'Unknown display condition '+str(flag))
                if not flags[flag]:continue
                item={k:v for k,v in item.items() if k!='when'}
            out.append(visible(item,flags))
        return out
    if isinstance(x,dict):return {k:visible(v,flags) for k,v in x.items()}
    return x


def page_key(pg):
    key=pg.get('id',pg['type'])
    need(valid(key),'Invalid page id')
    need(pg['type'] in KINDS and (key==pg['type'] or (key not in KINDS and pg['type'] not in BASIC)),
         'Use fixed keys for blueprint, architecture and data')
    need(pg['type']!='custom' or key!='custom','Name custom pages explicitly')
    return key


def combine(base,story):
    """Add a small chapter plan to a reviewed project without restating its business facts."""
    fields(base,'version blueprint pages objects','architecture sceneObjects joins analysis events')
    fields(story,'version pages editions')
    need(base['version'] in ('3.0','3.0-a2'),'Base must be a 3.0 or 3.0-a2 project')
    existing={pg['type']:pg for pg in seq(base['pages'],'base pages')}
    need(len(existing)==len(base['pages']) and set(existing)<=set(BASIC),'Invalid base chapters')
    pages=[{**existing.get(pg['type'],{}),**pg} for pg in seq(story['pages'],'report chapters')]
    return {**base,**story,'pages':pages}


def program(spec,edition):
    pages=seq(spec['pages'],'pages',2)
    keys=[page_key(pg) for pg in pages]
    need(len(keys)==len(set(keys)),'Repeated page key')
    selected=spec['editions'][edition]
    fields(selected,'order','flags routes adapt custom review',edition)
    order=seq(selected['order'],'order',2)
    need(len(order)==len(set(order)) and set(order)<=set(keys),'Unknown or duplicate chapter')
    flags=selected.get('flags',{})
    need(isinstance(flags,dict) and all(valid(k) and type(v) is bool for k,v in flags.items()),'Expected boolean flags')
    entered=visible([pages[keys.index(k)] for k in order],flags)
    active=[page_key(pg) for pg in entered]
    need('blueprint' in active and len(active)>=2,'Choose blueprint and at least one other chapter')
    for pg in pages:
        key=page_key(pg)
        if pg.get('speech',{}).get('priority',2)<2:
            need(key in active,'Cannot hide required chapter '+key)
    return entered,selected


def schedule(pages,profile):
    """Turn stable page IDs into the original v2.6 slide numbers exactly once."""
    order=[page_key(p) for p in pages]
    voice=[]
    for pg in pages:
        key=page_key(pg)
        need('speech' in pg,'Add public cues for '+key+' or use --browse')
        need(isinstance(pg['speech'],dict) and 'title' not in pg['speech'],'Use the chapter label for the speech title')
        voice.append({'title':pg['label'],**pg['speech']})
    routes=deepcopy(profile.get('routes',[]))
    for route in routes:
        for row in route['steps']:
            need(len(row)==6 and row[0] in order,'Unknown or hidden page in a route')
            row[0]=order.index(row[0])+1
    return dict(pages=voice,routes=routes,**{k:profile[k] for k in ('adapt','custom','review') if k in profile})


def check_page(pg,b,model,keys):
    kind,key=pg['type'],page_key(pg)
    fields(pg,'type label title scope','id speech content',key)
    pair(pg['title'],key+' title')
    texts(pg,'label scope',key)
    if kind in BASIC:
        need('content' not in pg,'Basic chapters use shared model data')
        return
    cfg=pg['content']
    need(isinstance(cfg,dict),'Expected object in '+key)
    scenes=b['scenes']
    modules=model['arch'].get('modules',{})
    objects=model['atlas']['objects']
    metrics={v['id'] for v in model.get('stats',{}).get('metrics',[])}
    def refs(x):
        for name,choices in [('proof',b['evidence']),('scene',scenes),('module',modules),('object',objects),('metric',metrics),('page',keys)]:
            if name in x:need(x[name] in choices,key+': unknown '+name+' '+str(x[name]))
        if 'scene' in x and 'module' in x:
            need(x['module'] in model['arch']['routes'][x['scene']]['ids'],key+': module outside scene')
    if kind=='value':
        fields(cfg,'roles outcomes note')
        word(cfg['note'],key)
        roles=ids(cfg['roles'],'roles')
        for role in cfg['roles']:
            fields(role,'id label hint actions')
            texts(role,'label hint')
            for a in seq(role['actions'],'actions'):
                fields(a,'label pain scene','module')
                texts(a,'label pain')
                refs(a)
        represented=set()
        for row in seq(cfg['outcomes'],'outcomes'):
            fields(row,'name caption scope roles proof scene','metric before after delta')
            texts(row,'name caption scope')
            refs(row)
            core['reference'](row['roles'],roles,'outcome roles')
            represented.update(row['roles'])
            if 'metric' not in row:texts(row,'before after delta')
            else:need(not any(k in row for k in ['before','after','delta']),'Metric rows take their numbers directly from aggregates')
        need(represented==set(roles),'At least one result per visible role')
    if kind=='loop':
        fields(cfg,'cases','interval')
        ms=cfg.get('interval',3400)
        need(type(ms) is int and 1200<=ms<=30000,'Playback interval should be between 1200 and 30000 milliseconds')
        ids(cfg['cases'],'traces')
        owned=set()
        for case in cfg['cases']:
            mapped=set()
            fields(case,'id label ref title scenes proof summary limit steps')
            texts(case,'label ref title summary limit')
            refs(case)
            core['reference'](case['scenes'],scenes,'case scenes')
            need(not owned.intersection(case['scenes']),'Ambiguous default trace')
            owned.update(case['scenes'])
            proof=b['evidence'][case['proof']]
            for s in seq(case['steps'],'steps',2):
                fields(s,'label actor action time detail result','module object rows')
                texts(s,'label actor action time detail result')
                refs(s)
                if 'rows' in s:
                    need(all(type(i) is int and 0<=i<len(proof.get('rows',[]))
                             for i in seq(s['rows'],'event row references')),'Unknown event row')
                    need(not mapped.intersection(s['rows']) and len(set(s['rows']))==len(s['rows']),'Duplicate event row')
                    mapped.update(s['rows'])
    if kind=='cover':
        fields(cfg,'intro authors facts','dial')
        texts(cfg,'intro authors')
        for x in seq(cfg['facts'],'cover facts'):
            fields(x,'label value proof','scene metric page')
            texts(x,'label value')
            refs(x)
            need(not ('metric' in x and 'page' in x),'Pick one fact target')
            need(x.get('page')!=key,'Self-reference in cover fact')
        if 'dial' in cfg:
            d=cfg['dial']
            fields(d,'label amount total unit marks proof','page basis scene')
            if 'basis' in d:word(d['basis'],'dial basis')
            texts(d,'label unit')
            need(type(d['amount']) is int and type(d['total']) is int and 0<=d['amount']<=d['total'] and d['total']>0,'Invalid proportion')
            for mark in seq(d['marks'],'dial marks'):pair(mark,'dial mark')
            refs(d)
            need(d.get('page')!=key,'Self-reference in dial')
    if kind=='feature':
        fields(cfg,'items note')
        word(cfg['note'],key)
        for item in seq(cfg['items'],'features'):
            fields(item,'label status scene intro question finding points proof','module')
            texts(item,'label status intro question finding')
            refs(item)
            for x in seq(item['points'],'points'):pair(x,'feature point')
    if kind=='team':
        fields(cfg,'people common source')
        texts(cfg,'common source')
        for item in seq(cfg['people'],'people'):
            fields(item,'name area work')
            texts(item,'name area')
            for x in seq(item['work'],'work'):
                fields(x,'label action proof','scene module')
                texts(x,'label action')
                refs(x)
    if kind=='review':
        fields(cfg,'lessons note')
        word(cfg['note'],key)
        for x in seq(cfg['lessons'],'lessons'):
            fields(x,'title observation change next proof','scene')
            texts(x,'title observation change next')
            refs(x)
    if kind=='close':
        fields(cfg,'message signature questions')
        texts(cfg,'message signature')
        for x in seq(cfg['questions'],'questions'):
            fields(x,'label page','scene proof metric module object')
            word(x['label'],key)
            refs(x)
            need(x['page']!=key,'Self-reference in question')
            need(len(set(x)&{'metric','module','object'})<=1,'Pick one question target')
            for k,target in [('metric','data'),('object','data'),('module','architecture')]:
                if k in x:need(x['page']==target,'Wrong question target for '+k)

def compile_report(spec,edition,table=None,browse=False,*,_cache=None):
    fields(spec,'version blueprint pages objects editions','architecture sceneObjects joins analysis events')
    need(spec['version'] in ('3.0','3.0-b1'),'Expected report version 3.0 or 3.0-b1')
    editions=spec['editions']
    need(isinstance(editions,dict) and editions and all(valid(k) for k in editions),'Use stable edition IDs')
    need(edition in editions,'Choose one of '+', '.join(editions))
    pages,profile=program(spec,edition)
    bp_page=next(pg for pg in pages if pg['type']=='blueprint')
    simple=[bp_page]+[pg for kind in BASIC[1:] for pg in pages if pg['type']==kind]
    merged={k:v for k,v in spec.items() if k not in ('version','editions','pages')}
    merged['version']='3.0'
    merged['pages']=[{k:pg[k] for k in ('type','label','title','scope')} for pg in simple]
    # One in-memory cache per invocation, never shared between projects or table revisions.
    cache={} if _cache is None else _cache
    signature=json.dumps(merged['pages'],sort_keys=True,ensure_ascii=False,allow_nan=False)
    if signature not in cache:
        context={}
        base=core['compile_project'](merged,table,report_context=context)
        cache[signature]=(*base,context)
    b,model,counts,context=cache[signature]
    b,model,counts=dict(b),dict(model),dict(counts)
    stats=context['stats']
    values={m['id']:stats['cells']['-1,-1']['v'][i] for i,m in enumerate(stats.get('metrics',[]))}
    compiled=core['bind'](pages,values)
    keys=[page_key(pg) for pg in compiled]
    check_model={**model,**context}
    for pg in compiled:
        check_page(pg,b,check_model,keys)
    overview=next(pg for pg in compiled if pg['type']=='blueprint')
    b.update(title=overview['title'],topic=overview['label'],scope=overview['scope'])
    if 'data' not in keys:
        # Value-only editions get totals for the named rows, never the cross-tabulation or the pairs.
        chosen={row['metric'] for pg in compiled if pg['type']=='value'
                for row in pg['content']['outcomes'] if 'metric' in row}
        if chosen:
            metrics=[{k:m[k] for k in ('id','op','unit','better')} for m in stats['metrics'] if m['id'] in chosen]
            for metric in metrics:
                # A high-level summary retains direction, not the hidden raw pair totals.
                metric['direction']=core['aggregates']['direction'](values[metric['id']])
            model['stats']={'metrics':metrics,'cells':{'-1,-1':{'v':[values[m['id']][:3] for m in metrics]}}}
            counts['summaryMetrics']=len(metrics)
    model['pages']=[dict(type=page_key(pg),kind=pg['type'],label=pg['label'],title=pg['title'],scope=pg['scope'],
                         **({'content':pg['content']} if 'content' in pg else {})) for pg in compiled]
    model['report']=True
    model['edition']=edition
    need(not bp['PRIVATE'].search(json.dumps(model,ensure_ascii=False,allow_nan=False)),'Remove sensitive strings in public content')
    counts.update(edition=edition,pages=len(compiled))
    plan=None if browse else schedule(compiled,profile)
    return b,model,plan,counts


def render(b,model,plan,addons=None,logo=None):
    pages=model['pages']
    addons=addons or {}
    def files(ext):
        parts=['deck','report']
        pieces=[]
        for pg in pages:
            kind=pg['kind']
            if kind=='blueprint':continue
            if kind=='custom':
                name=pg['type']
                need(name in addons,'Explicitly include trusted extension '+name)
                code=addons[name][ext].read_text(encoding='utf-8-sig')
                need(not re.search(r'</(?:style|script)\b',code,re.I) and not bp['PRIVATE'].search(code),'Unsafe text in extension')
                if ext=='js':
                    need(code.strip(),'Empty extension')
                    code+='\n;if(typeof window.ProjectViews['+json.dumps(name)+']!=="function")throw Error("Missing page factory: '+name+'");'
                pieces.append(code)
                continue
            group='bookends' if kind in ('cover','close') else 'narrative' if kind in ('team','feature','review') else kind
            if group not in parts:parts.append(group)
        return '\n'.join([(assets/(name+'.'+ext)).read_text(encoding='utf8') for name in parts]+pieces)
    nav='<nav id="chapters" aria-label="汇报章节" data-length="'+str(len(pages))+'">'
    for i,pg in enumerate(pages,1):
        current=' aria-current="page"' if i==1 else ''
        nav+=f'<button type="button" data-page-key="{pg["type"]}" data-pv-slide="{i}"{current}><small>{i:02}</small><span>{escape(pg["label"])}</span></button>'
    nav+='</nav>'
    extra=dict(core=model,nav=nav,css=files('css'),js=files('js'),main=(assets/'deck.html').read_text(encoding='utf8'))
    page=bp['make'](b,logo,plan,extra=extra)
    return page


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model',type=Path)
    parser.add_argument('output',type=Path,nargs='?')
    parser.add_argument('--base',type=Path,help='optional reviewed project when model contains just a chapter plan')
    parser.add_argument('--edition',help='edition ID, defaults to the first')
    parser.add_argument('--all',action='store_true',help='write every edition to a NEW directory')
    parser.add_argument('--table',type=Path,help='trusted paired UTF-8 CSV')
    parser.add_argument('--logo',type=Path,help='authorized PNG brand mark')
    parser.add_argument('--browse',action='store_true',help='omit the public presentation assistant')
    parser.add_argument('--addon',nargs=3,action='append',metavar=('PAGE_ID','TRUSTED_JS','STYLE_CSS'))
    parser.add_argument('--check',action='store_true',help='validate and assemble in memory without writing')
    a=parser.parse_args()
    try:
        spec=bp['load'](a.model)
        if a.base:spec=combine(bp['load'](a.base),spec)
        need(not(a.all and a.edition),'Choose --all or --edition')
        pick=list(spec['editions']) if a.all else [a.edition or next(iter(spec['editions']))]
        need(pick and (a.output or a.check),'No output selected')
        if not a.check:
            need(not a.output.exists() and not a.output.is_symlink(),'Choose a new output path')
            need(a.all or a.output.suffix.lower()=='.html','Choose an HTML file')
        logo=a.logo.read_bytes() if a.logo else None
        addons={}
        for name,js,css in (a.addon or []):
            need(valid(name) and name not in addons,'Bad extension name')
            addons[name]={'js':Path(js),'css':Path(css)}
        results=[]
        cache={}
        for key in pick:
            b,model,plan,counts=compile_report(spec,key,a.table,a.browse,_cache=cache)
            body=render(b,model,plan,addons,logo).encode('utf8')
            counts.update(bytes=len(body),routes=len(plan['routes']) if plan else 0)
            results.append((key,counts,body))
        if not a.check:
            if a.all:a.output.mkdir(parents=True,exist_ok=False)
            else:a.output.parent.mkdir(parents=True,exist_ok=True)
        for name,counts,body in results:
            if not a.check:
                target=a.output/(name+'.html') if a.all else a.output
                with target.open('xb') as dest:dest.write(body)
            print(json.dumps(counts))
    except (ValueError,OSError,TypeError,KeyError,IndexError,AttributeError,ArithmeticError,
            StopIteration,core['aggregates']['csv'].Error) as exc:
        parser.error(str(exc) or 'Empty or malformed report')


if __name__=='__main__':
    main()
