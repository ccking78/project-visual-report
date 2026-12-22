"""Build a custom, fully authored offline presentation. No layout assumptions."""
from argparse import ArgumentParser
from html.parser import HTMLParser
import json
from pathlib import Path
import re

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
ID = re.compile(r'[a-z][a-z0-9_-]{0,63}\Z')

def require(value, msg):
    if not value:
        raise ValueError(msg)

class Inspect(HTMLParser):
    def __init__(self):
        super().__init__()
        self.nodes = set()
        self.targets = set()
        self.ids = set()
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            key = attrs['id']
            require(key and key not in self.ids, f'Duplicate or empty DOM id {key}')
            self.ids.add(key)
        if 'data-pv-id' in attrs:
            key = attrs['data-pv-id']
            require(ID.fullmatch(key or '') and key not in self.nodes, f'Duplicate or invalid node {key}')
            self.nodes.add(key)
        if 'data-pv-for' in attrs:
            keys = (attrs['data-pv-for'] or '').split()
            require(keys, 'Empty data-pv-for')
            self.targets.update(keys)
        if tag in ('img','script','source','iframe','audio','video','embed','link','object'):
            k = 'href' if tag=='link' else 'data' if tag=='object' else 'src'
            url = (attrs.get(k) or '').strip()
            require(not url or url.startswith(('data:', '#')),f'Non-embedded {tag} resource')
            require('srcset' not in attrs, 'Embed a single image instead of srcset')

def unique(pairs):
    obj = {}
    for key, value in pairs:
        require(key not in obj, f'Duplicate JSON key {key}')
        obj[key] = value
    return obj

def validate(markup, graph):
    scan = Inspect()
    scan.feed(markup)
    scan.close()
    if graph is None:
        require(not scan.targets and not scan.nodes, 'Supply --graph for linked components')
        return
    require(isinstance(graph,dict) and set(graph)=={'scenes'}, 'Expected one scenes object')
    scenes = graph['scenes']
    require(isinstance(scenes,dict) and scenes, 'No scenes')
    require(scan.targets <= set(scenes), f'Unknown associations {scan.targets-set(scenes)}')
    used = set()
    for sid, links in scenes.items():
        require(sid in scan.nodes and isinstance(links,list) and links, f'No node or relations for {sid}')
        seen, nodes = set(), {sid}
        for pair in links:
            require(isinstance(pair,list) and len(pair)==2 and all(isinstance(k,str) and k in scan.nodes for k in pair), f'Invalid edge at {sid}: {pair}')
            a,b = pair
            require(a!=b and (a,b) not in seen, f'Self or duplicate edge at {sid}: {pair}')
            seen.add((a,b))
            nodes.update(pair)
        found = {sid}
        while True:
            old = len(found)
            for a,b in seen:
                if a in found or b in found:
                    found.update((a,b))
            if len(found)==old:
                break
        require(nodes==found, f'Disconnected nodes at {sid}: {nodes-found}')
        used.update(nodes)
    require(scan.nodes==used, f'Nodes without relationships: {scan.nodes-used}')

def prepare_dimensions(model, scenes):
    from runpy import run_path
    compile_model=run_path(str(Path(__file__).with_name('dimensions.py')))['prepare']
    return compile_model(model,scenes)

def compose(page, graph=None, css=None, js=None, dimensions=None):
    marker_d='<!--pv:dimensions-->'
    if dimensions is not None:
        require(page.count(marker_d)==1, 'Place one <!--pv:dimensions--> inside the data section')
        model=prepare_dimensions(dimensions,set(graph['scenes']) if graph and 'scenes' in graph else None)
        payload=json.dumps(model,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<',r'\u003c')
        sheet=(ASSETS/'dimensions.css').read_text(encoding='utf-8')
        engine=(ASSETS/'dimensions.js').read_text(encoding='utf-8')
        binding=""";(()=>{
          const host=document.getElementById('pv-dimensions');
          const model=JSON.parse(document.getElementById('pv-dimensions-model').textContent);
          const ui=ProjectDimensions.mount(host,model,window.ProjectLens?.current);
          document.addEventListener('pv:change',e=>ui.follow(e.detail.scene));
        })();"""
        html=f'<style>{sheet}</style><section id="pv-dimensions"></section><script id="pv-dimensions-model" type="application/json">{payload}</script><script>{engine}\n{binding}</script>'
        page=page.replace(marker_d,html)
    else:
        require(marker_d not in page,'Missing --dimensions')
    marker = '<!--pv:lens-->'
    for key, value, tag in [('css',css,'style'),('js',js,'script')]:
        token = f'<!--pv:{key}-->'
        if value is not None:
            require(page.count(token)==1, f'Expected one {token}')
            require(not re.search(r'</'+tag+r'\s*>', value,re.I), f'Unexpected closing {tag}')
            page = page.replace(token,f'<{tag}>\n{value}\n</{tag}>')
        else:
            require(token not in page, f'Missing --{key}')
    if graph is not None:
        require(page.count(marker)==1, 'Place one <!--pv:lens--> before the application script')
        payload = json.dumps(graph,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
        lens = (ASSETS/'lens.js').read_text(encoding='utf-8-sig')
        page = page.replace(marker, f'<script id="pv-graph" type="application/json">{payload}</script>\n<script>{lens}</script>')
    else:
        require(marker not in page, 'Missing --graph')
    validate(page,graph)
    from runpy import run_path
    mount = run_path(str(Path(__file__).with_name('finish.py')))['mount']
    return mount(page) if '</head' in page.lower() and '</body' in page.lower() else page

def main():
    ap=ArgumentParser(description=__doc__)
    ap.add_argument('page',type=Path)
    ap.add_argument('output',type=Path)
    for key in ['graph','css','js','dimensions','talk']:
        ap.add_argument('--'+key,type=Path)
    ap.add_argument('--force',action='store_true')
    a=ap.parse_args()
    try:
        def read(p):
            return p.read_text(encoding='utf-8-sig') if p else None
        require(a.output.suffix.lower()=='.html' and not a.output.is_symlink(), 'Use a separate .html output')
        require(all(a.output.resolve()!=p.resolve() for p in [a.page,a.graph,a.css,a.js,a.dimensions,a.talk] if p),'Output cannot overwrite inputs')
        graph = json.loads(read(a.graph),object_pairs_hook=unique) if a.graph else None
        model=json.loads(read(a.dimensions),object_pairs_hook=unique) if a.dimensions else None
        page = compose(read(a.page),graph,read(a.css),read(a.js),model)
        if a.talk:
            from runpy import run_path
            helper=run_path(str(Path(__file__).with_name('talk.py')))
            page=helper['attach'](page,helper['read_plan'](a.talk))
        a.output.parent.mkdir(exist_ok=True,parents=True)
        with a.output.open('w' if a.force else 'x',encoding='utf-8',newline='\n') as f:
            f.write(page)
        print(f"{a.output.name} · {len(page.encode('utf-8'))} bytes · {len(graph['scenes']) if graph else 0} scenes")
    except (OSError, ValueError, TypeError) as exc:
        ap.error(str(exc))

if __name__=='__main__':
    main()
