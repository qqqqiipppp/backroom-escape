# docs/design/11-3d-quality.md 표 → src/models-data.js (괴물·생물·메인 장치·소품 부품 제작표)
# 부품: 형태(직육면체·구·캡슐·원기둥·원뿔대·고리) · 색 · 중심 (u, y, d) · 회전(°) · 그룹. 관절: 그룹 · 부모 · 피벗. 자세: 걷기·달리기·인형 보기
import re, json, os
ROOT = os.path.join(os.path.dirname(__file__), '..')
src = open(f'{ROOT}/docs/design/11-3d-quality.md').read().replace('−', '-')
num = r'-?\d+(?:\.\d+)?'
nums = lambda s: [float(x) for x in re.findall(num, s)]
hexes = lambda s: [int(h, 16) for h in re.findall(r'#([0-9A-Fa-f]{6})', s)]
cells = lambda l: [c.strip() for c in l.strip().strip('|').split('|')]
KEYS = {'선생님 괴물': 'teacher', '털북숭이 거인': 'giant', '먼지 괴물': 'dust', '거미': 'spider', '생쥐': 'mouse', '쥐덫': 'trap', '버려진 인형': 'doll',
        '숫자 자물쇠 금고': 'dial', '단어 자물쇠': 'word', '액자 뒤 단서': 'frame', '숨은 단서 포스터': 'poster', '그림 순서대로 걸기': 'pictures',
        '단서 받침대': 'board', '잠긴 상자 · 화장실': 'key', '탈출 문': 'final', '탁자': 'table', '손전등': 'flashlight', '빗자루': 'broom'}

def axis(s):
    return 'u' if 'u축' in s else 'd' if 'd축' in s else 'y'

def shape(s):
    n = nums(s)
    if s.startswith('직육면체'): return {'box': n[:3]}
    if s.startswith('구'): return {'sph': n[0]}
    if s.startswith('캡슐'): return {'cap': n[:2], 'axis': axis(s)}
    if s.startswith('고리'): return {'ring': n[:2], 'axis': axis(s)}
    if s.startswith('원뿔대'):  # 위 지름 a × 아래 지름 b × 길이 c  →  [음(아래)쪽, 양(위)쪽, 길이]
        return {'cone': [n[1], n[0], n[2]], 'axis': axis(s)}
    if s.startswith('원기둥'):
        if '/' in s:  # 양끝(음·양 방향) 지름 a/b × 길이 c
            return {'cone': n[:3], 'axis': axis(s)}
        m = re.findall(num, re.sub(r'\([^)]*축[^)]*\)', '', s))  # '원기둥(d축) a × b'의 괄호 제거
        return {'cyl': [float(m[0]), float(m[1])], 'axis': axis(s)}
    return None

def group(note):
    note = note.strip()
    if note.startswith('고정') or not note: return ''
    g = note.split(' · ')[0].split(' / ')[0].strip()
    return re.sub(r'\s*그룹$', '', g)

def expr(e):  # '5+14b' · '-18a' · '3' → [상수, a, b, c]
    out = [0.0, 0.0, 0.0, 0.0]
    for sign, k, v in re.findall(r'([+-]?)\s*(\d+(?:\.\d+)?)?\s*([abc]?)', e.replace(' ', '')):
        if not k and not v: continue
        val = float(k or 1) * (-1 if sign == '-' else 1)
        out[' abc'.index(v) if v else 0] += val
    return out

def triples(s):
    return [[expr(x) for x in t.split(',')] for t in re.findall(r'\(([^)]*)\)', s)]

def section(body):
    parts, joints, poses = [], {}, {}
    rows = [cells(l) for l in body.splitlines() if l.startswith('| ') and not l.startswith('| ---')]
    for c in rows:
        if len(c) == 6 and c[0] != '부품':
            p = shape(c[1])
            if not p or not hexes(c[2]): continue
            r = nums(c[4]) if c[4].strip() not in ('0', '') else [0, 0, 0]
            p.update({'color': hexes(c[2])[0], 'pos': nums(c[3])[:3], 'rot': (r + [0, 0, 0])[:3], 'g': group(c[5])})
            m = re.search(r'투명도 (\d+)%', c[5])
            if m: p['opacity'] = 1 - int(m.group(1)) / 100
            parts.append(p)
        elif len(c) in (3, 4) and c[0] not in ('관절 그룹', '부품') and not c[1].startswith('(') and ('(' in c[2] or '중심' in c[2]):
            m = re.match(r'(.*?)(\d+)~(\d+)$', c[0])  # '먼지 조각 1~5' → 조각마다
            names = [f'{m.group(1)}{i}' for i in range(int(m.group(2)), int(m.group(3)) + 1)] if m else [x.strip() for x in c[0].split(' / ')]
            for name in names:
                joints[name] = {'parent': '' if c[1] in ('바닥 원점', '루트', '원점') else c[1], 'pivot': nums(c[2])[:3] if len(nums(c[2])) >= 3 else None}
        elif len(c) == 4 and c[0] != '관절 그룹' and '(' in c[1] and '(' in c[2]:
            names = [x.strip() for x in c[0].split(' / ')]
            if c[0] == '두 발목': names = ['왼 발목', '오른 발목']
            for k, state in enumerate(['walk', 'run', 'doll']):
                ts = triples(c[k + 1])
                for i, nm in enumerate(names):
                    poses.setdefault(nm, {})[state] = ts[min(i, len(ts) - 1)]
    joints = {k: v for k, v in joints.items() if v['parent'] == '' or v['parent'] in joints}  # 상태 표 줄이 잘못 잡힌 것 버림
    for g in dict.fromkeys(p['g'] for p in parts if p['g']):  # 표에 피벗이 없는 그룹: 첫 부품 중심, 부모는 이름이 앞부분인 그룹
        j = joints.setdefault(g, {'parent': max((k for k in joints if g.startswith(k + ' ')), key=len, default=''), 'pivot': None})
        if not j['pivot']: j['pivot'] = next(p['pos'] for p in parts if p['g'] == g)
    return {'parts': parts, 'joints': joints, 'poses': poses}

out = {}
for sec in re.split(r'^### ', src, flags=re.M)[1:]:
    title = sec.splitlines()[0].strip()
    if title in KEYS: out[KEYS[title]] = section(sec)
for k, v in out.items():
    print(f"{k:10} parts {len(v['parts']):3} joints {len(v['joints']):2} poses {len(v['poses']):2}")
open(f'{ROOT}/src/models-data.js', 'w').write(
    '// 자동 생성: docs/design/11-3d-quality.md 표에서 (tools/parse11.py). 직접 고치지 말고 명세를 고친 뒤 다시 생성\n'
    '// 부품: box·sph·cap·cyl·cone·ring, pos (u, y, d), rot(°), g(그룹). joints: 그룹 → { parent, pivot }. poses: 그룹 → { walk, run, doll: [[상수, a, b, c] × 3축] }\n'
    'export default ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
