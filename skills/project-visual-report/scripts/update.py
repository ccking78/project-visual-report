"""Rebuild selected offline PVR editions. Reuse only your own trusted local results."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re
import runpy
import sys

HERE = Path(__file__).resolve().parent
STATE = 'pvr-state.json'
FORMAT = 'pvr-local-1'
MODES = ('blueprint', 'project', 'report', 'explore')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def unique(rows):
    result = {}
    for k, value in rows:
        require(k not in result, 'Repeated JSON key: ' + k)
        result[k] = value
    return result


def read_json(path):
    return json.loads(path.read_bytes().decode('utf-8-sig'), object_pairs_hook=unique)


def digest(value):
    # Object order can determine which tab, route or story is shown first.
    if not isinstance(value, bytes):
        value = json.dumps(value, ensure_ascii=False, allow_nan=False,
                           separators=(',', ':')).encode('utf8')
    return hashlib.sha256(value).hexdigest()


def file_hash(path):
    h = hashlib.sha256()
    with path.open('rb') as data:
        for chunk in iter(lambda: data.read(1024*1024), b''):
            h.update(chunk)
    return h.hexdigest()


class Table:
    """Hash and compile exactly the same bytes, even if the original is later replaced."""
    def __init__(self, path):
        self.data = path.read_bytes()

    def read_bytes(self):
        return self.data


def engine_key():
    # Invalidate conservatively on ANY compiler or UI change, including this script.
    assets = HERE.parent / 'assets'
    files = sorted(f for f in HERE.glob('*.py') if not f.name.startswith('test_'))
    files += sorted(f for f in assets.iterdir() if f.suffix in ('.js', '.css', '.html'))
    return digest([sys.version, [(f.name, file_hash(f)) for f in files]])


def load_prior(folder, mode):
    if folder is None:
        return {}
    require(folder.is_dir() and not folder.is_symlink(), 'Select a trusted prior result directory')
    path = folder / STATE
    require(path.is_file() and not path.is_symlink(), 'Missing local state')
    old = read_json(path)
    require(isinstance(old, dict) and old.get('format') == FORMAT and old.get('mode') == mode,
            'Incompatible state. Omit --reuse to start a fresh build')
    for key in ('inputs', 'parts', 'files'):
        require(isinstance(old.get(key), dict), 'Invalid local state')
    return old


def reuse(folder, old, name, key):
    # name comes from this build and never from a stored path.
    meta = old.get('files', {}).get(name, {})
    if not folder or not isinstance(meta, dict) or meta.get('key') != key:
        return None
    path = folder / name
    if path.is_symlink() or not path.is_file() or path.resolve().parent != folder.resolve():
        return None
    body = path.read_bytes()
    return body if digest(body) == meta.get('sha256') else None


def index_parts(mode, model, base, graph):
    """Keep fingerprints by stable ID. Never put private source text or filenames in the index."""
    parts = {}
    def group(label, rows):
        if isinstance(rows, list):
            rows = {row.get('id') or row['type']: row for row in rows}
        for k, row in rows.items():
            require(re.fullmatch('[a-z][a-z0-9_-]{0,47}', k), 'Invalid ID in ' + label)
            parts[label + '/' + k] = digest(row)
    project = base if base is not None else model.get('project', model)
    bp = model if mode == 'blueprint' else project.get('blueprint', {})
    for key in ('scenes', 'evidence'):
        group(key, bp.get(key, {}))
    group('objects', project.get('objects', {}))
    group('modules', project.get('architecture', {}).get('modules', {}))
    group('metrics', project.get('analysis', {}).get('metrics', []))
    if mode == 'report':
        group('chapters', model['pages'])
        group('editions', model['editions'])
    if mode == 'explore':
        for k in ('rules', 'flows', 'tests', 'symbols', 'revisions', 'metrics', 'headings'):
            group('guide-' + k, model.get(k, {}))
        for k in ('nodes', 'edges', 'paths', 'findings', 'evidence'):
            group('map-' + k, graph.get(k, []))
    return parts


def difference(before, after):
    return sorted(k for k in before.keys() | after.keys() if before.get(k) != after.get(k))


def review(mode, old, current, guide, graph, archive):
    if not old:
        return {'scope': 'full', 'reason': 'first build'}
    inputs = difference(old['inputs'], current['inputs'])
    parts = difference(old['parts'], current['parts'])
    result = dict(inputs=inputs, changed=parts, scope='full' if inputs or parts else 'unchanged')
    if mode == 'report' and inputs == ['model'] and parts and all(
            key.startswith(('editions/', 'chapters/')) for key in parts):
        result['scope'] = 'selected editions'
    if mode != 'explore' or not (inputs or parts):
        return result
    ix = archive['check'](graph)
    nodes = ix['nodes']
    start = set()
    for token in inputs + parts:
        label, _, k = token.partition('/')
        if label in ('map-nodes', 'track', 'guide-tests', 'guide-symbols'):
            start.add(k)
        elif label in ('guide-rules', 'guide-metrics'):
            start.add(guide[label[6:]].get(k, {}).get('node'))
        elif label == 'objects':
            start.add(guide['dictionary'].get(k, {}).get('node'))
        elif label == 'modules':
            start.update(n for n, module in guide['modules'].items() if module == k)
        elif label == 'map-evidence':
            start.update(n for n, row in nodes.items() if k in row.get('refs', []))
    # These paths are triage hints only. A changed rule, schema or unknown input
    # always requires review of the entire model, even if a short path exists.
    if start and start <= nodes.keys() and not parts and all(k.startswith('track/') for k in inputs):
        result['scope'] = 'tracked steps'
    if start & nodes.keys():
        result['impact'] = {k: archive['impact'](ix, k) for k in sorted(start & nodes.keys())}
    return result


def build(a):
    mode = a.mode
    require(a.check or a.output, 'Choose a new output directory or use --check')
    if not a.check:
        require(not a.output.exists() and not a.output.is_symlink(), 'Choose a new output directory')
        require(not a.output.resolve().is_relative_to(HERE.parent), 'Build outside the skill directory')
    require(mode == 'report' or not (a.edition or a.all or a.browse), 'Edition options require report')
    require(mode == 'explore' or not (a.map or a.previous), 'Map options require explore')
    require(mode in ('report', 'explore') or not a.base, '--base requires report or explore')
    require(mode in ('blueprint', 'project') or not a.talk, '--talk requires blueprint or project')
    require(mode != 'blueprint' or not a.table, 'Use project for external tables')
    old = load_prior(a.reuse, mode)
    model = read_json(a.model)
    base = read_json(a.base) if a.base else None
    require(isinstance(model, dict) and (not a.base or isinstance(base, dict)), 'Use JSON objects as inputs')
    graph = read_json(a.map) if a.map else model.get('map')
    previous = read_json(a.previous) if a.previous else None
    table = Table(a.table) if a.table else None
    logo = a.logo.read_bytes() if a.logo else None
    talk = read_json(a.talk) if a.talk else None
    require(not a.previous or isinstance(previous, dict), 'Use a previous map object')
    require(not a.talk or isinstance(talk, dict), 'Use a talk plan object')
    require(not a.logo or logo, 'Empty mark')
    inputs = {'engine': engine_key(), 'model': digest(model), 'browse': digest(a.browse)}
    for k, obj in [('base', base), ('map', graph), ('previous', previous),
                   ('talk', talk), ('table', table.data if table else None), ('logo', logo)]:
        if obj is not None:
            inputs[k] = digest(obj)
    for label, path in a.track or []:
        require(re.fullmatch('[a-z][a-z0-9_-]{0,47}', label) and 'track/'+label not in inputs,
                'Choose a unique lowercase tracking ID')
        inputs['track/'+label] = file_hash(Path(path))
    if mode == 'report':
        inputs['shared'] = digest({k:v for k,v in model.items() if k not in ('pages','editions')})
    lib = runpy.run_path(str(HERE / (mode + '.py')))
    state = dict(format=FORMAT, mode=mode, inputs=inputs, files={},
                 parts=index_parts(mode, model, base, graph))
    report = review(mode, old, state, model, graph, lib.get('archive'))
    cache = {}
    if mode == 'report':
        spec = lib['combine'](base, model) if a.base else model
        editions = spec['editions']
        require(isinstance(editions, dict) and editions and all(lib['valid'](k) for k in editions),
                'Use stable edition IDs')
        names = list(editions) if a.all else [a.edition or next(iter(editions))]
        shared = {k:v for k,v in spec.items() if k not in ('pages', 'editions')}
        for k in names:
            require(k in editions, 'Unknown edition: ' + k)
    else:
        names = [mode]
    pending, reused, built = {}, [], []
    for k in names:
        require(not re.fullmatch(r'(con|nul|prn|aux|com[0-9]|lpt[0-9])', k), 'Reserved output name')
        name = k + '.html'
        if mode == 'report':
            # program checks hidden mandatory pages and flag references even on a cache hit.
            shown, profile = lib['program'](spec, k)
            basis = {label:v for label,v in inputs.items() if label not in ('model', 'base')}
            key = digest([mode, k, basis, shared, shown, profile])
        else:
            key = digest([mode, inputs])
        body = reuse(a.reuse, old, name, key)
        if body is None or a.check:
            if mode == 'report':
                b, core, plan, _ = lib['compile_report'](spec, k, table, a.browse, _cache=cache)
                html = lib['render'](b, core, plan, logo=logo)
            elif mode == 'project':
                b, core, _ = lib['compile_project'](model, table)
                html = lib['render'](b, core, logo, talk)
            elif mode == 'explore':
                b, core, _ = lib['compile_explorer'](model, base, graph if a.map else None, table, previous)
                html = lib['render'](b, core, logo)
            else:
                html = lib['make'](model, logo, talk)
            body = html.encode('utf8')
            built.append(name)
        else:
            reused.append(name)
        state['files'][name] = {'key': key, 'sha256': digest(body), 'bytes': len(body)}
        pending[name] = body
    report['files'] = {'checked' if a.check else 'built': built, 'reused': reused,
                       'omitted': sorted(old.get('files', {}).keys() - pending.keys())}
    if report['scope'] == 'unchanged' and ((built and not a.check) or report['files']['omitted']):
        report['scope'] = 'outputs'
    if not a.check:
        # Commit the state last. A failed or incomplete directory cannot become a cache.
        a.output.mkdir(parents=True, exist_ok=False)
        for name, data in pending.items():
            with (a.output / name).open('xb') as out:
                out.write(data)
        with (a.output / STATE).open('xb') as out:
            out.write((json.dumps(state, indent=2, ensure_ascii=True)+'\n').encode('utf8'))
    return report


def parser():
    p = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    p.add_argument('mode', choices=MODES)
    p.add_argument('model', type=Path)
    p.add_argument('output', type=Path, nargs='?', help='new result directory outside the skill')
    for option in ('base', 'map', 'previous', 'table', 'logo', 'talk'):
        p.add_argument('--'+option, type=Path)
    group = p.add_mutually_exclusive_group()
    group.add_argument('--edition')
    group.add_argument('--all', action='store_true')
    p.add_argument('--browse', action='store_true')
    p.add_argument('--track', nargs=2, action='append', metavar=('ID','FILE'),
                   help='track a reviewed file by digest, optionally bound to a map node ID')
    p.add_argument('--reuse', type=Path, help='trusted prior result directory from this command')
    p.add_argument('--check', action='store_true', help='compare and fully validate without writing')
    return p


if __name__ == '__main__':
    cli = parser()
    try:
        print(json.dumps(build(cli.parse_args()), ensure_ascii=True))
    except (ValueError, OSError, AttributeError, TypeError, KeyError, IndexError,
            ArithmeticError, RecursionError, csv.Error) as exc:
        cli.error(str(exc))
