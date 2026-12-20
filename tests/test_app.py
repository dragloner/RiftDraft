import unittest, json, pathlib
from opgg import Provider,unpack,rows,normalize,token
class Check(unittest.TestCase):
    def test_decoder(self):
        self.assertEqual(unpack('class Data: x,y\n\nData(3,[null,true])'),{'x':3,'y':[None,True]})
    def test_unsafe_expressions(self):
        for e in ['x.y()','Data(__import__("os"))','Data(2*3)','Data(1,2)']:
            with self.assertRaises((ValueError,KeyError)): unpack('class Data: x\n\n'+e)
    def test_refuse_before_network(self):
        p=Provider({'Yone':777},'16.24')
        for args in [('Yone','mid','Yone'),('Yone','bot',''),('../','mid',''),('Yone','mid','http://example.org')]:
            with self.assertRaises(ValueError): p.fetch(*args)
        self.assertIsNone(p.session)
    def test_bad_rates(self):
        self.assertEqual(rows([dict(play=10,win=11,ids=[1]),dict(play=10,win=9,ids=['2'])]),[])
    def test_patch_and_id(self):
        for i,v in [(777,'16.23'),(2,'16.24')]:
            r=dict(data=dict(summary=dict(id=i,positions=[dict(name='MID')]),trends=dict(win=dict(version=v))))
            with self.assertRaises(ValueError): normalize(r,'Yone','mid','',{'Yone':777},'16.24')
    def test_catalog(self):
        d=json.loads(pathlib.Path('dist/catalog.json').read_text())
        self.assertEqual(len(set(d['ids'].values())),173)
        self.assertEqual(token('LeeSin'),'LEE_SIN')
        s=json.loads(pathlib.Path('src/samples.json').read_text())
        self.assertEqual({r['role'] for r in s},{'top','jungle','mid','adc','support'})
        for r in s:
            self.assertEqual(r['patch'],d['patch'])
            self.assertTrue(r['core'] and r['runes'])
            self.assertEqual(len(r['runes'][0]['ids']),9)
