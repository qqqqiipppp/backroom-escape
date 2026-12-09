# docs/design/09-items-start-exit.md 표 → src/props-data.js (재료 18종 모형 · 시작 방 · 탈출 방)
import re, json, os
ROOT = os.path.join(os.path.dirname(__file__), '..')
src = open(f'{ROOT}/docs/design/09-items-start-exit.md').read()
THEME = {'주방': 'kitchen', '안방': 'bedroom', '서재': 'study', '놀이방': 'playroom', '화장실': 'bathroom'}
num = r'-?\d+(?:\.\d+)?'
nums = lambda s: [float(x) for x in re.findall(num, s.replace('−', '-'))]
hexes = lambda s: [int(h, 16) for h in re.findall(r'#([0-9A-Fa-f]{6})', s)]
cells = lambda l: [c.strip() for c in l.strip().strip('|').split('|')]

def shape(s):  # '직육면체 a × b × c' · '원기둥 지름 a × 길이 b · y축' · '구 지름 a'
    n = nums(s)
    if s.startswith('직육면체'): return {'box': n[:3]}
    if s.startswith('원기둥'): return {'cyl': n[:2], 'axis': 'u' if 'u축' in s else 'd' if 'd축' in s else 'y'}
    if s.startswith('구'): return {'sph': n[0]}

def parts(block):  # 부품 표 (5열)
    out = []
    for l in block.splitlines():
        if not l.startswith('| ') or l.startswith('| ---'): continue
        c = cells(l)
        if len(c) != 5 or c[0] == '부품': continue
        p = shape(c[1])
        if p: out.append({**p, 'color': hexes(c[2])[0], 'pos': nums(c[3])[:3]})
    return out

items_src, rooms_src = src.split('## 시작 방과 탈출 방')
items = {}
for sec in re.split(r'^### ', items_src, flags=re.M)[1:]:
    th = THEME[sec.split()[0]]
    items[th] = [parts(b) for b in re.split(r'^#### ', sec, flags=re.M)[1:]]

def room(sec):
    lines = sec.splitlines()
    fixed = {cells(l)[0].split(' · ')[0]: cells(l) for l in lines if l.startswith('| ') and cells(l)[0].split(' · ')[0] in ('깔개', '벽 장식', '주등')}
    rug, decor, lamp = fixed['깔개'], fixed['벽 장식'], fixed['주등']
    rn, rc = nums(rug[1]), nums(rug[2])
    dshapes = [shape(s.strip()) for s in decor[1].split('+')]
    out = {
        'rug': {'w': rn[0], 'd': rn[2], 'x': rc[0], 'z': rc[2], 'colors': hexes(rug[3]), 'band': 0.16},
        'decor': {'parts': dshapes, 'colors': hexes(decor[3]), 'pos': nums(decor[2])[:3]},
        'lamp': {'x': nums(lamp[2])[0], 'y': nums(lamp[2])[1], 'z': nums(lamp[2])[2], 'colors': hexes(lamp[3])},
        'props': [],
    }
    place = [cells(l) for l in lines if re.match(r'\| \d+ · ', l)]
    blocks = re.split(r'^#### ', sec, flags=re.M)[1:]
    for pl, b in zip(place, blocks):
        o = nums(pl[2])
        out['props'].append({'name': pl[0].split(' · ')[1], 'wall': 'L' if '왼쪽' in pl[1] else 'R' if '오른쪽' in pl[1] else 'F',
                             'x': o[0], 'z': o[2], 'parts': parts(b)})
    return out

secs = re.split(r'^### ', rooms_src, flags=re.M)
data = {'items': items, 'start': room(next(s for s in secs if s.startswith('시작 방'))), 'exit': room(next(s for s in secs if s.startswith('탈출 방')))}
assert all(len(v) == (2 if k == 'bathroom' else 4) and all(v) for k, v in items.items()), items.keys()
assert len(data['start']['props']) == 4 and len(data['exit']['props']) == 4
open(f'{ROOT}/src/props-data.js', 'w').write(
    '// 자동 생성: docs/design/09-items-start-exit.md 표에서 (tools/parse09.py). 직접 고치지 말고 명세를 고친 뒤 다시 생성\n'
    '// 재료 원점: 밑면 가운데. 소품 원점: 표의 (x, 0, z), d는 벽에서 방 쪽\n'
    'export default ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print({k: [len(p) for p in v] for k, v in items.items()}, [p['name'] for p in data['start']['props']], [p['name'] for p in data['exit']['props']])
