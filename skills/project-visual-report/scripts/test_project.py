"""Run offline model checks on a fictional fixture. Optional --emit writes variants for browser checks."""
from pathlib import Path
from copy import deepcopy
import argparse
import json
import runpy
import unittest

ROOT=Path(__file__).resolve().parents[1]
engine=runpy.run_path(str(ROOT/'scripts'/'project.py'))
compile_model=engine['compile_project']
base=json.loads((ROOT/'assets'/'project-example.json').read_bytes())


def build(project):
    b,core,_=compile_model(project)
    return engine['render'](b,core)


def variants():
    arch=deepcopy(base)
    arch['pages']=arch['pages'][:2]
    del arch['joins']
    del arch['analysis']
    arch['objects']={k:{'label':v['label']} for k,v in arch['objects'].items()}
    arch['blueprint']['layers'][0]['nodes'][1]['value']='8/10'
    arch['blueprint']['layers'][0]['nodes'][2]['value']='1'
    data=deepcopy(base)
    data['pages'].pop(1)
    del data['architecture']
    data['sceneObjects']={'take':'ticket','assign':'slot','accept':'reply'}
    limited=deepcopy(data)
    del limited['analysis']['publishPairs']
    gap=deepcopy(data)
    gap['blueprint']=deepcopy(arch['blueprint'])
    gap['analysis']={'scope':'暂无对照','gap':'待核对两组口径，当前只展示数据关系。'}
    swapped=deepcopy(base)
    swapped['pages'][1:]=swapped['pages'][:0:-1]
    return dict(architecture=arch,data=data,gap=gap,summary=limited,reorder=swapped)


class ModelTests(unittest.TestCase):
    def setUp(self):
        self.plan=deepcopy(base)
        self.a=self.plan['analysis']
        self.rows=self.a['rows']

    def stats(self):
        return compile_model(self.plan)[1]['stats']

    def reject(self,change):
        p=deepcopy(base)
        change(p)
        with self.assertRaises(ValueError):
            compile_model(p)

    def test_one_to_many_and_focus(self):
        b,c,_=compile_model(self.plan)
        self.assertEqual(c['atlas']['adjacent']['ticket'],[0,1])
        self.assertEqual(c['arch']['routes']['assign']['ids'],['calendar','conflict'])
        self.assertEqual(c['arch']['owners']['conflict'],['assign'])
        self.assertEqual(b['layers'][0]['nodes'][1]['value'],'8/10')
        self.assertEqual(base['blueprint']['layers'][0]['nodes'][1]['value'],'{{attend.numB}}/{{attend.denB}}')

    def test_conditional_edge(self):
        a=self.plan['architecture']
        a['starts']['assign']=['request','conflict']
        a['layers'][0]['ids'].remove('calendar')
        del a['modules']['calendar']
        a['edges'][1].update(a='request',only=['assign'])
        a['edges'][0].update(only=['take'])
        c=compile_model(self.plan)[1]['arch']
        self.assertEqual(c['routes']['assign']['ids'],['request','conflict'])
        self.assertEqual(c['routes']['take']['ids'],['request','triage'])
        self.assertCountEqual(c['owners']['request'],['assign','take'])

    def test_selective_components(self):
        v=variants()
        a,d,g,r,s=(build(v[k]) for k in ('architecture','data','gap','reorder','summary'))
        self.assertIn('ProjectViews.architecture=',a)
        self.assertNotIn('ProjectViews.data=',a)
        self.assertNotIn('Q1',a)
        self.assertNotIn('ProjectViews.architecture=',d)
        self.assertNotIn('conflict',d)
        self.assertIn('ProjectViews.data=',d)
        self.assertIn('暂无对照',g)
        self.assertLess(r.index('data-page-key="data"'),r.index('data-page-key="architecture"'))
        self.assertNotIn('Q1',s)

    def test_no_inadvertent_publication(self):
        self.a.pop('publishPairs')
        self.rows[0]['other']='PRIVATE_UNUSED_COLUMN'
        self.assertEqual(self.stats()['pairs'],[])
        page=build(self.plan)
        self.assertNotIn('PRIVATE_UNUSED_COLUMN',page)
        self.assertNotIn('"Q1"',page)
        self.assertIn("connect-src 'none'",page)

    def test_literal_text(self):
        phrase='</script><aside>&'
        self.plan['architecture']['modules']['calendar']['hint']=phrase
        self.assertNotIn(phrase,build(self.plan))

    def test_missing_values(self):
        self.rows[1]['again']=None
        self.assertEqual(self.stats()['cells']['-1,-1']['v'][1],['1','1','0',1,None,1,None,3])
        self.assertEqual(self.stats()['pairs'][0][3][1],[None]*7+[0])

    def test_zero_and_absence(self):
        s=self.stats()
        self.assertNotIn('2,0',s['cells'])
        self.assertEqual(s['cells']['0,0']['v'][0][2],'0.00')
        for row in self.rows[:2]:
            row.update(visit=0,total=0)
        self.assertEqual(self.stats()['pairs'][0][3][0][:3],[None]*3)
        self.assertEqual(self.stats()['cells']['-1,-1']['v'][0][:3],['100.00','83.33','-16.67'])

    def test_undefined_bound_value(self):
        for row in self.rows:
            row.update(visit=0,total=0)
        self.plan['blueprint']['layers'][0]['nodes'][1]['value']='{{attend.diff}}'
        with self.assertRaisesRegex(ValueError,'Undefined'):
            compile_model(self.plan)

    def test_derived_total(self):
        # 8/10 against 8/10. The mean of the row rates would give a different result.
        self.assertEqual(self.stats()['cells']['-1,-1']['v'][0],['80.00','80.00','0.00',8,10,8,10,4])
        self.a['metrics'][1].update(scale=100,digits=2)
        self.assertEqual(self.stats()['cells']['-1,-1']['v'][1][:3],['0.02','0.01','-0.01'])

    def test_bad_pairs(self):
        for adjust in [lambda a:a['rows'].pop(),
                       lambda a:a['rows'].append(a['rows'][0]),
                       lambda a:a['rows'][0].update(zone='changed'),
                       lambda a:a['rows'][0].update(total=5),
                       lambda a:a['rows'][0].update(total=0),
                       lambda a:a['rows'][0].update(visit='2.3'),
                       lambda a:a['rows'][0].update(visit=2**56),
                       lambda a:a.update(publishPairs='yes'),
                       lambda a:a.update(expectedSha256='0'*64),
                       lambda a:a['dimensions'][0].update(field='pair'),
                       lambda a:a['dimensions'][1].update(bands=[2,1]),
                       lambda a:a['metrics'][1].update(goal='ticket'),
                       lambda a:a['metrics'][0].update(object='unknown')]:
            with self.subTest(adjust=adjust):self.reject(lambda p:adjust(p['analysis']))

    def test_fractional_half_boundary(self):
        aggregate=runpy.run_path(str(Path(__file__).with_name('aggregates.py')))
        cell=aggregate['cell']
        metric=dict(num='n',den='d',op='ratio',digits=0,scale=7)
        a,b={'n':10,'d':2},{'n':17,'d':2}
        self.assertEqual(cell([(a,b)],metric)[2],'1')
        self.assertEqual(cell([(b,a)],metric)[2],'-1')
        metric.update(scale=1)
        self.assertEqual(cell([({'n':-4,'d':3},{'n':-5,'d':6})],metric)[2],'1')

    def test_direction_before_rounding(self):
        aggregate=runpy.run_path(str(Path(__file__).with_name('aggregates.py')))
        m=dict(num='n',den='d',op='rate',digits=2)
        a,b={'n':1,'d':100000},{'n':2,'d':100000}
        for x,y,expected in [(a,b,1),(a,a,0),(b,a,-1)]:
            v=aggregate['cell']([(x,y)],m)
            self.assertEqual(v[:3],['0.00']*3)
            self.assertEqual(aggregate['direction'](v),expected)

    def test_references(self):
        for change in [lambda p:p['pages'].append(p['pages'][1]),
                       lambda p:p['joins'][0].update(ratio='N:M'),
                       lambda p:p['joins'][0].update(b='unknown'),
                       lambda p:p['architecture']['starts'].pop('accept'),
                       lambda p:p['architecture']['edges'][0].update(a='unknown'),
                       lambda p:p['architecture']['edges'][0].update(only=['assign']),
                       lambda p:p['architecture']['modules']['conflict'].update(proof='no_proof'),
                       lambda p:p['architecture']['modules']['conflict'].update(status='待核'),
                       lambda p:p['architecture']['modules']['triage'].update(objects=['unknown']),
                       lambda p:p['architecture']['modules']['triage'].update(source='X:/private/mock'),
                       lambda p:p['blueprint'].update(brand='{{bad.abs}}'),
                       lambda p:p.update(events=[dict(object='slot',title='Missing',proof='sample')])]:
            with self.subTest(change=change):self.reject(change)

    def test_empty_gap_cannot_have_rows(self):
        self.a.update(gap='no details')
        with self.assertRaises(ValueError):compile_model(self.plan)


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--emit',type=Path)
    args=ap.parse_args()
    result=unittest.TextTestRunner().run(unittest.defaultTestLoader.loadTestsFromTestCase(ModelTests))
    if not result.wasSuccessful():
        raise SystemExit(1)
    if args.emit:
        args.emit.mkdir(parents=True,exist_ok=False)
        for name,variant in variants().items():
            (args.emit/(name+'.html')).write_bytes(build(variant).encode('utf-8'))
