"""Offline contracts for the seven-view project explorer. Python 3.9+, standard library."""
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import runpy
import subprocess
import sys
import unittest

FILE=Path(__file__).resolve().with_name('explore.py')
engine=runpy.run_path(str(FILE))
assets=engine['assets']
load=engine['bp']['load']
build=engine['compile_explorer']
render=engine['render']
archive=engine['archive']
maths=engine['calc']
source=runpy.run_path(str(FILE.with_name('locate_symbols.py')))


def fixture():
    doc=load(assets/'explore-example.json')
    doc['project']=load(assets/'project-example.json')
    return doc


def no_table(doc):
    """Keep the teaching receipt independent of table-derived tokens."""
    p=doc['project']
    p['analysis']={'scope':'教学场景','gap':'仅有工单说明，缺少分组明细。'}
    for x in p['blueprint']['layers'][0]['nodes']:
        if x['id']=='visit':x['value']='8/10'
        if x['id']=='reopen':x['value']='1'
    doc.pop('metrics')
    doc['map']['findings']=[]
    doc['headings'].pop('analysis')


def add_case(doc):
    doc['project']['blueprint']['evidence']['sample'].update(
        columns=['时点','记录'],rows=[['10:01:00','报修'],['10:01:00','校验']])
    doc['paths']['service']['case']='demo'
    doc['cases']={'demo':dict(name='虚构工单',scope='时点练习',limit='没有到场记录',path='service',proof='sample',
                              steps=[dict(node='intake',action='受理',result='生成工单'),
                                     dict(node='match',action='校验',result='时段有效')])}


class Explorer(unittest.TestCase):
    def setUp(self):
        self.doc=fixture()
        self.graph=self.doc['map']
        self.project=self.doc['project']
        self.trial=self.doc['rules']['clash']

    def reject(self, phrase, **kw):
        with self.assertRaisesRegex(ValueError,phrase):
            build(self.doc,**kw)

    def test_seven_views_and_reproducibility(self):
        b,c,report=build(self.doc)
        self.assertEqual([pg['type'] for pg in c['pages']],
                         ['blueprint','journey','architecture','data','rules','analysis','health'])
        self.assertEqual([report[k] for k in ('pages','actions','metrics','pairs','flows','rules','uses')],[7,4,2,4,1,1,5])
        self.assertEqual(c['stats']['cells']['-1,-1']['v'][0][:3],['80.00','80.00','0.00'])
        self.assertEqual(c['explore']['paths']['service'],['intake','match','dispatch','check'])
        self.assertEqual(c['explore']['trials']['clash']['examples'][0]['values']['overlap'],1)
        self.assertEqual(render(b,c),render(*build(fixture())[:2]))
        self.assertNotIn('window.ReportTools=function',render(b,c))
        self.assertFalse('id="pvt-open"' in render(b,c))

    def test_inline_or_separate(self):
        b=build(self.doc)
        del self.doc['map'],self.doc['project']
        self.assertEqual(b,build(self.doc,self.project,self.graph))
        self.reject('once each',project=self.project)
        with self.assertRaises(ValueError):
            build(fixture(),self.project,self.graph)

    def test_missing_observations(self):
        no_table(self.doc)
        self.doc.update(rules={},gap='未随附规则版本')
        b,c,count=build(self.doc)
        self.assertIn('gap',c['stats'])
        self.assertEqual(count['pairs'],0)
        self.assertNotIn('window.ExploreViews.rules=function',render(b,c))
        self.assertEqual(c['explore']['order']['findings'],[])
        del self.doc['gap']
        self.reject('Missing reason')

    def test_summary_only(self):
        self.project['analysis']['publishPairs']=False
        _,core,count=build(self.doc)
        self.assertEqual(core['stats']['pairs'],[])
        self.assertEqual(core['stats']['cells']['-1,-1']['n'],4)
        self.assertEqual(count['pairs'],4)  # aggregation still includes all four pairs
        self.assertNotIn('Q1',json.dumps(core['stats']))

    def test_snapshot_and_entry(self):
        self.doc['snapshot']='other'
        self.reject('Different map or snapshot')
        self.doc['snapshot']=self.graph['version']
        self.doc['start']['take']=['service','not_a_step']
        self.reject('initial step')

    def test_edges_and_paths(self):
        self.graph['paths'][0]['edges'].reverse()
        self.reject('Broken directed path')
        self.graph['paths'][0]['edges'].reverse()
        self.graph['edges'][0]['refs']=[]
        self.reject('Missing references')

    def test_coverage_and_states(self):
        self.graph['nodes'][0]['state']='待核'
        self.reject('missing evidence')
        self.graph['nodes'][0]['details']['待核']='到场凭证'
        build(self.doc)
        self.graph['nodes'][0]['id']='constructor'
        self.graph['paths'][0]['start']='constructor'
        self.graph['edges'][0]['source']='constructor'
        self.reject('identifiers')

    def test_matrix_and_provenance(self):
        self.doc['uses'].append(deepcopy(self.doc['uses'][0]))
        self.reject('matrix cell')
        self.doc['uses'].pop()
        self.doc['dictionary'].pop('slot')
        self.reject('dictionary provenance')

    def test_join_evidence(self):
        self.doc['joinRefs'].pop('ticket/slot')
        self.reject('relationship')
        self.doc['joinRefs']['ticket/slot']=['absent']
        self.reject('Unknown reference')

    def test_dependencies_do_not_follow_chronology_or_guesses(self):
        ix=archive['check'](self.graph)
        self.assertEqual(archive['impact'](ix,'intake'),
                         dict(known={'match':['slot'],'dispatch':['slot','plan']},uncertain={}))
        ix['edges']['slot']['basis']='待核'
        self.assertEqual(archive['impact'](ix,'intake'),dict(known={},uncertain={'match':['slot']}))
        ix['edges']['slot']['basis']='推测'
        ix['edges']['alt']=dict(ix['edges']['slot'],id='alt',basis='有据')
        ix['edges']['cycle']=dict(ix['edges']['slot'],id='cycle',source='dispatch',target='intake',basis='有据')
        self.assertEqual(archive['impact'](ix,'intake'),
                         dict(known={'match':['alt'],'dispatch':['alt','plan']},uncertain={}))

    def test_change_metadata_only(self):
        old=deepcopy(self.graph)
        old['version']='before'
        old['nodes'][0]['summary']='old-only text'
        old['findings']=[]
        b,core,_=build(self.doc,previous=old)
        d=core['explore']['diff']['groups']
        self.assertEqual(d['nodes']['changed'],['intake'])
        self.assertEqual(d['findings']['added'],['north'])
        self.assertNotIn('old-only text',render(b,core))
        self.reject('distinct snapshots',previous=self.graph)
        old['project']='other'
        self.reject('distinct snapshots',previous=old)

    def test_diagnostic_evidence(self):
        self.doc['closed']=['north']
        self.reject('Close only')
        f=self.graph['findings'][0]
        f['kind']='已确认问题'
        self.reject('Empty or private')
        f['expected']=f['observation']
        self.reject('actual deviation')
        f['expected']='测试预期不同'
        self.reject('Link a correction')
        self.doc['revisions']={'fix':dict(node='dispatch',label='标注更新',before='旧',after='新',scope='教学',refs=['pairs'])}
        build(self.doc)
        self.doc['revisions']['fix']['before']='新'
        self.reject('Invalid comparison')

    def test_metrics_cannot_attach_to_missing_facts(self):
        self.doc['metrics']['attend']['finding']='missing'
        self.reject('metric chain')
        del self.doc['metrics']['attend']['finding']
        self.doc['metrics']['attend']['node']='missing'
        self.reject('metric chain')

    def test_clock_and_event_order(self):
        frames=self.doc['flows']['visit']['replay']['frames']
        frames.reverse()
        self.reject('Unordered')
        frames.reverse()
        frames[1]['time']='2025-03-01T09:12:00Z'
        self.reject('mixed')
        frames[0]['time']='2025-03-01T09:11:00Z'
        build(self.doc)
        add_case(self.doc)
        self.assertEqual(build(self.doc)[2]['cases'],1)
        rows=self.project['blueprint']['evidence']['sample']['rows']
        rows[1][0]='10:00:01'
        self.reject('Out-of-order')
        rows[1][0]='2026-01-12T10:10:00'
        self.reject('Mixed event')
        rows[0][0]='2026-01-12T10:11:00'
        self.reject('Unordered')
        rows.pop()
        self.reject('Unmatched event')

    def test_unsupported_rule_and_missing_formula(self):
        self.trial['steps'][0]['expr']=['eval','begin',15]
        self.reject('operator')
        self.trial['steps'][0]['expr']='later'
        self.reject('earlier step')
        self.trial['steps'][0]['expr']=['//',1,'begin']
        self.reject('divisor')
        self.trial['steps'][0]['expr']=['*',10**12,'begin']
        self.reject('overflow')
        self.trial['steps'][0]['expr']=True
        self.reject('expression')

    def test_rule_answers(self):
        p=self.trial['presets'][0]
        p['decision']=1
        self.reject('outcome')
        p['decision']=0
        p['expect']['overlap']=0
        self.reject('unexpected output')
        p['expect']['overlap']=1
        p['set']['begin']=-1
        self.reject('preset range')
        p['set']['begin']=29
        self.trial['decisions'].pop()
        self.reject('fallback')

    def test_step_labels_cover_range(self):
        self.trial['steps'][1]['labels']=['none']
        self.reject('incomplete labels')
        self.trial['steps'][1]['labels']=[str(i) for i in range(16)]
        build(self.doc)

    def test_every_teaching_input(self):
        for begin in range(46):
            v=maths['solve'](self.trial,dict(begin=begin))
            self.assertEqual(v['values']['overlap'],max(0,min(15,30-begin)))
            self.assertEqual(v['decision'],int(begin>=30))
        self.assertEqual(maths['interval'](['//',-1,4],{}),(-1,-1))
        self.assertEqual(maths['interval'](['if',['=','value',8],4,-3],{'value':(1,10)}),(-3,4))

    def test_source_ast_and_staleness(self):
        with TemporaryDirectory() as t:
            root=Path(t)
            body=b'raise RuntimeError("never import this module")\nclass Slot:\n    async def check(self):\n        return 0\n'
            path=root/'slot.py'
            path.write_bytes(body)
            row=dict(file='slot.py',symbol='Slot.check',note='symbol only',refs=['guide'])
            self.doc['symbols']={'match':[row]}
            b,c,_=build(self.doc,source_root=root)
            s=c['explore']['cfg']['symbols']['match'][0]
            self.assertEqual(s['lines'],[3,4])
            self.assertEqual(s['digest'],sha256(body).hexdigest())
            self.assertNotIn('never import this module',render(b,c))
            self.assertNotIn('digest',row)
            self.doc['symbols']['match']=[s]
            path.write_bytes(b'\n'+body)
            self.reject('Stale source',source_root=root)
            path.write_bytes(b'def f():pass\ndef f():pass\n')
            with self.assertRaisesRegex(ValueError,'ambiguous'):
                source['resolve'](root,{'slot.py':['f']})
            with self.assertRaises(ValueError):
                source['resolve'](root,{'../slot.py':['f']})

    def test_locator_and_private_text(self):
        row=dict(file='../root.py',symbol='slot',note='scope',refs=['guide'])
        self.doc['symbols']={'check':[row]}
        self.reject('relative locator')
        row.update(file='root.py',lines=[1,2])
        self.reject('paired line')
        row.update(digest='0'*64,lines=[12,1])
        self.reject('symbol range')
        row.update(lines=[1,2],note='/home/example/private/path')
        self.reject('private paths')

    def test_escaped_text_and_duplicates(self):
        self.graph['nodes'][0]['summary']='</script><b>untrusted</b>'
        self.assertNotIn('</script><b>untrusted</b>',render(*build(self.doc)[:2]))
        with self.assertRaises(ValueError):
            json.loads('{"item":1,"item":2}',object_pairs_hook=engine['bp']['unique'])

    def test_command_line_is_create_only(self):
        with TemporaryDirectory() as tmp:
            page=Path(tmp)/'index.html'
            cmd=[sys.executable,'-I','-B','-X','utf8',str(FILE),str(assets/'explore-example.json'),
                 str(page),'--base',str(assets/'project-example.json')]
            subprocess.run(cmd+['--check'],check=True,capture_output=True)
            self.assertFalse(page.exists())
            subprocess.run(cmd,check=True,capture_output=True)
            page.write_bytes(b'keep')
            self.assertNotEqual(subprocess.run(cmd,capture_output=True).returncode,0)
            self.assertEqual(page.read_bytes(),b'keep')


if __name__=='__main__':
    unittest.main()
