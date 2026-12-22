"""Offline regression checks for the report builder. Uses only a fictional service example."""
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
import runpy
import unittest

ROOT=Path(__file__).resolve().parents[1]
lib=runpy.run_path(str(ROOT/'scripts'/'report.py'))
compile_report, render = lib['compile_report'],lib['render']
base,story=(lib['bp']['load'](ROOT/'assets'/filename)
            for filename in ('project-example.json','report-example.json'))


def assemble(s,edition='demo',browse=False,addons=None):
    b,m,t,_=compile_report(s,edition,browse=browse)
    return render(b,m,t,addons)


class ReportTests(unittest.TestCase):
    def setUp(self):
        self.doc=deepcopy(lib['combine'](base,story))
        self.profile=self.doc['editions']['demo']
        self.pages=self.doc['pages']
        self.roles=self.pages[1]['content']['roles']
        self.trace=self.pages[-1]['content']['cases'][0]
        self.route=self.profile['routes'][0]

    def reject(self,edition='demo'):
        with self.assertRaises(ValueError):
            assemble(self.doc,edition)

    def test_two_plans_and_scoped_assets(self):
        before=deepcopy(self.doc)
        full=assemble(self.doc)
        brief=assemble(self.doc,'brief')
        self.assertEqual(before,self.doc)
        for output,n in ((full,5),(brief,2)):
            self.assertEqual(output.count('<button type="button" data-page-key='),n)
            self.assertIn('id="pvt-plan"',output)
            self.assertNotIn('window.ProjectViews.cover=',output)
            self.assertNotIn('window.ProjectViews.team=',output)
        self.assertIn('window.ProjectViews.loop=',full)
        for marker in ('window.ProjectViews.loop=', 'window.ProjectViews.architecture=', 'window.ProjectViews.data=',self.trace['title']):
            self.assertNotIn(marker,brief)
        _,m,plan,_=compile_report(self.doc,'brief')
        self.assertNotIn('pairs',m['stats'])
        self.assertEqual(set(m['stats']['cells']),{'-1,-1'})
        self.assertNotIn('modules',m['arch'])
        self.assertEqual([v[:3] for v in m['stats']['cells']['-1,-1']['v']],[['80.00','80.00','0.00'],['2','1','-1']])
        self.assertEqual(len(plan['pages']),2)

    def test_route_reorder(self):
        self.profile['order'].reverse()
        b,m,t,_=compile_report(self.doc,'demo')
        self.assertEqual(t['routes'][0]['steps'][0][0],5)
        self.assertEqual(t['routes'][0]['steps'][-1][0],1)
        self.assertEqual(m['pages'][0]['type'],'loop')
        self.assertIn('pvt-plan',render(b,m,t))

    def test_hidden_required_and_unavailable_target(self):
        self.pages[2]['speech']['priority']=1
        self.reject('brief')
        self.pages[2]['speech']['priority']=2
        self.doc['editions']['brief']['routes']=[deepcopy(self.route)]
        self.reject('brief')

    def test_nested_conditions_and_multiple_pages(self):
        extra=deepcopy(self.pages[1])
        extra['id']='second'
        extra['speech']['priority']=3
        extra['content']['outcomes'].append({'when':'hide','caption':'never exported'})
        self.profile['flags']['hide']=False
        self.profile['order'].append('second')
        self.pages.append(extra)
        h=assemble(self.doc)
        self.assertNotIn('never exported',h)
        self.assertIn('data-page-key="second"',h)
        self.assertEqual(h.count('window.ProjectViews.value='),1)
        del self.profile['flags']['hide']
        self.reject()

    def test_missing_or_duplicate_page_keys(self):
        self.pages[1]['id']='blueprint'
        self.reject()
        self.pages[1]['id']='../remote'
        self.reject()
        self.pages[1]['id']='constructor'
        self.reject()

    def test_referenced_page_and_timing_guards(self):
        self.route['reserve']+=1
        self.reject()
        self.route['reserve']-=1
        self.route['steps'][0][5]=0
        self.reject()
        self.route['steps'][0][5]=1
        self.route['steps'][2][0]='notknown'
        self.reject()
        self.route['steps'][2][0]='value'
        self.reject()

    def test_explicitly_untimed(self):
        for p in self.pages:
            p.pop('speech')
        self.reject()
        h=assemble(self.doc,browse=True)
        self.assertNotIn('id="pvt-plan"',h)
        self.assertNotIn('function talkExtras(',h)

    def test_claim_binding(self):
        self.pages[0]['title'][0]='{{attend.numB}} / {{attend.denB}}'
        self.pages[1]['speech']['core']='{{repair.diff}}'
        b,m,t,_=compile_report(self.doc,'demo')
        self.assertEqual(b['title'][0],'8 / 10')
        self.assertEqual(t['pages'][1]['core'],'-1')
        self.pages[1]['speech']['core']='{{unknown.diff}}'
        self.reject()

    def test_role_integrity(self):
        a=self.roles[0]['actions'][0]
        mod=a['module']
        a['module']='finish'
        self.reject()
        a['module']=mod
        self.roles[0]['id']='newrole'
        self.reject()

    def test_result_origin(self):
        found=self.pages[1]['content']['outcomes'][0]
        found['before']='42'
        self.reject()
        del found['before']
        found['metric']='notknown'
        self.reject()
        found['metric']='attend'
        found['proof']='unknown'
        self.reject()

    def test_trace_mapping(self):
        self.trace['steps'][0]['rows']=[0]
        self.reject()
        self.doc['blueprint']['evidence']['sample'].update(columns=['time','note'],rows=[['1','A']])
        assemble(self.doc)
        self.trace['steps'][1]['rows']=[0]
        self.reject()
        self.trace['steps'][1]['rows']=[-1]
        self.reject()

    def test_trace_timeline_and_case_assignment(self):
        clone=deepcopy(self.trace)
        clone['id']='another'
        self.pages[-1]['content']['cases'].append(clone)
        self.reject()
        self.pages[-1]['content']['cases'].pop()
        self.pages[-1]['content']['interval']=1
        self.reject()

    def test_closing_question_inconsistent_target(self):
        self.pages.append(dict(type='close',label='End',title=['Thanks','Review'],scope='sample',
                               content=dict(message='done',signature='Team',questions=[dict(label='Jump',page='data',module='conflict')])))
        self.profile['order'].append('close')
        with self.assertRaises(ValueError):
            assemble(self.doc,browse=True)

    def test_public_text_only(self):
        self.pages[1]['content']['note']='</script><b>demo</b>'
        h=assemble(self.doc)
        self.assertNotIn('</script><b>demo',h)
        self.assertIn(r'\u003c/script\u003e',h)
        self.pages[1]['content']['note']='C:/Users/example'
        self.reject()

    def test_addons_are_explicit_and_scoped(self):
        self.pages.append(dict(type='custom',id='elapsed',label='Time',title=['Time','sample'],scope='example',
                               content={'unit':'min','elapsed':2}))
        self.profile['order'].append('elapsed')
        with self.assertRaises(ValueError):
            assemble(self.doc,browse=True)
        with TemporaryDirectory() as folder:
            js,css=[Path(folder)/('extra.'+ext) for ext in ('js','css')]
            js.write_text('window.ProjectViews.elapsed=ui=>({render(s,t,b){b.textContent=ui.cfg.unit}});',encoding='utf8')
            css.write_text('[data-page=elapsed] #surface{color:var(--teal)}',encoding='utf8')
            addons={'elapsed':dict(js=js,css=css)}
            h=assemble(self.doc,browse=True,addons=addons)
            self.assertIn('window.ProjectViews.elapsed=ui=>',h)
            self.assertNotIn('window.ProjectViews.elapsed=ui=>',assemble(self.doc,'brief',True,addons))
            js.write_text('</script>',encoding='utf8')
            with self.assertRaises(ValueError):
                assemble(self.doc,browse=True,addons=addons)

    def test_shared_aggregates(self):
        self.doc['editions']['other']=deepcopy(self.profile)
        self.doc['editions']['other']['order'].reverse()
        cache={}
        compiled=[compile_report(self.doc,k,_cache=cache) for k in ['demo','other']]
        self.assertEqual(len(cache),1)
        self.assertEqual(compiled[0][1]['edition'],'demo')
        self.assertEqual(compiled[0][1]['pages'][0]['type'],'blueprint')
        self.assertEqual(compiled[1][1]['pages'][0]['type'],'loop')
        self.assertEqual(assemble(self.doc,'other'),render(*compiled[1][:3]))


if __name__=='__main__':
    unittest.main()
