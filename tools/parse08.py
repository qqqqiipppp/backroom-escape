# docs/design/08-rooms-furniture.md 표 → src/furniture-data.js (가구·방 장식·재료)
import re, json, sys
import os
ROOT = os.path.join(os.path.dirname(__file__), '..')
src = open(f'{ROOT}/docs/design/08-rooms-furniture.md').read()
THEME = {'주방': 'kitchen', '안방': 'bedroom', '서재': 'study', '놀이방': 'playroom', '화장실': 'bathroom'}
num = r'-?\d+(?:\.\d+)?'
nums = lambda s: [float(x) for x in re.findall(num, s.replace('−', '-'))]
hexes = lambda s: [int(h, 16) for h in re.findall(r'#([0-9A-Fa-f]{6})', s)]
cells = lambda l: [c.strip() for c in l.strip().strip('|').split('|')]

out = {}
sections = re.split(r'^## ', src, flags=re.M)
for sec in sections:
    title = sec.splitlines()[0].strip()
    if title not in THEME: continue
    th = THEME[title]
    lines = sec.splitlines()
    rows = [cells(l) for l in lines if l.startswith('| ') and not l.startswith('| ---')]
    fixed = [r for r in rows if len(r) == 3 and r[0] != '고정 요소' and r[0] != '항목']
    rug = next(r for r in fixed if '깔개' in r[0]); decor = fixed[1]; lamp = next(r for r in fixed if '주등' in r[0])
    rn = nums(rug[1]); dn = nums(decor[1]); ln = nums(lamp[1])
    room = {
        'rug': {'w': rn[0], 'd': rn[2], 'x': rn[3], 'z': rn[4], 'colors': hexes(rug[2])},
        'decor': {'size': dn[:3] if '지름' not in decor[1] else [dn[0], dn[0], dn[1]], 'round': '지름' in decor[1],
                  'wall': 'L' if '왼쪽' in decor[1] else 'R', 'z': dn[-2], 'y': dn[-1], 'color': hexes(decor[2])[0]},
        'lamp': {'x': ln[2], 'z': ln[3], 'y': ln[4], 'colors': hexes(lamp[2])},
        'furniture': [],
    }
    place = {r[0]: r for r in rows if len(r) == 4 and r[0] != '가구'}
    for fsec in re.split(r'^### ', sec, flags=re.M)[1:]:
        name = fsec.splitlines()[0].strip()
        intro = next(l for l in fsec.splitlines()[1:] if l.strip())
        pr = place[name]; body = nums(pr[1]); front = nums(pr[2])
        f = {'name': name, 'w': body[0], 'h': body[1], 'D': body[2], 'wall': 'L' if front[0] < 7.5 else 'R', 'z': front[2], 'parts': []}
        sec_secs = re.findall(r'\*\*(' + num + r')초\*\*', intro)
        f['t'] = float(sec_secs[0]) if sec_secs else 0.5
        if '서랍' in intro and '+d 방향으로' in intro:
            f['open'] = {'type': 'slide', 'dist': float(re.search(r'\+d 방향으로 (' + num + ')m', intro).group(1))}
        else:
            piv = nums(re.search(r'개폐축 중심 \(u, y, d\)은 \(([^)]*)\)', intro).group(1))
            ang = float(re.search(r'(' + num + r')°', intro).group(1))
            if 'y축' in intro: f['open'] = {'type': 'door', 'pivot': piv, 'angle': ang if piv[0] > 0 else -ang}   # 오른쪽 경첩 +, 왼쪽 경첩 −
            elif '위로' in intro: f['open'] = {'type': 'lid', 'pivot': piv, 'angle': -ang}
            else: f['open'] = {'type': 'flap', 'pivot': piv, 'angle': ang}
        for l in fsec.splitlines():
            if not l.startswith('| ') or l.startswith('| ---'): continue
            c = cells(l)
            if len(c) == 2 and c[0].startswith('재료'):
                f['item'] = nums(re.search(r'닫힌 상태 중심 \(([^)]*)\)', c[1]).group(1))
                if '가동 서랍' in c[1] or '가동 문' in c[1]: f['itemMoves'] = 1  # 서랍 바닥·문 바깥 → 함께 움직임
            if len(c) != 5 or c[0] == '부품': continue
            shape, col, pos, note = c[1], c[2], c[3], c[4]
            p = {'pos': nums(pos.strip('()'))[:3], 'color': hexes(col)[0]}
            n = nums(shape)
            if shape.startswith('직육면체'): p['box'] = n[:3]
            elif shape.startswith('원기둥'): p['cyl'] = n[:2]; p['axis'] = 'u' if 'u축' in note else 'd' if 'd축' in note else 'y'
            elif shape.startswith('구'): p['sph'] = n[0]
            else: continue
            if any(k in note for k in ('함께', '움직이는 정면')): p['move'] = 1
            m = re.search(r'투명도 (\d+)%', note)
            if m: p['opacity'] = 1 - int(m.group(1)) / 100
            m = re.search(r'd축으로 (-?\d+)° 기울여', note)
            if m: p['tilt'] = int(m.group(1))
            f['parts'].append(p)
        room['furniture'].append(f)
    out[th] = room

# 재료 18종: 이름 · 아이콘 · 최대 크기 · 대표색
items = [cells(l) for l in src.split('## 재료 아이템 18종')[1].split('## 메인')[0].splitlines() if l.startswith('| ') and '](' in l]
order = list(THEME.values())
for r in items:
    roomname, slot = r[0].rsplit(' ', 1)
    m = re.match(r'\[(.*)\]\(\.\./\.\./assets/icons/items/(.*)\.png\)', r[1])
    out[THEME[roomname]]['furniture'][int(slot) - 1]['itemInfo'] = {'name': m.group(1), 'icon': m.group(2), 'size': nums(r[2])[:3], 'color': hexes(r[4])[0]}

for th, room in out.items():
    for f in room['furniture']:
        assert 'item' in f and 'itemInfo' in f and f['parts'], (th, f['name'])
print({th: [(f['name'], len(f['parts']), f['open']['type']) for f in r['furniture']] for th, r in out.items()}, file=sys.stderr)
open(f'{ROOT}/src/furniture-data.js', 'w').write(
    '// 자동 생성: docs/design/08-rooms-furniture.md 표에서 (tools/parse08.py). 직접 고치지 말고 명세를 고친 뒤 다시 생성\n'
    '// 좌표 (u, y, d): 가구 정면에서 오른쪽 · 바닥 위 높이 · 닫힌 정면에서 방 안쪽. 몸통은 d < 0 쪽\n'
    'export default ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
