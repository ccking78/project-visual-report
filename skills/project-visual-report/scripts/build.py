"""Compile one reviewed, public-facing JSON document into a self-contained HTML file."""
import argparse
import html
import json
from pathlib import Path
import re

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
TYPES = {'story','map','value','architecture','data','loop'}
ID = re.compile(r'[a-z][a-z0-9_-]{0,47}')
PRIVATE = re.compile(r'(?:\b[A-Za-z]:[\\/]|/(?:home|Users)/|sk-[\w-]{18,}|-----BEGIN .*PRIVATE KEY|Bearer\s+[\w.-]{12,})',re.I)

def demand(ok, msg):
    if not ok:
        raise ValueError(msg)

def fields(obj, keys, where):
    demand(isinstance(obj,dict), f'{where} 需要对象')
    for k in keys.split():
        demand(isinstance(obj.get(k),str) and obj[k].strip(),f'{where}.{k} 需要非空文本')

def many(obj,k,where,minimum=1):
    items = obj.get(k)
    demand(isinstance(items,list) and len(items)>=minimum, f'{where}.{k} 至少需要 {minimum} 项')
    return items

def distinct(keys, scope):
    demand(all(isinstance(k,str) and ID.fullmatch(k) for k in keys), f'{scope} ID 需要小写英文字母开头')
    demand(len(keys)==len(set(keys)),f'{scope} ID 重复')
    return set(keys)

def prepare_dimensions(model, scenes):
    from runpy import run_path
    compile_model=run_path(str(Path(__file__).with_name('dimensions.py')))['prepare']
    return compile_model(model,scenes)

def validate(d):
    fields(d,'name label scope mode','项目')
    demand(d['mode'] in ('report','explore'),'mode 仅支持 report / explore')
    sources=d.get('sources',{})
    demand(isinstance(sources,dict) and all(isinstance(s,str) and s.strip() for s in sources.values()),'sources 需要 ID 到依据说明的映射')
    known=distinct(list(sources),'sources')
    used=set()
    scenes=many(d,'scenes','项目')
    ids=distinct([s.get('id') if isinstance(s,dict) else None for s in scenes],'scenes')

    def checkobj(obj,path,need='',links=False,fact=False):
        fields(obj,need,path)
        if links:
            for sid in many(obj,'scenes',path):
                demand(isinstance(sid,str) and sid in ids, f'{path} 引用了不存在的场景 {sid}')
        if 'refs' in obj:
            for ref in many(obj,'refs',path):
                demand(isinstance(ref,str) and ref in known, f'{path} 缺少依据 {ref}')
                used.add(ref)
        if fact or 'status' in obj:
            fields(obj,'status',path)
            demand(obj['status'] in ('已实现','已验证','模拟验证','设计中','待核','虚构示例'),f'{path} 状态未定义')
            demand(obj.get('refs') or obj['status'] in ('待核','设计中','虚构示例'),f'{path} 的成果需要 refs')

    for i,s in enumerate(scenes):
        at=f'scenes[{i}]'
        checkobj(s,at,'name goal actor pain action boundary',fact=True)
        extra=s.get('otherGoals',[])
        demand(isinstance(extra,list) and all(isinstance(t,str) and t.strip() for t in extra),f'{at}.otherGoals 需要文本列表')
        demand(len(set([s['goal'],*extra]))==1+len(extra),f'{at} 目标重复')
        for k in ('rules','data','systems','guards'):
            demand(all(isinstance(t,str) and t.strip() for t in many(s,k,at)),f'{at}.{k} 需要非空文本列表')
    pages=many(d,'pages','项目')
    compiled={}
    for i,p in enumerate(pages):
        loc=f'pages[{i}]'
        checkobj(p,loc,'label type title focus caption tip')
        typ=p['type']
        demand(typ in TYPES,f'{loc}.type 无效')
        if 'seconds' in p:
            demand(type(p['seconds']) is int and p['seconds']>0, f'{loc}.seconds 必须是正整数')
        if 'initial' in p:
            demand(p['initial'] in ids, f'{loc}.initial 场景缺失')
        if typ=='data' and 'model' in p:
            demand('lanes' not in p,'数据页 model 与 lanes 二选一')
            compiled[i]=prepare_dimensions(p['model'],ids)
            continue
        if typ=='map':
            continue
        key,required={'story':('cards','title text'),'architecture':('layers','name sub'),
                      'value':('rows','scene role feature pain metric note'),
                      'data':('lanes','title source align output check'),
                      'loop':('cases','title')}[typ]
        for j,v in enumerate(many(p,key,loc)):
            path=f'{loc}.{key}[{j}]'
            checkobj(v,path,required,typ in ('data','loop') or 'scenes' in v,typ in ('value','data','loop'))
            if typ=='value':
                demand(v['scene'] in ids,f'{path}.scene 场景缺失')
            if typ=='architecture':
                for k,m in enumerate(many(v,'items',path)):
                    checkobj(m,f'{path}.items[{k}]','title text',True)
            if typ=='loop':
                for k,m in enumerate(many(v,'steps',path,2)):
                    checkobj(m,f'{path}.steps[{k}]','title who text state','scenes' in m)
    demand(not known-used,'存在未引用的依据，请删去或绑定到对应内容 '+', '.join(sorted(known-used)))
    clean=dict(d,pages=[dict(page, model=compiled[i]) if i in compiled else page for i,page in enumerate(pages)])
    demand(not PRIVATE.search(json.dumps(clean,ensure_ascii=False)),'疑似个人路径或凭据，先脱敏再构建')
    return clean

def build(d, plan=None):
    d=validate(d)
    raw=json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('&',r'\u0026').replace('<',r'\u003c').replace('>',r'\u003e')
    def read(name):
        return (ASSETS/name).read_text(encoding='utf-8-sig')
    values={'TITLE':html.escape(d['name']+' · '+d['label']),'CSS':read('theme.css'),'JS':read('viewer.js'),'JSON':raw}
    if any(p['type']=='data' and 'model' in p for p in d['pages']):
        values['CSS']+='\n'+read('dimensions.css')
        values['JS']=read('dimensions.js')+'\n'+values['JS']
    from runpy import run_path
    mount = run_path(str(Path(__file__).with_name('finish.py')))['mount']
    helper = run_path(str(Path(__file__).with_name('talk.py')))
    plan = helper['legacy_plan'](d['pages']) if plan is None else plan
    helper['check'](plan)
    demand(len(plan['pages']) == len(d['pages']), '讲解页数与报告不符')
    if plan.get('routes'):
        budgets = {row[0]: sum(row[1:5]) for row in plan['routes'][0]['steps']}
        for i, page in enumerate(d['pages'], 1):
            demand('seconds' not in page or page['seconds'] == budgets.get(i), f'第 {i} 页的秒数与第一条路线冲突')
    result = mount(re.sub(r'@@(TITLE|CSS|JS|JSON)@@',lambda match:values[match[1]],read('shell.html')))
    return helper['attach'](result, plan, legacy=True)

def notes(d):
    pages=d['pages']
    result=['# '+d['name']+' · '+d['label'],d['scope']]
    if all('seconds' in p for p in pages):
        result.append('预计总时长 '+str(sum(p['seconds'] for p in pages))+' 秒')
    for i,p in enumerate(pages,1):
        fields(p,'speech cue',f'第 {i} 页的讲稿')
        sec=f" · {p['seconds']} 秒" if 'seconds' in p else ''
        result += [f"## {i}. {p['label']}{sec}",p['speech'],'**现场操作**  '+p['cue']]
    return '\n\n'.join(result)+'\n'

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('input',type=Path)
    ap.add_argument('output',type=Path)
    ap.add_argument('--talk',type=Path,help='公开演讲计划 JSON')
    ap.add_argument('--notes',type=Path,help='根据每页的 speech 和 cue 同步输出讲稿')
    ap.add_argument('--force',action='store_true',help='仅覆盖已获授权的同名输出')
    args=ap.parse_args()
    try:
        d=json.loads(args.input.read_text(encoding='utf-8-sig'))
        plan=None
        if args.talk:
            from runpy import run_path
            helper=run_path(str(Path(__file__).with_name('talk.py')))
            plan=helper['read_plan'](args.talk)
            helper['check'](plan)
            if args.notes and plan.get('routes'):
                rows=plan['routes'][0]['steps']
                demand([r[0] for r in rows]==list(range(1,len(d['pages'])+1)), '同步讲稿要求首路线按原顺序覆盖全部页')
                for page,row in zip(d['pages'],rows):
                    page.setdefault('seconds',sum(row[1:5]))
        note=notes(d) if args.notes else None
        for page in d['pages']:
            for key in ('speech','cue'):
                page.pop(key,None)
        body=build(d,plan)
        targets=[(args.output,body,'.html')]
        if args.notes:
            targets.append((args.notes,note,'.md'))
        for path,_,ext in targets:
            demand(path.resolve()!=args.input.resolve() and (not args.talk or path.resolve()!=args.talk.resolve()) and path.suffix.lower()==ext,'输出路径需要独立的 '+ext+' 文件')
            demand(args.force or not path.exists(),f'{path.name} 已存在，另选文件名或确认可覆盖')
        for path,text,_ in targets:
            path.parent.mkdir(parents=True,exist_ok=True)
            with path.open('w' if args.force else 'x',encoding='utf-8',newline='\n') as f:
                f.write(text)
        print(f"已生成 {len(d['pages'])} 页 · {len(d['scenes'])} 个场景 · {args.output.name}")
    except (KeyError,TypeError,ValueError,AttributeError,OSError) as e:
        ap.error(str(e))

if __name__=='__main__':
    main()
