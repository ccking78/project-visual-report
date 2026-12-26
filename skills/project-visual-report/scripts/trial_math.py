"""Bounded integer decisions, without evaluating strings or importing project code."""
from operator import add, sub, mul, floordiv
import itertools

LIMIT = 10**12
BINARY = {'+':add, '-':sub, '*':mul, '//':floordiv, 'min':min, 'max':max,
          '<':lambda a,b:int(a<b), '<=':lambda a,b:int(a<=b), '=':lambda a,b:int(a==b),
          'and':lambda a,b:int(bool(a and b)), 'or':lambda a,b:int(bool(a or b))}


def ensure(condition, context):
    if not condition:
        raise ValueError('Invalid trial '+context)


def integer(value):
    return type(value) is int and abs(value)<=LIMIT


def interval(tree, env, depth=0):
    """Intervals validate all slider settings, not just the worked examples."""
    ensure(depth<=12,'depth')
    if integer(tree):return tree,tree
    if isinstance(tree,str):
        ensure(tree in env,'input or earlier step '+tree)
        return env[tree]
    ensure(isinstance(tree,list) and len(tree) in (3,4) and isinstance(tree[0],str),'expression')
    op=tree[0]
    ranges=[interval(child,env,depth+1) for child in tree[1:]]
    if op=='if':
        ensure(len(ranges)==3,'conditional')
        lo,hi=ranges[0]
        if lo==hi==0:return ranges[2]
        if lo>0 or hi<0:return ranges[1]
        return min(ranges[1][0],ranges[2][0]),max(ranges[1][1],ranges[2][1])
    ensure(op in BINARY and len(ranges)==2,'operator '+op)
    if op=='//':ensure(ranges[1][0]>0,'positive divisor')
    if op in ('and','or'):
        if all(a==b for a,b in ranges):
            v=BINARY[op](ranges[0][0],ranges[1][0])
            return v,v
        return 0,1
    if op=='=' and any(a!=b for a,b in ranges):return 0,1
    values=[BINARY[op](a,b) for a,b in itertools.product(*ranges)]
    ensure(all(integer(x) for x in values),'overflow')
    return min(values),max(values)


def solve(rule,patch=None):
    env={item['id']:item['value'] for item in rule['inputs']}
    env.update(patch or {})
    values={}
    for step in rule['steps']:
        a,b=interval(step['expr'],{k:(v,v) for k,v in env.items()})
        ensure(a==b,'ambiguous result')
        env[step['id']]=values[step['id']]=a
    decision=next(i for i,case in enumerate(rule['decisions'])
                  if interval(case['when'],{k:(v,v) for k,v in env.items()})[0])
    return {'values':values,'decision':decision}


def labels_fit(inputs, steps, index, bound, size):
    """Prove coverage cheaply, falling back to exact values for small correlated inputs."""
    if 0<=bound[0] and bound[1]<size:
        return True
    combinations=1
    for item in inputs:
        combinations*=item['max']-item['min']+1
        if combinations>512:
            return False
    domains=[range(item['min'],item['max']+1) for item in inputs]
    for values in itertools.product(*domains):
        env={item['id']:(v,v) for item,v in zip(inputs,values)}
        for step in steps[:index+1]:
            result=interval(step['expr'],env)
            env[step['id']]=result
        if result[0]<0 or result[1]>=size:
            return False
    return True


def check(rule, key, helpers):
    fields,texts,seq,valid,word=helpers
    fields(rule,'label node object note limit refs inputs steps decisions presets',where=key)
    texts(rule,'label node object note limit',key)
    env={}
    for k in ('inputs','steps'):
        for i,item in enumerate(seq(rule[k],key+'.'+k)):
            if k=='inputs':
                fields(item,'id label unit value min max','options',key)
            else:
                fields(item,'id label unit expr detail','labels',key)
                texts(item,'detail',key)
            name=item['id']
            texts(item,'id label unit',key)
            ensure(valid(name) and name not in env,key+' name')
            if k=='inputs':
                a,b,v=item['min'],item['max'],item['value']
                ensure(all(integer(n) for n in (a,b,v)) and -10**6<=a<=v<=b<=10**6 and a<b,key+' input range')
                if 'options' in item:
                    options=seq(item['options'],key)
                    ensure(a==0 and len(options)==b+1,key+' options')
                    for text in options:word(text,key)
                env[name]=(a,b)
            else:
                env[name]=interval(item['expr'],env)
                if 'labels' in item:
                    labels=seq(item['labels'],key)
                    ensure(labels_fit(rule['inputs'],rule['steps'],i,env[name],len(labels)),key+' incomplete labels')
                    for label in labels:word(label,key)
    for i,branch in enumerate(seq(rule['decisions'],key)):
        fields(branch,'when title why',where=key)
        texts(branch,'title why',key)
        ensure(i==len(rule['decisions'])-1 or branch['when']!=1,key+' fallback must be last')
        interval(branch['when'],env)
    ensure(rule['decisions'][-1]['when']==1,key+' missing fallback')
    defaults={item['id']:item['value'] for item in rule['inputs']}
    variants=[]
    for p in seq(rule['presets'],key):
        fields(p,'label set expect','decision',key)
        texts(p,'label',key)
        ensure(isinstance(p['set'],dict) and p['set'] and p['set'].keys()<=defaults.keys(),key+' preset inputs')
        for name,value in p['set'].items():
            ensure(integer(value) and env[name][0]<=value<=env[name][1],key+' preset range')
        ensure(any(defaults[n]!=v for n,v in p['set'].items()),key+' unchanged preset')
        result=solve(rule,p['set'])
        ensure(isinstance(p['expect'],dict) and p['expect'] and
               all(integer(v) and result['values'].get(k)==v for k,v in p['expect'].items()),key+' unexpected output '+p['label'])
        if 'decision' in p:ensure(integer(p['decision']) and result['decision']==p['decision'],key+' wrong outcome')
        variants.append(result)
    return {'default':solve(rule),'examples':variants}
