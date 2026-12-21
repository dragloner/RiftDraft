import json
import unittest
from history import Riot, collect


class Fixture:
    def __init__(self):
        self.urls = []
        self.meta = {'matchId':'EUW1_123'}
        self.me = dict(teamId=100, participantId=2, teamPosition='MIDDLE',
                       championId=777, puuid='sample_puuid', win=True, item0=3091)
        other = dict(teamId=200,participantId=7,teamPosition='MIDDLE',championId=7,puuid='other')
        self.match = dict(metadata=self.meta, info=dict(queueId=400, mapId=11, gameEndTimestamp=123456789,
            gameDuration=1850, gameVersion='16.24.1.00',participants=[self.me,other]))
        self.frames = dict(metadata=self.meta, info={'frames':[{'events':[
            dict(participantId=2,timestamp=480123,type='ITEM_PURCHASED',itemId=3111),
            dict(participantId=7,timestamp=480500,type='ITEM_SOLD',itemId=1001),
            dict(participantId=7,timestamp=490000,type='ITEM_UNDO',beforeId=0,afterId=1001),
            dict(participantId=7,timestamp=520000,type='ITEM_DESTROYED',itemId=1001),
            dict(participantId=1,timestamp=530000,type='ITEM_PURCHASED',itemId=1001),
            dict(participantId=2,timestamp=550000,type='CHAMPION_KILL')]}]})

    def get(self, path):
        self.urls.append(path)
        if path.startswith('/riot/'): return {'puuid':'sample_puuid'}
        if '/ids?' in path: return ['EUW1_123','EUW1_123']
        if path.endswith('/timeline'): return self.frames
        return self.match


class HistoryTest(unittest.TestCase):
    ids = {777:'Yone',7:'Leblanc'}
    def test_deidentified(self):
        f = Fixture()
        exported = collect(f, 'two words#EUW', 400, self.ids)
        raw = json.dumps(exported)
        for private in ['sample_puuid', 'EUW1_123', 'two words', 'other', 'puuid', 'gameEndTimestamp']:
            self.assertNotIn(private, raw)
        self.assertEqual(len(exported['games']),1)
        game = exported['games'][0]
        self.assertEqual(game['items'],[3091])
        self.assertEqual([r[4] for r in game['events']],['buy','sell','undo','remove'])
        self.assertEqual(game['events'][0][:4],[480,'blue','mid','Yone'])
        self.assertEqual(game['events'][2][-1],1001)
        self.assertTrue(f.urls[0].endswith('two%20words/EUW'))
        self.assertEqual(len(f.urls),4)

    def test_skip_mismatched_incomplete_and_short_games(self):
        for field,value in [('gameEndTimestamp',0),('queueId',480),('gameDuration',100),('mapId',12)]:
            f = Fixture()
            f.match['info'][field] = value
            self.assertFalse(collect(f,'Test#EUW',400,self.ids)['games'])
            self.assertEqual(len(f.urls),3)

    def test_unknown_lane(self):
        f = Fixture()
        f.me['teamPosition']=''
        self.assertFalse(collect(f,'Test#EUW',400,self.ids)['games'])

    def test_identifier_rejected(self):
        f = Fixture()
        for name in ['noid','a/b#test','..#x','x#..']:
            with self.assertRaises(ValueError):collect(f,name,400,self.ids)
        self.assertEqual(f.urls,[])
        with self.assertRaises(ValueError):Riot('europe.example','bad')
        with self.assertRaises(ValueError):Riot('europe','bad')

    def test_mismatch(self):
        f = Fixture()
        f.frames['metadata'] = {'matchId':'NA1_123'}
        with self.assertRaises(ValueError): collect(f,'Test#EUW',400,self.ids)

    def test_limit(self):
        f = Fixture()
        self.assertEqual(collect(f,'Test#EUW',400,self.ids,detailed=0)['games'][0]['events'],[])
        self.assertEqual(len(f.urls),3)
