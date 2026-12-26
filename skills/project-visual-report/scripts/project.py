"""Build a linked, offline project overview. Python 3.9+, standard library."""
from collections import defaultdict, deque
from pathlib import Path
from html import escape
import argparse
import json
import runpy
import re

HERE=Path(__file__).resolve().parent
ASSETS=HERE.parent/'assets'
bp=runpy.run_path(str(HERE/'blueprint.py'))
aggregates=runpy.run_path(str(HERE/'aggregates.py'))
need,fields,seq,word,texts,pair=(bp[k] for k in ('need','fields','seq','word','texts','pair'))
STATUS=('已实现','已验证','模拟验证','设计中','待核','虚构示例')
CONNECTION=('流程','依赖','读取','写入','授权','建议','关联','待核')
BIND=re.compile(r'\{\{([a-z][a-z0-9_-]*)\.(left|right|diff|signed|abs|numA|numB|denA|denB)\}\}')


def valid(key):
    return isinstance(key,str) and bp['IDENT'].fullmatch(key) and key not in ('constructor','prototype')


def reference(items, choices, where):
    need(isinstance(items,list) and items and all(valid(k) and k in choices for k in items)
         and len(set(items))==len(items), 'Bad, empty or duplicate reference in '+where)


def bind(item, stats):
    """Only typed metric tokens are expanded, never arbitrary expressions."""
    def subst(m):
        k,slot=m.groups()
        need(k in stats,'Unknown metric token '+k)
        v=stats[k][{'left':0,'right':1,'diff':2,'signed':2,'abs':2,'numA':3,'denA':4,'numB':5,'denB':6}[slot]]
        need(v is not None,'Undefined metric in copied claim '+k)
        if slot=='signed':
            delta=aggregates['direction'](stats[k])
            if delta and not float(v):
                places=len(str(v).partition('.')[2])
                bound='0.'+'0'*(places-1)+'1' if places else '1'
                return ('↑' if delta>0 else '↓')+'<'+bound
            return (('+' if delta>0 else '')+str(v)).replace('-','−')
        return str(v).lstrip('-') if slot=='abs' else str(v)
    if isinstance(item,dict):
        return {k:bind(v,stats) for k,v in item.items()}
    if isinstance(item,list):
        return [bind(x,stats) for x in item]
    if isinstance(item,str):
        value=BIND.sub(subst,item)
        need('{{' not in value,'Unresolved display token')
        return value
    return item


def dictionary(p):
    objects, joins=p['objects'], seq(p['joins'],'joins')
    need(isinstance(objects,dict) and objects,'Provide a public dictionary')
    adjacent=defaultdict(list)
    keys=set()
    for k,obj in objects.items():
        need(valid(k),'Invalid dictionary ID')
        props='label group grain key fields source update access note quality'
        fields(obj,props,where=k)
        texts(obj,props,k)
    for index,j in enumerate(joins):
        fields(j,'a b ratio on check status','bridge',f'join {index}')
        texts(j,'a b ratio on check status')
        a,b=j['a'],j['b']
        need(a in objects and b in objects and a!=b and (a,b) not in keys,'Bad data relationship '+a+'/'+b)
        need(j['ratio'] in ('1:1','1:N','N:1','N:M','待核') and j['status'] in ('实证','概念','待核','虚构示例'),'Invalid cardinality or evidence')
        if j['ratio']=='N:M':
            need(j.get('bridge') in objects and j['bridge'] not in (a,b),'Many-to-many needs a separate bridge')
        else:
            need('bridge' not in j,'Unexpected bridge')
        for end in [a,b]:
            adjacent[end].append(index)
        keys.add((a,b))
    for j in joins:
        if j.get('bridge'):
            mid=j['bridge']
            need((j['a'],mid) in keys and (mid,j['b']) in keys,'Missing bridge relationships')
    need(objects.keys()==adjacent.keys(),'Isolated dictionary object')
    return {'objects':objects,'joins':joins,'adjacent':dict(adjacent)}


def network(p,b,objects):
    a=p['architecture']
    fields(a,'layers modules edges starts')
    layers, modules, links = seq(a['layers'],'architecture.layers',2),a['modules'],seq(a['edges'],'architecture.edges')
    need(isinstance(modules,dict) and all(valid(k) for k in modules),'Bad module identifiers')
    scenes=b['scenes']
    need(isinstance(a['starts'],dict) and a['starts'].keys()==scenes.keys(),'One route per scene')
    all_nodes={n['id'] for layer in b['layers'] for n in layer['nodes']}
    level={}
    for i,row in enumerate(layers):
        fields(row,'name hint ids')
        texts(row,'name hint')
        reference(row['ids'],modules,'technical layer')
        for mid in row['ids']:
            need(mid not in level,'Module assigned twice '+mid)
            level[mid]=i
    need(level.keys()==modules.keys(),'Unplaced module')
    by_object=defaultdict(list)
    by_node=defaultdict(list)
    for key,mod in modules.items():
        titles='label hint summary status source proof'
        fields(mod,titles+' nodes objects','',key)
        texts(mod,titles,key)
        need(mod['status'] in STATUS and mod['proof'] in b['evidence'],'Invalid status or evidence '+key)
        reference(mod['objects'],objects,key+' objects')
        reference(mod['nodes'],all_nodes,key+' nodes')
        for k in mod['objects']: by_object[k].append(key)
        for k in mod['nodes']: by_node[k].append(key)
    pairs, children=set(),defaultdict(list)
    for i,e in enumerate(links):
        fields(e,'a b kind reason','only','dependency')
        texts(e,'a b kind reason')
        u,v=e['a'],e['b']
        need(u in modules and v in modules and level[v]==level[u]+1,'Use adjacent layers for '+u+'/'+v)
        need((u,v) not in pairs and e['kind'] in CONNECTION,'Duplicate or unsupported technical relation')
        if 'only' in e:reference(e['only'],scenes,'edge scope')
        if '待核' in (modules[u]['status'],modules[v]['status']):
            need(e['kind']=='待核','Unverified dependency must stay tentative')
        children[u].append(i)
        pairs.add((u,v))
    routes,owners,visited={},defaultdict(list),set()
    for scene,selection in a['starts'].items():
        pair(selection,'entry + focus')
        entry,focus=selection
        need(level.get(entry)==0,'Unknown entry '+scene)
        q=deque([entry])
        nodes,arcs,used=[],[],set()
        while q:
            key=q.popleft()
            if key in used: continue
            nodes.append(key)
            owners[key].append(scene)
            used.add(key)
            for i in children[key]:
                e=links[i]
                if 'only' in e and scene not in e['only']:continue
                arcs.append(i)
                visited.add(i)
                q.append(e['b'])
        need(focus in used and {level[k] for k in used}==set(range(len(layers))),'Broken route or focus '+scene)
        related={n for e in scenes[scene]['edges'] for n in e[:2]}
        need(related.intersection(modules[focus]['nodes']),'Focus lacks a connection to blueprint '+scene)
        routes[scene]=dict(ids=nodes,links=arcs,focus=focus)
    need(owners.keys()==modules.keys() and len(visited)==len(links),'Unreachable module or edge')
    return dict(layers=layers,modules=modules,edges=links,routes=routes,owners=dict(owners),
                uses=dict(by_object),implements=dict(by_node))


def compile_project(p,table=None,*,report_context=None):
    fields(p,'version blueprint pages objects','architecture sceneObjects joins analysis events')
    need(p['version'] in ('3.0','3.0-a2'),'Expected project version 3.0 or 3.0-a2')
    pages=seq(p['pages'],'pages',1 if report_context is not None else 2)
    for pg in pages:
        fields(pg,'type label title scope')
        pair(pg['title'],'page title')
        texts(pg,'type label scope')
    kinds=[pg['type'] for pg in pages]
    need(kinds[0]=='blueprint' and set(kinds)<={'blueprint','architecture','data'} and
         len(set(kinds))==len(kinds),'Start with blueprint and add distinct component pages')
    show_tech,show_data='architecture' in kinds,'data' in kinds
    if show_data:
        need('joins' in p and 'analysis' in p,'Data view requires joins and analysis, or an explicit analysis gap')
        atlas=dictionary(p)
    else:
        names={}
        need(isinstance(p['objects'],dict) and p['objects'],'Missing object names')
        for k,obj in p['objects'].items():
            need(valid(k) and isinstance(obj,dict),'Invalid object')
            word(obj.get('label'),k)
            names[k]={'label':obj['label']}
        atlas={'objects':names}
    if 'analysis' in p:
        stats=aggregates['prepare'](p['analysis'],atlas['objects'],table)
    else:
        need(table is None,'Unexpected paired table')
        stats={}
    resolved={m['id']:stats['cells']['-1,-1']['v'][i] for i,m in enumerate(stats.get('metrics',[]))}
    b=bind(p['blueprint'],resolved)
    if isinstance(b,dict) and 'layers' in b:
        b.update(title=pages[0]['title'],topic=pages[0]['label'],scope=pages[0]['scope'])
    counts=bp['validate'](b)
    goals={g['id'] for g in b['layers'][0]['nodes']}
    referenced=[m['goal'] for m in stats.get('metrics',[]) if 'goal' in m]
    if referenced:reference(referenced,goals,'metric goals')
    if 'architecture' in p:
        need('sceneObjects' not in p,'Focus already defined by architecture')
        arch=network(p,b,atlas['objects'])
        anchors={k:arch['modules'][v['focus']]['objects'][0] for k,v in arch['routes'].items()}
    else:
        need(not show_tech,'Missing architecture')
        anchors=p.get('sceneObjects')
        if not show_data and anchors is None:anchors={k:next(iter(atlas['objects'])) for k in b['scenes']}
        need(isinstance(anchors,dict) and anchors.keys()==b['scenes'].keys()
             and all(v in atlas['objects'] for v in anchors.values()),'One known entry object per scene')
        arch={}
    if report_context is not None:
        # For validation and binding only. The public bundle below excludes unselected views.
        report_context.update(stats=stats,arch=arch)
    if not show_tech:
        # Keep the scene entry points and discard omitted implementation details.
        arch={'anchors':anchors}
    events=p.get('events',[])
    need(isinstance(events,list),'Events must be a list')
    used=set()
    for event in events:
        fields(event,'object proof title')
        texts(event,'object proof title')
        ref=b['evidence'].get(event['proof'],{})
        need(event['object'] in atlas['objects'] and ref.get('rows') and event['object'] not in used,'Invalid event reference')
        used.add(event['object'])
    # Omit raw source records. Only the declared views are mounted.
    bundle=dict(pages=pages,arch=arch,atlas=atlas)
    if 'data' in kinds:
        bundle.update(stats=stats,events=events)
    need(not bp['PRIVATE'].search(json.dumps(bundle,ensure_ascii=False,allow_nan=False)),'Private path or credential in public model')
    counts.update(pages=len(kinds),modules=len(arch.get('modules',{})),dependencies=len(arch.get('edges',[])),
                  objects=len(atlas['objects']),joins=len(atlas.get('joins',[])),metrics=len(stats.get('metrics',[])),
                  pairs=stats.get('cells',{}).get('-1,-1',{}).get('n',0))
    return b,bundle,counts


def render(b,core,logo=None,talk=None):
    pages=core['pages']
    parts=['deck']+[pg['type'] for pg in pages[1:]]
    def join(ext):
        return '\n'.join((ASSETS/(name+'.'+ext)).read_text(encoding='utf-8') for name in parts)
    nav='<nav id="chapters" aria-label="页面">'
    for i,pg in enumerate(pages,1):
        current=' aria-current="page"' if i==1 else ''
        nav+=f'<button type="button" data-page-key="{pg["type"]}" data-pv-slide="{i}"{current}><small>0{i}</small><span>{escape(pg["label"])}</span></button>'
    nav+='</nav>'
    extra=dict(core=core,nav=nav,css=join('css'),js=join('js'),main=(ASSETS/'deck.html').read_text(encoding='utf-8'))
    return bp['make'](b,logo,talk,extra=extra)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('model',type=Path)
    cli.add_argument('output',type=Path,nargs='?')
    cli.add_argument('--table',type=Path,help='paired UTF-8 CSV, used only during compilation')
    cli.add_argument('--logo',type=Path)
    cli.add_argument('--talk',type=Path)
    cli.add_argument('--check',action='store_true')
    a=cli.parse_args()
    try:
        b,core,counts=compile_project(bp['load'](a.model),a.table)
        if not a.check or a.talk or a.logo:
            talk=bp['load'](a.talk) if a.talk else None
            if talk:need(not bp['PRIVATE'].search(json.dumps(talk,ensure_ascii=False)),'Check talk plan privacy')
            html=render(b,core,a.logo.read_bytes() if a.logo else None,talk)
            body=html.encode('utf-8')
            counts['bytes']=len(body)
            if not a.check:
                need(a.output and a.output.suffix.lower()=='.html' and not a.output.is_symlink(),'Choose a new .html path')
                a.output.parent.mkdir(parents=True,exist_ok=True)
                with a.output.open('xb') as dest:
                    dest.write(body)
        print(json.dumps(counts))
    except (ValueError,OSError,TypeError,KeyError,IndexError,AttributeError,ArithmeticError,aggregates['csv'].Error) as e:
        cli.error(str(e))


if __name__=='__main__':
    main()
