"""Local import of *completed* Summoner's Rift games. No player data sent to OP.GG."""
import getpass
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import warnings
from pathlib import Path

ROOT = Path(__file__).resolve().parent
QUEUES = {400: 'Draft', 480: 'Swiftplay', 420: 'Solo/Duo', 440: 'Flex'}
LANES = {'TOP': 'top', 'JUNGLE': 'jungle', 'MIDDLE': 'mid', 'BOTTOM': 'adc', 'UTILITY': 'support'}
REGIONS = {'europe', 'americas', 'asia', 'sea'}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError("redirect")


class Riot:
    def __init__(self, region, key):
        if region not in REGIONS or not re.fullmatch(r'RGAPI-[0-9a-fA-F-]{36}', key):
            raise ValueError('region or key')
        self.base = 'https://' + region + '.api.riotgames.com'
        self.opener = urllib.request.build_opener(NoRedirect)
        self.key = key
        self.last = 0

    def get(self, path):
        time.sleep(max(0, self.last + 0.25 - time.monotonic()))
        self.last = time.monotonic()
        req = urllib.request.Request(self.base + path, headers={'X-Riot-Token': self.key})
        with self.opener.open(req, timeout=20) as res:
            buf = res.read(8_000_001)
        if len(buf) > 8_000_000:
            raise ValueError('response size')
        return json.loads(buf)


def summary(doc, puuid, queue, ids):
    info = doc['info']
    if (info.get('queueId') != queue or queue not in QUEUES or info.get('mapId') != 11
            or not info.get('gameEndTimestamp') or info.get('gameDuration', 0) < 300):
        return None
    players = info['participants']
    mine = next((p for p in players if p.get('puuid') == puuid), None)
    if not mine or mine.get('championId') not in ids or mine.get('teamPosition') not in LANES:
        return None
    lineup = {}
    for p in players:
        if p.get('championId') in ids and p.get('teamPosition') in LANES:
            side = 'blue' if p['teamId'] == mine['teamId'] else 'red'
            lineup[p['participantId']] = [side, LANES[p['teamPosition']], ids[p['championId']]]
    patch = '.'.join(info['gameVersion'].split('.')[:2])
    if not re.fullmatch(r'\d{1,2}\.\d{1,2}', patch):
        return None
    return dict(queue=queue, patch=patch, role=LANES[mine['teamPosition']],
                champ=ids[mine['championId']], won=bool(mine.get('win')),
                seconds=int(info['gameDuration']), line=list(lineup.values()),
                items=[mine['item'+str(i)] for i in range(6) if mine.get('item'+str(i),0)>0],
                events=[]), lineup


def ledger(doc, lineup, duration):
    """Keep events, not a guessed inventory. Undos and automatic removals stay visible."""
    result = []
    actions = {'ITEM_PURCHASED':'buy', 'ITEM_SOLD':'sell', 'ITEM_DESTROYED':'remove', 'ITEM_UNDO':'undo'}
    for frame in doc['info']['frames']:
        for evt in frame.get('events', []):
            action = actions.get(evt['type'])
            who = lineup.get(evt.get('participantId'))
            if action and who:
                t = int(evt['timestamp']) // 1000
                if not 0 <= t <= duration + 5:
                    continue
                result.append([t, *who, action, int(evt.get('itemId') or evt.get('beforeId') or 0),
                               int(evt.get('afterId') or 0)])
    return sorted(result, key=lambda x: x[0])


def collect(client, riot_id, queue, ids, limit=12, detailed=3):
    name, sep, tag = riot_id.strip().rpartition('#')
    if (not sep or not 1 <= len(name) <= 32 or not 1 <= len(tag) <= 10 or queue not in QUEUES
            or not 1 <= limit <= 20 or not 0 <= detailed <= 5
            or any(v in ('.','..') or '/' in v or '\\' in v for v in (name,tag))):
        raise ValueError('parameters')
    esc = lambda s: urllib.parse.quote(s, safe='')
    puuid = client.get('/riot/account/v1/accounts/by-riot-id/'+esc(name)+'/'+esc(tag))['puuid']
    if not re.fullmatch('[A-Za-z0-9_-]{1,150}', puuid):
        raise ValueError('identifier')
    root = '/lol/match/v5/matches/'
    mids = client.get(root+'by-puuid/'+esc(puuid)+'/ids?queue='+str(queue)+'&start=0&count='+str(limit))
    result = []
    for mid in list(dict.fromkeys(mids))[:limit]:
        if not re.fullmatch('[A-Z0-9]{2,6}_[0-9]+',mid):
            raise ValueError('match')
        doc = client.get(root+mid)
        if doc['metadata']['matchId'] != mid:
            raise ValueError('match')
        pair = summary(doc, puuid, queue, ids)
        if pair is None:
            continue
        row, lineup = pair
        if len(result) < detailed:
            try:
                timeline = client.get(root+mid+'/timeline')
                if timeline['metadata']['matchId'] != mid:
                    raise ValueError('timeline')
                row['events'] = ledger(timeline, lineup, row['seconds'])
            except urllib.error.HTTPError as exc:
                if exc.code != 404:
                    raise
        result.append(row)
    return {'format':'RiftDraft/1','queue':queue,'games':result}


def main():
    print('RiftDraft · История завершённых матчей. Запрос уходит только в Riot.')
    print('Файл не содержит имён игроков. Храни его у себя.')
    region = input('Маршрут для EUW, EUNE и RU — europe [Enter], также americas / asia / sea: ').strip().lower() or 'europe'
    queue = int(input('400 Draft [Enter], 480 Swiftplay, 420 Solo/Duo, 440 Flex: ') or '400')
    name = input('Свой Riot ID (Имя#Тег): ')
    with warnings.catch_warnings():
        warnings.simplefilter('error', getpass.GetPassWarning)
        key = getpass.getpass('Ключ приложения из Developer Portal (ввод скрыт): ').strip()
    ids = {v:k for k,v in json.loads((ROOT/'dist/catalog.json').read_text())['ids'].items()}
    print('Запрашиваю до 12 игр и 3 хронологий…')
    payload = collect(Riot(region,key),name,queue,ids)
    if not payload['games']:
        print('В выбранной очереди нет подходящих завершённых матчей.')
        return
    folder = ROOT/'private'
    folder.mkdir(mode=0o700,exist_ok=True)
    dest = folder/('history-'+str(queue)+'-'+str(time.time_ns())+'.json')
    with dest.open('x',encoding='utf8') as f:
        json.dump(payload,f,separators=(',',':'))
    print('Матчей:',len(payload['games']), '· Открой «История» и выбери private/'+dest.name)


if __name__ == '__main__':
    try:
        main()
    except urllib.error.HTTPError as exc:
        print('Riot HTTP',exc.code,{403:'Проверь доступ и ключ.',404:'Проверь Riot ID и регион.',429:'Достигнут лимит. Повтори позже.'}.get(exc.code,'Запрос отклонён.'))
        sys.exit(1)
    except (ValueError, KeyError, TypeError, OSError, EOFError, getpass.GetPassWarning):
        print('Импорт остановлен. Проверь данные, сеть и доступность скрытого ввода в консоли.')
        sys.exit(1)
