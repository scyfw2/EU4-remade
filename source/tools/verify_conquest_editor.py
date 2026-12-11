"""Exercise a published Windows game using an isolated save directory.

Usage: python tools/verify_conquest_editor.py PATH_TO_GAME
"""
import argparse
import hashlib
import json
import socket
import subprocess
import tempfile
import time
from contextlib import contextmanager
from http.client import HTTPConnection
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen


@contextmanager
def server(game, saves):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    base = f'http://127.0.0.1:{port}'
    with (saves.parent/'host.log').open('ab') as log:
        process = subprocess.Popen([str(game/'Ew4.Web.exe'), '--urls', base, '--save-root', str(saves),
                                    '--contentRoot', str(game)], cwd=game, stdout=log, stderr=subprocess.STDOUT)
        try:
            deadline = time.monotonic() + 180
            while True:
                if process.poll() is not None:
                    raise RuntimeError('Game exited during startup')
                try:
                    with urlopen(base+'/conquest-pages.json', timeout=15) as response:
                        menu = json.load(response)
                    break
                except (URLError, TimeoutError):
                    if time.monotonic() >= deadline:
                        raise
                    time.sleep(.2)
            def api(route, payload=None, reject=False):
                connection = HTTPConnection('127.0.0.1', port, timeout=180)
                try:
                    connection.request('POST', '/api/'+route, json.dumps(payload or {}).encode(),
                                       {'Content-Type':'application/json'})
                    response = connection.getresponse()
                    assert response.status == 200, (route, response.status)
                    reply = json.load(response)
                finally:
                    connection.close()
                assert reply['ok'] != reject, (route,reply.get('message'))
                return reply.get('data', reply)
            yield api, menu
        finally:
            process.terminate()
            process.wait(timeout=15)


def fingerprints(saves):
    files = [saves/'account.json', *(saves/'saves').rglob('slot-*.json')]
    return {p.relative_to(saves):hashlib.sha256(p.read_bytes()).digest() for p in files}


def simulate_rounds(api, token, state, rounds=1, checkpoints=False):
    target = state['round'] + rounds
    last_snapshot = state['round']
    countries = {f['id']:f['name'] for f in state['view']['factions']}
    deadline = time.monotonic() + 300
    while True:
        state = api('editor-simulate', {'token':token,'revision':state['revision'],'rounds':rounds,
                                        'roundCheckpoints':checkpoints})
        if state.get('roundCheckpoint') or state['done']:
            if checkpoints:
                assert state['view']['round']==state['round']==last_snapshot + 1
                assert all('industry' in f['resources'] and 'money' in f['resources'] for f in state['view']['factions'])
                last_snapshot=state['round']
        else:
            assert 'view' not in state
            assert countries[state['activeFaction']] == state['activeFactionName']
        if state['done']:
            assert state['round']==target
            return state
        assert state['round'] < state['targetRound'] == target
        assert time.monotonic() < deadline, 'Simulation did not finish a round'
        rounds = 0


def check_strategic_sites(view, countries):
    factions = {f['country']: f['id'] for f in view['factions']}
    forts = {(u['owner'], u['cell']) for u in view['units'] if u['category']=='fort' and u['constructionTurns']==0}
    assert any(c['strategicCells'] for c in countries)
    for c in countries:
        owner = factions[c['id']]
        sites = c['strategicCells']
        assert len(sites)<=2
        for i,site in enumerate(sites):
            cell = view['cells'][site]
            assert cell['owner']==owner and not cell['sea']
            assert cell['buildingKind']=='city' or (owner,site) in forts
            assert all(hex_distance(site, other, view['width'])>=7 for other in [c['capitalCell'], *sites[:i]])


def hex_distance(left, right, width):
    row1, col1 = divmod(left, width)
    row2, col2 = divmod(right, width)
    dq, dr = col2 - row2//2 - (col1 - row1//2), row2-row1
    return max(abs(dq), abs(dr), abs(dq+dr))


def create_sea_opening(api):
    draft = api('editor-open', {'scenario':'conquestfareast14'})
    token = draft['token']
    view = draft['view']
    owner = next(f['id'] for f in view['factions'] if f['country']=='qin')
    profiles = draft['options']['units'][owner]
    french = next(f['id'] for f in view['factions'] if f['country']=='fra')
    gun = next(p['profile'] for p in draft['options']['units'][french] if p['kind']=='light_artillery')
    infantry = next(p['profile'] for p in profiles if p['kind']=='line_infantry' and p['grade']==2)
    frigate = next(p['profile'] for p in profiles if p['kind']=='frigate')
    fort = next(p['profile'] for p in profiles if p['category']=='fort')
    occupied = {u['cell'] for u in view['units']}
    water = [i for i,c in enumerate(view['cells']) if c['active'] and c['sea'] and
             c['geographyType']=='none' and i not in occupied]
    neutral = next(i for i in water if draft['initialOwners'][i] is None)
    ports = [i for i in water if view['cells'][i]['buildingKind']=='port']
    foreign_port = next(i for i in ports if view['cells'][i]['owner'] not in (None, owner))
    own_port, coast = [i for i in ports if view['cells'][i]['owner']==owner][:2]
    assert not view['cells'][own_port]['fitPortToCoast']
    land = next(i for i,c in enumerate(view['cells']) if c['active'] and not c['sea'] and
                c['owner']==owner and c['geographyType']=='none' and i not in occupied)

    def edit(op, cell, reject=False, **fields):
        return api('editor-edit', {'token':token,'revision':draft['revision'],'op':op,
                                   'cell':cell,**fields}, reject=reject)

    def deploy(cell, profile, reject=False):
        return edit('setUnit', cell, reject, owner=owner, profile=profile)

    deploy(neutral, fort, reject=True)
    deploy(land, frigate, reject=True)
    draft = deploy(neutral, infantry)
    deploy(neutral, frigate, reject=True)
    draft = deploy(own_port, frigate)
    for source, profile in ((neutral, infantry), (own_port, frigate)):
        deploy(foreign_port, profile, reject=True)
        unit = next(u for u in draft['view']['units'] if u['cell']==source)
        edit('moveUnit', source, reject=True, unitId=unit['id'], to=foreign_port)
    draft = deploy(coast, infantry)
    transport = next(u for u in draft['view']['units'] if u['cell']==coast)
    assert transport['transport']
    draft = edit('removeUnit', coast, unitId=transport['id'])

    # Reuse a known coastal hex to exercise port construction and relocation under a foreign garrison.
    draft = edit('removeBuilding', coast)
    assert draft['view']['cells'][coast]['buildingKind'] is None and draft['view']['cells'][coast]['owner']==owner
    draft = edit('setUnit', coast, owner=french, profile=gun)
    edit('setBuilding', coast, reject=True, kind='port', owner=owner, level=1)
    edit('moveBuilding', own_port, reject=True, to=coast)
    new_port = next(i for i in water if not view['cells'][i]['buildingKind'] and i!=neutral
                    and view['cells'][i]['owner'] in (None,owner) and any(
                        c['active'] and not c['sea'] and c['geographyType']=='none'
                        for j,c in enumerate(view['cells']) if hex_distance(i,j,view['width'])==1))
    draft = edit('moveBuilding', own_port, to=new_port)
    assert draft['view']['cells'][new_port]['fitPortToCoast']
    draft = edit('setBuilding', own_port, kind='port', owner=owner, level=1)
    assert draft['view']['cells'][own_port]['fitPortToCoast']
    expected = []
    for cell, faction, profile, transport in ((neutral, owner, infantry, True), (own_port, owner, frigate, False),
                                               (coast, french, gun, True)):
        unit, = (u for u in draft['view']['units'] if u['cell']==cell)
        assert (unit['owner'], unit['profile'], unit['transport']) == (faction, profile, transport)
        expected.append(unit)
        assert draft['view']['cells'][cell]['owner'] == view['cells'][cell]['owner']
    card = api('editor-save', {'token':token,'revision':draft['revision'],'name':'海上远征开局'})
    api('editor-close', {'token':token})
    return card['id'], expected, (new_port, own_port)


def test(game, saves):
    with server(game,saves) as (api,menu):
        pages = menu['pages']
        assert len(pages)==2 and pages[1]['slots'][2]=={'editor':True}
        templates = [s['scenario'] for p in pages for s in p['slots'] if s and 'scenario' in s]
        assert len(templates)==8 and templates[:6]==['conquest'+str(n) for n in range(1,7)]
        original = api('start',{'scenario':'conquest1','country':'gbr'})
        api('save',{'mode':2,'slot':1,'revision':original['revision']})
        before = fingerprints(saves)
        for identifier in templates[1:]:
            opened = api('editor-open',{'scenario':identifier})
            assert opened['view']['scenario']==identifier and opened['options']['units']
            api('editor-close',{'token':opened['token']})
        draft = api('editor-open',{'scenario':'conquest1'})
        owners = draft['initialOwners']
        token = draft['token']
        api('editor-save',{'token':token,'revision':draft['revision'],'name':'内置征服','overwrite':True},reject=True)
        assert api('editor-maps')==[]
        names = json.loads((game/'wwwroot/editor-city-names.json').read_bytes())
        cell, name = next((int(i), n['zh']) for i,n in names['maps']['europe'].items() if n['en']=='Nottingham')
        assert name=='诺丁汉' and not draft['view']['cells'][cell]['buildingKind']
        foreign = next(f['id'] for f in draft['view']['factions'] if f['id']!=draft['initialOwners'][cell])
        api('editor-edit',{'token':token,'revision':draft['revision'],'op':'setUnit','cell':cell,'owner':foreign,
                           'profile':draft['options']['units'][foreign][0]['profile']},reject=True)
        draft = api('editor-edit',{'token':token,'revision':draft['revision'],'op':'setBuilding','cell':cell,
                                   'kind':'city','level':2,'name':name})
        current = simulate_rounds(api, token, draft, 2, checkpoints=True)
        assert current['simulatedRounds']==2
        card = api('editor-save',{'token':token,'revision':current['revision'],'name':'Nottingham · 第三回合'})
        reset = api('editor-reset',{'token':token,'revision':current['revision']})
        assert all(reset['view'][k]==draft['view'][k] for k in ('round','cells','units'))
        api('editor-close',{'token':token})
        assert fingerprints(saves)==before
        assert api('action',{'op':'state'})['units']==original['units']
    with server(game,saves) as (api,_):
        assert card in api('editor-maps')
        source_dir = saves/'custom-conquests'/card['id']
        source_hashes = {p:hashlib.sha256(p.read_bytes()).digest() for p in source_dir.iterdir()}
        reopened = api('editor-open',{'scenario':card['id']})
        assert reopened['view']['customName']==card['name'] and reopened['view']['customScenario']==card['id']
        assert reopened['simulatedRounds']==0 and not reopened['canReset'] and reopened['initialOwners']==owners
        fields = ('round','cells','units','factions','activeFaction')
        assert all(reopened['view'][k]==current['view'][k] for k in fields)
        assert reopened['commandersByUnit']==current['commandersByUnit']
        countries = api('countries', {'scenario':card['id']})
        check_strategic_sites(reopened['view'], countries)
        capital = next(c['capitalCell'] for c in countries if c['id']=='gbr')
        cells = reopened['view']['cells']
        british = next(f['id'] for f in reopened['view']['factions'] if f['country']=='gbr')
        assert cells[capital]['owner']==british
        assert all('capitalCell' not in c for c in api('countries', {'scenario':'conquest1'}))
        token = reopened['token']
        changed = api('editor-edit',{'token':token,'revision':reopened['revision'],'op':'setBuilding','cell':cell,
                                     'kind':'city','level':3,'name':'Nottinghamshire'})
        advanced = simulate_rounds(api, token, changed)
        assert advanced['round']==reopened['round']+1 and advanced['simulatedRounds']==1
        reset = api('editor-reset',{'token':token,'revision':advanced['revision']})
        assert all(reset['view'][k]==changed['view'][k] for k in fields)
        dest = next(i for i,c in enumerate(cells) if c['active'] and not c['sea'] and not c['buildingKind']
                    and c['owner']==british and c['geographyType']=='none')
        moved = api('editor-edit',{'token':token,'revision':reset['revision'],'op':'moveBuilding','cell':capital,'to':dest})
        second = api('editor-save',{'token':token,'revision':moved['revision'],'name':'独立地图'})
        api('editor-close',{'token':token})
        assert second['id']!=card['id'] and second['baseScenario']==card['baseScenario']
        clone = api('editor-open',{'scenario':second['id']})
        assert all(clone['view'][k]==moved['view'][k] for k in fields)
        copied_countries = api('countries', {'scenario':second['id']})
        assert next(c['capitalCell'] for c in copied_countries if c['id']=='gbr')==dest
        check_strategic_sites(clone['view'], copied_countries)
        assert next(c['capitalCell'] for c in api('countries', {'scenario':card['id']}) if c['id']=='gbr')==capital
        updated = api('editor-edit',{'token':clone['token'],'revision':clone['revision'],'op':'setBuilding',
                                     'cell':cell,'kind':'city','level':4,'name':'Nottingham Castle'})
        payload = {'token':clone['token'],'revision':updated['revision'],'name':second['name'],'overwrite':True}
        assert api('editor-save',payload)==second
        assert api('editor-save',payload)==second
        assert api('editor-maps')==[card,second]
        api('editor-close',{'token':clone['token']})
        assert all(hashlib.sha256(p.read_bytes()).digest()==digest for p,digest in source_hashes.items())
        assert fingerprints(saves)==before
        played = api('start',{'scenario':card['id'],'country':'gbr'})
        assert played['round']==3 and played['customName']==card['name'] and played['cells'][cell]['name']==name
        api('save',{'mode':2,'slot':2,'revision':played['revision']})
        loaded = api('load',{'mode':2,'slot':2})
        assert loaded['customScenario']==card['id'] and loaded['units']==played['units']
        assert api('load',{'mode':2,'slot':1})['units']==original['units']
        sea_opening, sea_units, edited_ports = create_sea_opening(api)
    with server(game,saves) as (api,_):
        played = api('start',{'scenario':second['id'],'country':'gbr'})
        assert played['customScenario']==second['id'] and played['cells'][cell]['name']=='Nottingham Castle'
        reopened = api('editor-open', {'scenario':sea_opening})
        api('editor-close', {'token':reopened['token']})
        played = api('start', {'scenario':sea_opening,'country':'qin'})
        for state in (reopened['view'], played):
            assert all(state['cells'][i]['fitPortToCoast'] for i in edited_ports)
            for expected in sea_units:
                unit = next(u for u in state['units'] if u['id']==expected['id'])
                assert all(unit[k]==expected[k] for k in ('cell','owner','profile','category','transport'))


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game',type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='ew4-editor-test-') as work:
        test(args.game.resolve(),Path(work)/'saves')
    print('Conquest editor checks passed.')
