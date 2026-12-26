"""Paired analysis for the project compiler. Keep source files local, publish only explicit fields."""
from fractions import Fraction
import csv
from hashlib import sha256
from io import StringIO
import re
from collections import defaultdict

ID = re.compile(r'[a-z][a-z0-9_-]{0,47}\Z')
SAFE = 9_007_199_254_740_991


def require(ok, msg):
    if not ok:
        raise ValueError('Analysis: '+msg)


def fields(obj, required, extra=''):
    a, b = set(required.split()), set(extra.split())
    require(isinstance(obj, dict) and a <= obj.keys() <= a | b, 'expected '+required+' (optional '+extra+')')


def string(s):
    require(isinstance(s, str) and bool(s.strip()), 'missing text')
    return s.strip()


def labels(names, title, count=None):
    require(isinstance(names, list) and names and (not count or len(names) == count), 'invalid '+title)
    require(all(string(s) == s for s in names) and len(set(names)) == len(names), 'duplicate '+title)
    return names


def number(value, field):
    if value is None or value == '':
        return None
    require(type(value) in (str, int) and re.fullmatch(r'-?\d{1,16}', str(value)), 'use integer source units for '+field)
    result = int(value)
    require(abs(result) <= SAFE, 'source out of range in '+field)
    return result


def read_table(table, expected=None):
    data = table.read_bytes()
    if expected is not None:
        require(sha256(data).hexdigest()==expected, 'source changed, check claims before rebuilding')
    with StringIO(data.decode('utf-8-sig'), newline='') as fh:
        rows = csv.DictReader(fh, strict=True)
        labels(rows.fieldnames, 'CSV columns')
        data = list(rows)
        require(all(None not in row and None not in row.values() for row in data), 'ragged CSV')
        return data


def band(dim, value):
    if 'bands' not in dim:
        return '未记录' if value in ('', None) else string(value)
    v = number(value, dim['field'])
    if v is None:
        return '未记录'
    for bound, label in zip(dim['bands'], dim['values']):
        if v < bound:
            return label
    return dim['values'][-1]


def rounded(x, digits):
    if x is None:
        return None
    # Round once, half away from zero. Avoid a pre-rounded repeating decimal.
    n, r = divmod(abs(x.numerator) * 10**digits, x.denominator)
    n += 2*r >= x.denominator
    whole, tail = divmod(n, 10**digits)
    return ('-' if x < 0 and n else '') + str(whole) + (f'.{tail:0{digits}d}' if digits else '')


def direction(v):
    if v[2] is None:
        return None
    a = v[3] * (v[6] or 1)
    b = v[5] * (v[4] or 1)
    return (b > a) - (b < a)


def cell(pairs, metric):
    # Pairwise exclusion for genuinely missing values. Real 0/0 contributes 0 to both
    # totals and remains a valid raw row. A group with zero total exposure has no ratio.
    top, base = metric['num'], metric.get('den')
    valid = [p for p in pairs if all(row[top] is not None and (not base or row[base] is not None) for row in p)]
    factors = {'sum':1, 'rate':100, 'ratio':1}
    factor = Fraction(factors[metric['op']], metric.get('scale', 1))
    values, raw = [], []
    for side in range(2):
        numerator = sum(p[side][top] for p in valid)
        denominator = sum(p[side][base] for p in valid) if base else 1
        require(max(abs(numerator), abs(denominator)) <= SAFE, 'aggregate exceeds exact browser range')
        token = numerator * factor / denominator if valid and denominator else None
        raw += [numerator if valid else None, denominator if valid and base else None]
        values.append(token)
    change = None if None in values else values[1] - values[0]
    return [rounded(v, metric['digits']) for v in [*values, change]] + raw + [len(valid)]


def prepare(plan, objects, table=None):
    """Emit axes, grouped statistics and, only on opt-in, a de-identified paired drill-down."""
    if 'gap' in plan:
        fields(plan, 'scope gap')
        require(table is None, 'gap does not accept a table')
        return {k:string(v) for k,v in plan.items()}
    fields(plan, 'scope source limit key arm sides dimensions metrics',
           'rows publishPairs equal descending balance expectedSha256')
    for k in ('scope','source','limit','key','arm'):
        string(plan[k])
    require(plan['key'] != plan['arm'], 'pair key must differ from cohort field')
    sides = labels(plan['sides'], 'cohorts', 2)
    dims, metrics = plan['dimensions'], plan['metrics']
    require(isinstance(metrics,list) and 1 <= len(metrics) <= 30, 'supply 1–30 metrics')
    require(isinstance(dims,list) and len(dims) == 2, 'supply two comparable dimensions')
    require(type(plan.get('publishPairs',False)) is bool, 'publishPairs must be true or false')
    require((table is None) == ('rows' in plan), 'supply exactly one table, inline or via --table')
    if 'expectedSha256' in plan:
        require(table is not None and re.fullmatch(r'[a-f0-9]{64}', string(plan['expectedSha256'])), 'invalid source fingerprint')
    rows = read_table(table, plan.get('expectedSha256')) if table else plan['rows']
    labels([d['field'] for d in dims], 'dimension fields')
    require(not {d['field'] for d in dims} & {plan['key'],plan['arm']}, 'cannot group by pair ID or branch')
    require(isinstance(rows,list) and rows, 'empty source, use an explicit gap when unavailable')
    ids, measure_fields = set(), set()
    for item in dims+metrics:
        require(isinstance(item,dict),'expected dimension or metric definition')
        key = string(item.get('id'))
        require(ID.fullmatch(key) and key not in ids and key not in ('constructor','prototype'),'invalid or repeated field ID')
        ids.add(key)
        require(item.get('object') in objects, 'unknown data object on '+key)
        string(item.get('label'))
    for d in dims:
        fields(d, 'id label field object', 'bands values')
        string(d['field'])
        if 'values' in d:
            labels(d['values'], d['label'])
            require(len(d['values'])<=24, 'too many dimension labels')
        if 'bands' in d:
            stops = d['bands']
            require(isinstance(stops,list) and stops and all(type(t) is int for t in stops)
                    and stops == sorted(set(stops)) and len(d.get('values',[])) == len(stops)+1, 'invalid band cutoffs')
    for m in metrics:
        fields(m, 'id label object num op digits unit rule better','scale den goal')
        op = m['op']
        require(op in ('sum','rate','ratio') and ('den' in m) == (op != 'sum'), 'invalid operation')
        require(type(m['digits']) is int and 0 <= m['digits'] <= 5, 'invalid display precision')
        require(m['better'] in ('up','down','neutral'), 'invalid better')
        require(type(m.get('scale',1)) is int and 0 < m.get('scale',1) <= 1000000, 'bad unit conversion')
        string(m['unit'])
        string(m['rule'])
        if op == 'rate':
            require(m['unit'] == '%' and m.get('scale',1) == 1, 'rate uses percent')
        measure_fields.add(string(m['num']))
        if 'den' in m:
            measure_fields.add(string(m['den']))
    equal = plan.get('equal',[])
    checks = [*plan.get('descending',[]), *plan.get('balance',[])]
    if equal:
        measure_fields.update(labels(equal, 'equality fields'))
    for spec in checks:
        require(len(labels(spec,'consistency rule'))>=2, 'consistency rule needs multiple fields')
        measure_fields.update(spec)
    required = {plan['key'],plan['arm'],*(d['field'] for d in dims)} | measure_fields
    require(not {plan['key'], plan['arm']} & measure_fields,'ID field cannot be a measure')
    grouped = {}
    axes = [list(d.get('values',[])) for d in dims]
    for index, row in enumerate(rows, 1):
        require(isinstance(row,dict) and required <= row.keys(), f'incomplete source row {index}')
        uid, side = string(row[plan['key']]), string(row[plan['arm']])
        record = grouped.setdefault(uid,{})
        require(side in sides and side not in record, f'unknown or duplicate branch on row {index}')
        measures = {k:number(row[k], k) for k in measure_fields}
        for m in metrics:
            if 'den' in m:
                n,den=measures[m['num']],measures[m['den']]
                require(den is None or den>0 or (den==0 and n in (None,0)), f'invalid denominator on row {index}')
        for rule in plan.get('descending',[]):
            vals = [measures[k] for k in rule]
            require(None not in vals and vals == sorted(vals,reverse=True) and vals[-1]>=0, f'inconsistent totals on row {index}')
        for rule in plan.get('balance',[]):
            vals = [measures[k] for k in rule]
            require(None not in vals and vals[0]==sum(vals[1:]), f'unbalanced row {index}')
        pos=[]
        for i,d in enumerate(dims):
            label=band(d,row[d['field']])
            if label not in axes[i]:
                require('values' not in d or label=='未记录', f'unknown group on row {index}')
                axes[i].append(label)
            require(len(axes[i]) <= 24, 'group high-cardinality dimensions before presenting')
            pos.append(axes[i].index(label))
        record[side] = (measures, pos)
    # Statistics are derived before rounding. Never total displayed rates or infer an intersection.
    buckets, details = defaultdict(list), []
    def stats(part):
        return [cell(part, m) for m in metrics]
    for uid, sideset in grouped.items():
        require(set(sideset)==set(sides), 'missing branch')
        (a, xy), (b, other) = [sideset[k] for k in sides]
        require(xy==other, 'paired dimensions differ')
        require(all(a[k] is not None and a[k]==b[k] for k in equal), 'paired control mismatch')
        x,y=xy
        for key in ((-1,-1),(x,-1),(-1,y),(x,y)):
            buckets[key].append((a,b))
        if plan.get('publishPairs'):
            details.append([uid, x,y,stats([(a,b)])])
    cells={f'{x},{y}': {'n':len(part),'v':stats(part)} for (x,y),part in buckets.items()}
    return dict(scope=plan['scope'],source=plan['source'],limit=plan['limit'],sides=sides,
                dimensions=[dict(id=d['id'],label=d['label'],object=d['object']) for d in dims],
                metrics=metrics, axes=axes, cells=cells, pairs=details)
