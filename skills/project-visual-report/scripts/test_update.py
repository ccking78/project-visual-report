"""Incremental builds and release regression checks. Standard library only."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import runpy
import unittest

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent/'assets'
api = runpy.run_path(str(HERE/'update.py'))
parse = api['parser']().parse_args
read = api['read_json']
build = api['build']


class Rebuild(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dest = Path(folder.name)
        self.report = read(ASSETS/'report-example.json')
        self.project = read(ASSETS/'project-example.json')
        self.guide = read(ASSETS/'explore-example.json')

    def write(self, name, obj):
        f = self.dest / name
        f.write_text(json.dumps(obj, ensure_ascii=False), encoding='utf8')
        return str(f)

    def make(self, name, *extra, mode='report', reuse=None, doc=None):
        args = [mode, self.write('model.json', doc if doc is not None else self.report), str(self.dest/name)]
        if mode in ('report', 'explore'):
            args.extend(['--base',self.write('base.json', self.project)])
        if reuse:
            args.extend(['--reuse', str(self.dest/reuse)])
        return build(parse([*args,*extra]))

    def equal_html(self, left, right):
        def pages(folder):
            return {p.name:p.read_bytes() for p in (self.dest/folder).glob('*.html')}
        self.assertTrue(pages(left))
        self.assertEqual(pages(left), pages(right))

    def test_license_layouts_and_release_check(self):
        portable = runpy.run_path(str(HERE/'portable.py'))
        location, inventory = portable['license_location'], portable['inventory']
        root = self.dest/'repo/skills/project-visual-report'
        root.mkdir(parents=True)
        self.assertEqual(location(root), 'not_found')
        self.assertNotIn('LICENSE', inventory(root)['release'])
        self.assertIn('assets/numbers.js', inventory(root)['release'])
        (self.dest/'repo/LICENSE').write_bytes(b'fixture')
        self.assertEqual(location(root), 'repository')
        self.assertIn('LICENSE', inventory(root, distribution=True)['release'])
        (root/'LICENSE').write_bytes(b'fixture')
        self.assertEqual(location(root), 'bundled')
        self.assertNotIn('LICENSE', inventory(root, distribution=True)['release'])

    def test_all_routes(self):
        for mode, doc in [('blueprint',read(ASSETS/'blueprint-example.json')),('project',self.project),
                          ('report',self.report),('explore',self.guide)]:
            with self.subTest(mode=mode):
                self.make(mode, mode=mode, doc=doc)
                r = self.make(mode+'2', mode=mode, doc=doc,reuse=mode)
                self.assertEqual(r['scope'],'unchanged')
                self.assertEqual(len(r['files']['reused']),1)
                self.equal_html(mode,mode+'2')
                self.assertNotIn(str(self.dest), (self.dest/mode/api['STATE']).read_text(encoding='utf8'))

    def test_selected_edition(self):
        self.make('a','--all')
        self.report['editions']['demo']['routes'][0]['name'] = 'Independent rehearsal'
        change = self.make('b','--all',reuse='a')
        self.assertEqual(change['changed'],['editions/demo'])
        self.assertEqual(change['files']['reused'],['brief.html'])
        self.assertEqual(change['files']['built'],['demo.html'])
        self.make('full','--all')
        self.equal_html('b','full')

    def test_hidden_chapter(self):
        self.make('a','--all')
        self.report['pages'][-1]['label']='Changed'
        r=self.make('b','--all',reuse='a')
        self.assertEqual(r['files']['reused'],['brief.html'])
        self.make('clean','--all')
        self.equal_html('b','clean')
        self.report['pages'][-1]['speech']['priority']=0
        with self.assertRaises(ValueError):
            self.make('c','--all',reuse='b')
        self.assertFalse((self.dest/'c').exists())

    def test_shared_change(self):
        self.make('a','--all')
        self.project['blueprint']['brand']='New'
        change=self.make('b','--all',reuse='a')
        self.assertEqual(change['scope'],'full')
        self.assertFalse(change['files']['reused'])
        self.make('clean','--all')
        self.equal_html('b','clean')

    def test_derived_data_and_no_overwrite(self):
        self.make('a','--all')
        raw=(self.dest/'a/demo.html').read_bytes()
        self.project['analysis']['rows'][0]['visit']=1
        result=self.make('b','--all',reuse='a')
        self.assertEqual(len(result['files']['built']),2)
        self.assertNotEqual(raw,(self.dest/'b/demo.html').read_bytes())
        with self.assertRaises(ValueError):
            self.make('a','--all',reuse='b')
        self.assertEqual(raw,(self.dest/'a/demo.html').read_bytes())

    def test_changed_or_missing_output(self):
        self.make('a','--all')
        (self.dest/'a/demo.html').write_bytes(b'bad')
        (self.dest/'a/brief.html').unlink()
        change=self.make('b','--all',reuse='a')
        self.assertEqual(len(change['files']['built']),2)
        self.make('clean','--all')
        self.equal_html('b','clean')

    def test_corrupt_or_foreign_state(self):
        self.make('a','--all')
        with self.assertRaises(ValueError):
            self.make('b',mode='project',doc=self.project,reuse='a')
        (self.dest/'a'/api['STATE']).write_bytes(b'{"mode":"report","mode":"report"}')
        with self.assertRaises(ValueError):
            self.make('b','--all',reuse='a')
        self.assertFalse((self.dest/'b').exists())

    def test_check_is_read_only(self):
        self.make('a','--all')
        result=self.make('b','--all','--check',reuse='a')
        self.assertEqual(len(result['files']['checked']),2)
        self.assertFalse((self.dest/'b').exists())

    def test_output_selection_and_browse(self):
        self.make('a','--all')
        r=self.make('b','--edition','brief','--browse',reuse='a')
        self.assertEqual(r['files']['omitted'],['demo.html'])
        self.assertEqual(r['files']['built'],['brief.html'])
        self.assertFalse((self.dest/'b/demo.html').exists())
        self.assertNotIn('id="pvt-plan"',(self.dest/'b/brief.html').read_text(encoding='utf8'))

    def test_ignore_untrusted_path_in_state(self):
        self.make('a')
        f=self.dest/'a'/api['STATE']
        d=read(f)
        d['files']['../../extra.html']=d['files'].pop('demo.html')
        f.write_text(json.dumps(d),encoding='utf8')
        r=self.make('b',reuse='a')
        self.assertEqual(r['files']['built'],['demo.html'])
        self.assertEqual([p.name for p in (self.dest/'b').glob('*.html')],['demo.html'])

    def test_tracked_step(self):
        file=self.write('ref.json',{'data':'private evidence'})
        opts=('--track','intake',file)
        self.make('a',*opts,mode='explore',doc=self.guide)
        self.write('ref.json',{'data':'revised evidence'})
        r=self.make('b',*opts,mode='explore',doc=self.guide,reuse='a')
        self.assertEqual(r['scope'],'tracked steps')
        known=r['impact']['intake']['known']
        self.assertIn('match',known)
        self.assertIn('dispatch',known)
        self.assertNotIn('check',known)
        self.assertFalse(r['files']['reused'])
        self.assertNotIn(b'revised evidence',(self.dest/'b/explore.html').read_bytes())
        self.assertNotIn('ref.json',(self.dest/'b'/api['STATE']).read_text(encoding='utf8'))

    def test_rule_widens_review(self):
        self.make('a', mode='explore',doc=self.guide)
        self.guide['rules']['clash']['limit']='Recheck assumptions'
        r=self.make('b',mode='explore',doc=self.guide,reuse='a')
        self.assertEqual(r['scope'],'full')
        self.assertIn('guide-rules/clash',r['changed'])
        self.assertIn(self.guide['rules']['clash']['node'],r['impact'])

    def test_no_cross_version_reuse(self):
        self.make('a','--all')
        prev=api['engine_key']
        try:
            build.__globals__['engine_key']=lambda:'different-engine'
            result=self.make('b','--all',reuse='a')
            self.assertFalse(result['files']['reused'])
            self.assertIn('engine',result['inputs'])
        finally:
            build.__globals__['engine_key']=prev

    def test_external_data_and_fingerprint(self):
        import csv
        from hashlib import sha256
        table=self.dest/'pairs.csv'
        data=self.project['analysis']
        rows=data.pop('rows')
        with table.open('x',encoding='utf8',newline='') as fp:
            writer=csv.DictWriter(fp,fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
        data['expectedSha256']=sha256(table.read_bytes()).hexdigest()
        self.make('a','--all','--table',str(table))
        result=self.make('b','--all','--table',str(table),reuse='a')
        self.assertEqual(len(result['files']['reused']),2)
        table.write_bytes(table.read_bytes()+b'\n')
        with self.assertRaisesRegex(ValueError,'source changed'):
            self.make('c','--all','--table',str(table),reuse='a')
        self.assertFalse((self.dest/'c').exists())

    def test_old_schema_and_direct_compiler_match(self):
        self.project['version']='3.0-a2'
        self.report['version']='3.0-b1'
        self.guide['version']='3.0-b2'
        self.make('both','--all')
        self.make('guide',mode='explore',doc=self.guide)
        report=runpy.run_path(str(HERE/'report.py'))
        combined=report['combine'](self.project,self.report)
        for k in ('brief','demo'):
            t=report['render'](*report['compile_report'](combined,k)[:3])
            self.assertEqual((self.dest/'both'/(k+'.html')).read_bytes(),t.encode('utf8'))
        self.guide['version']='unknown'
        with self.assertRaises(ValueError):
            self.make('other',mode='explore',doc=self.guide,reuse='guide')

    def test_summary_only_small_changes(self):
        report=runpy.run_path(str(HERE/'report.py'))
        for row in self.project['analysis']['rows']:
            row.update(total=100000,visit=1 if row['arm']=='原流程' else 2)
        p=self.project['blueprint']
        p['byline']='Change {{attend.signed}}'
        spec=report['combine'](self.project,self.report)
        b,core,plan,_=report['compile_report'](spec,'brief')
        self.assertEqual(b['byline'],'Change ↑<0.01')
        stats=core['stats']
        self.assertEqual(stats['metrics'][0]['direction'],1)
        self.assertEqual(stats['cells']['-1,-1']['v'][0],['0.00','0.00','0.00'])
        self.assertNotIn('pairs',stats)

    def test_validate_all_before_writing(self):
        self.report['editions']['brief']['order']=['absent','value']
        with self.assertRaises(ValueError):
            self.make('a','--all')
        self.assertFalse((self.dest/'a').exists())


if __name__ == '__main__':
    unittest.main()
