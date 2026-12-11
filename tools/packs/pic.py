# 과학·사회 문제 그림(SVG). 좌표는 그림 칸(460×300) 기준, 저장·표시 방식은 fig.py와 같음.
import math
from fig import _save, _line, _text, INK, ARC, UNK, FILL, linegraph

BLUE, GREEN, BROWN, GOLD, GRAY = '#2f6fb0', '#4f9a4a', '#8a5a2b', '#e9b949', '#8a8478'
def _t(p, t, size=22, col=INK, weight='bold', anchor='middle'):
    col = UNK if t and t[0] in '㉠㉡㉢㉣㉤?□' else col
    return f'<text x="{p[0]:.1f}" y="{p[1]:.1f}" font-size="{size}" font-weight="{weight}" fill="{col}" text-anchor="{anchor}" dominant-baseline="central">{t}</text>'
def _arrow(a, b, col=INK, wd=3, gap=0):
    ang = math.atan2(b[1] - a[1], b[0] - a[0]); L = math.hypot(b[0] - a[0], b[1] - a[1])
    a = (a[0] + math.cos(ang) * gap, a[1] + math.sin(ang) * gap); b = (a[0] + math.cos(ang) * (L - 2 * gap), a[1] + math.sin(ang) * (L - 2 * gap))
    h1 = (b[0] - 13 * math.cos(ang - 0.45), b[1] - 13 * math.sin(ang - 0.45)); h2 = (b[0] - 13 * math.cos(ang + 0.45), b[1] - 13 * math.sin(ang + 0.45))
    return _line(a, b, wd, col) + f'<polygon points="{b[0]:.1f},{b[1]:.1f} {h1[0]:.1f},{h1[1]:.1f} {h2[0]:.1f},{h2[1]:.1f}" fill="{col}"/>'
def _box(c, t, w=None, h=40, fill='#fffdf6', col=INK):
    w = w or max(64, 20 * len(t) + 22)
    return (f'<rect x="{c[0] - w / 2:.1f}" y="{c[1] - h / 2:.1f}" width="{w}" height="{h}" rx="8" fill="{fill}" stroke="{col}" stroke-width="2.5"/>' + _t(c, t, 20))

# ---------- 과학 ----------
PHASE = {'초승': .13, '상현': .25, '보름': .5, '하현': .75, '그믐': .87}
def _moon(c, p, r=34):
    cx, cy = c; body = [f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#4a4338"/>']
    if p == .5: return body + [f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#ffe27a"/>']
    rx = abs(r * math.cos(2 * math.pi * p)); right = p < .5; cres = p < .25 or p > .75
    s1 = 1 if right else 0; s2 = (0 if cres else 1) if right else (1 if cres else 0)
    body.append(f'<path d="M{cx},{cy - r} A{r},{r} 0 0,{s1} {cx},{cy + r} A{rx:.1f},{r} 0 0,{s2} {cx},{cy - r}Z" fill="#ffe27a"/>')
    return body
def moons(name, phases, labels=None):
    """달 모양 여러 개를 한 줄로. phases: '초승'·'상현'·'보름'·'하현'·'그믐' 또는 '?'(빈 칸)"""
    n = len(phases); xs = [460 * (i + .5) / n for i in range(n)]; body = []
    for i, (x, ph) in enumerate(zip(xs, phases)):
        if ph == '?': body += [f'<circle cx="{x}" cy="130" r="34" fill="none" stroke="{UNK}" stroke-width="3" stroke-dasharray="7 5"/>', _t((x, 130), '?', 30)]
        else: body += _moon((x, 130), PHASE[ph])
        if labels: body.append(_t((x, 205), labels[i], 20))
    body.append(f'<rect x="0" y="0" width="460" height="300" rx="14" fill="none"/>')
    return _save(name, ['<rect width="460" height="300" rx="14" fill="#1d2440"/>'] + [b.replace(f'fill="{INK}"', 'fill="#f3ead2"').replace(f'fill="{UNK}"', 'fill="#ffd27a"') for b in body])

def magnet(name, poles=('N', 'S'), compasses=(), clips=False):
    """막대자석(가운데). poles: 두 끝 글자('?' 가능). compasses: (x, y, 바늘 N극 방향 각도(도, 0=오른쪽, 90=위)) 목록"""
    x0, x1, y0, y1 = 130, 330, 130, 175
    body = [f'<rect x="{x0}" y="{y0}" width="100" height="45" fill="{ARC if poles[0] == "N" else BLUE if poles[0] == "S" else GRAY}"/>',
            f'<rect x="230" y="{y0}" width="100" height="45" fill="{ARC if poles[1] == "N" else BLUE if poles[1] == "S" else GRAY}"/>',
            f'<rect x="{x0}" y="{y0}" width="200" height="45" fill="none" stroke="{INK}" stroke-width="3"/>',
            _t((155, 152), poles[0], 26, '#fff'), _t((305, 152), poles[1], 26, '#fff')]
    if poles[0] == '?': body[3] = _t((155, 152), '?', 26)
    if poles[1] == '?': body[4] = _t((305, 152), '?', 26)
    if clips:
        for x in (118, 126, 334, 342): body.append(f'<rect x="{x - 4}" y="178" width="8" height="26" rx="4" fill="none" stroke="{GRAY}" stroke-width="3"/>')
    for x, y, a in compasses:
        body.append(f'<circle cx="{x}" cy="{y}" r="28" fill="#fff" stroke="{INK}" stroke-width="3"/>')
        dx, dy = math.cos(math.radians(a)), -math.sin(math.radians(a))
        n = (x + dx * 22, y + dy * 22); s = (x - dx * 22, y - dy * 22); px, py = -dy * 6, dx * 6
        body.append(f'<polygon points="{n[0]:.1f},{n[1]:.1f} {x + px:.1f},{y + py:.1f} {x - px:.1f},{y - py:.1f}" fill="{ARC}"/>')
        body.append(f'<polygon points="{s[0]:.1f},{s[1]:.1f} {x + px:.1f},{y + py:.1f} {x - px:.1f},{y - py:.1f}" fill="{BLUE}"/>')
    return _save(name, body)

def tubes(name, items):
    """시험관들. items: dict(level=물 높이 0~1, mark=표시선 0~1 또는 None, ice=True/False, label='㉠')"""
    n = len(items); body = []
    for i, it in enumerate(items):
        cx = 460 * (i + .5) / n; top, bot, w = 40, 230, 54
        lv = bot - (bot - top) * it['level']
        col = '#d6ecff' if it.get('ice') else '#7fb8e8'
        body.append(f'<path d="M{cx - w / 2},{lv} L{cx - w / 2},{bot - 27} A27,27 0 0,0 {cx + w / 2},{bot - 27} L{cx + w / 2},{lv}Z" fill="{col}"/>')
        if it.get('ice'):
            for k in range(3): body.append(f'<rect x="{cx - 16 + k * 6}" y="{lv + 12 + k * 30}" width="18" height="16" rx="3" fill="none" stroke="#9cc7ea" stroke-width="2"/>')
        body.append(f'<path d="M{cx - w / 2},{top} L{cx - w / 2},{bot - 27} A27,27 0 0,0 {cx + w / 2},{bot - 27} L{cx + w / 2},{top}" fill="none" stroke="{INK}" stroke-width="3"/>')
        if it.get('mark') is not None:
            my = bot - (bot - top) * it['mark']; body.append(_line((cx - w / 2 - 12, my), (cx + w / 2 + 12, my), 3, ARC, '7 5'))
        if it.get('label'): body.append(_t((cx, 266), it['label'], 22))
    return _save(name, body)

def web(name, pos, arrows, note=None):
    """먹이 관계. pos: {이름: (x, y)}, arrows: (먹히는 것, 먹는 것) → 화살표는 먹는 쪽으로"""
    body = []
    def gap(k, a, b):  # 상자 가장자리에서 화살표가 멈추게
        hw = max(64, 20 * len(k) + 22) / 2 + 6; ang = math.atan2(pos[b][1] - pos[a][1], pos[b][0] - pos[a][0])
        return min(hw / max(1e-6, abs(math.cos(ang))), 25 / max(1e-6, abs(math.sin(ang))))
    for a, b in arrows:
        pa, pb = pos[a], pos[b]; ang = math.atan2(pb[1] - pa[1], pb[0] - pa[0]); g1, g2 = gap(a, a, b), gap(b, a, b)
        body.append(_arrow((pa[0] + math.cos(ang) * g1, pa[1] + math.sin(ang) * g1), (pb[0] - math.cos(ang) * g2, pb[1] - math.sin(ang) * g2), GREEN, 3))
    for k, p in pos.items(): body.append(_box(p, k, h=38, fill='#fff6d8' if k[0] not in '㉠㉡㉢?' else '#e8f0ff'))
    if note: body.append(_t((230, 284), note, 18, INK, 'normal'))
    return _save(name, body)

def north_sky(name, polaris='북극성', dipper=True, cas=True, guide=True, marks=None):
    """북쪽 하늘: 북두칠성(왼쪽 아래), 북극성(가운데), 카시오페이아자리(오른쪽 위)"""
    D = [(105, 236), (128, 222), (150, 222), (172, 228), (174, 252), (210, 254), (214, 228)]  # 손잡이 끝 → 국자 끝(β, α)
    P = (230, 120)
    C = [(286, 92), (312, 64), (338, 92), (366, 62), (396, 84)]
    body = ['<rect width="460" height="300" rx="14" fill="#1d2440"/>']
    star = lambda p, r=5, col='#fff4c2': f'<circle cx="{p[0]}" cy="{p[1]}" r="{r}" fill="{col}"/>'
    if dipper:
        body.append(f'<polyline points="{" ".join(f"{x},{y}" for x, y in D[:5])} {D[5][0]},{D[5][1]} {D[6][0]},{D[6][1]} {D[3][0]},{D[3][1]}" fill="none" stroke="#9aa6d8" stroke-width="2"/>')
        body += [star(p) for p in D]
        if guide: body.append(_line(D[6], P, 2, '#ffd27a', '6 6'))
    if cas:
        body.append(f'<polyline points="{" ".join(f"{x},{y}" for x, y in C)}" fill="none" stroke="#9aa6d8" stroke-width="2"/>')
        body += [star(p) for p in C]
    body.append(star(P, 8, '#ffe27a'))
    if polaris: body.append(_t((P[0], P[1] - 24), polaris, 20, '#ffe27a'))
    for t, p in (marks or {}).items(): body.append(_t(p, t, 20, '#f3ead2'))
    return _save(name, [b.replace(f'fill="{UNK}"', 'fill="#ffd27a"') for b in body])

PLANET = [('수성', .38, '#b8a99a'), ('금성', .95, '#e8c27a'), ('지구', 1, '#4f8fd6'), ('화성', .53, '#d0653a'),
          ('목성', 11.2, '#d9a771'), ('토성', 9.45, '#e6cf8f'), ('천왕성', 4, '#9fd8e0'), ('해왕성', 3.9, '#4a6fd6')]
def planets(name, labels=None):
    """태양계 행성 8개를 태양에서 가까운 순서로, 상대 크기를 살려서. labels: 이름 대신 쓸 글자 목록(None이면 이름)"""
    rs = [6 + 3.1 * r for _, r, _ in PLANET]; gap = (440 - 2 * sum(rs)) / 7; x = 10; body = []
    for i, ((nm, _, col), r) in enumerate(zip(PLANET, rs)):
        cx = x + r; x += 2 * r + gap
        if nm == '토성': body.append(f'<ellipse cx="{cx}" cy="140" rx="{r * 1.55:.1f}" ry="{r * .35:.1f}" fill="none" stroke="#b39b5d" stroke-width="4"/>')
        body.append(f'<circle cx="{cx:.1f}" cy="140" r="{r:.1f}" fill="{col}" stroke="{INK}" stroke-width="1.5"/>')
        lab = labels[i] if labels else nm
        if lab: body.append(_t((cx, 215 if i % 2 == 0 else 245), lab, 18))
    return _save(name, body)

def river(name, marks=None):
    """산에서 바다로 흐르는 강. marks: {'상류': 글자, '중류': 글자, '하류': 글자}"""
    body = [f'<polygon points="0,170 60,60 120,150 170,90 240,190 0,190" fill="#a58a63"/>',
            f'<rect x="380" y="150" width="80" height="150" fill="#6fa8dc"/>', f'<rect x="0" y="186" width="380" height="114" fill="#c7d9a0"/>']
    pts = [(70, 110), (110, 160), (160, 175), (210, 215), (270, 225), (330, 250), (385, 255)]
    for i in range(len(pts) - 1): body.append(_line(pts[i], pts[i + 1], 4 + i * 3.5, BLUE))
    pos = {'상류': (60, 140), '중류': (225, 255), '하류': (335, 205)}
    for k, t in (marks or {}).items(): body.append(_t(pos[k], t, 22))
    return _save(name, body)

def rocks(name, labels=('㉠', '㉡')):
    """현무암(어둡고 구멍) ㉠ / 화강암(밝고 알갱이 큼) ㉡"""
    import random; rnd = random.Random(7)
    body = [f'<rect x="40" y="50" width="170" height="170" rx="30" fill="#3d3a38"/>', f'<rect x="250" y="50" width="170" height="170" rx="30" fill="#d9cfc4"/>']
    for _ in range(26): body.append(f'<circle cx="{rnd.uniform(60, 190):.0f}" cy="{rnd.uniform(70, 200):.0f}" r="{rnd.uniform(2, 6):.1f}" fill="#1b1918"/>')
    for _ in range(70):
        col = rnd.choice(['#222', '#f6f1ea', '#e7b7a6', '#8c8a86'])
        body.append(f'<rect x="{rnd.uniform(262, 400):.0f}" y="{rnd.uniform(62, 200):.0f}" width="{rnd.uniform(5, 12):.0f}" height="{rnd.uniform(5, 10):.0f}" fill="{col}"/>')
    body += [_t((125, 255), labels[0]), _t((335, 255), labels[1])]
    return _save(name, body)

def volcano(name, marks):
    """화산 분출. marks: {'가스': 글자, '용암': 글자, '재': 글자}"""
    body = [f'<polygon points="60,260 200,90 260,90 400,260" fill="#8b6b4a"/>',
            f'<path d="M205,92 C215,150 190,190 170,258 L200,258 C215,200 235,150 235,92Z" fill="#e2582e"/>',
            '<ellipse cx="230" cy="58" rx="70" ry="26" fill="#bdb6ad"/>', '<ellipse cx="290" cy="40" rx="50" ry="20" fill="#cfc9c1"/>']
    import random; rnd = random.Random(3)
    for _ in range(18): body.append(f'<circle cx="{rnd.uniform(140, 330):.0f}" cy="{rnd.uniform(70, 120):.0f}" r="3" fill="#444"/>')
    pos = {'가스': (350, 40), '재': (110, 95), '용암': (130, 230)}
    for k, t in marks.items(): body.append(_t(pos[k], t, 24))
    return _save(name, body)

def bacteria(name, labels=('㉠', '㉡', '㉢')):
    """세균 모양: 공 모양, 막대 모양, 나선 모양"""
    body = []
    for cx, cy in [(60, 120), (88, 110), (74, 145), (100, 140), (56, 92)]: body.append(f'<circle cx="{cx}" cy="{cy}" r="13" fill="#b6d7a8" stroke="{INK}" stroke-width="2"/>')
    for i, (x, y, a) in enumerate([(205, 100, 20), (240, 130, -15), (215, 155, 5)]):
        body.append(f'<rect x="{x - 26}" y="{y - 10}" width="52" height="20" rx="10" fill="#f9cb9c" stroke="{INK}" stroke-width="2" transform="rotate({a} {x} {y})"/>')
    for y in (100, 150):
        d = 'M330,{0} '.format(y) + ' '.join(f'Q{345 + 30 * k},{y - 22 if k % 2 == 0 else y + 22} {360 + 30 * k},{y}' for k in range(3))
        body.append(f'<path d="{d}" fill="none" stroke="#a64d79" stroke-width="7" stroke-linecap="round"/>')
    for x, t in zip((78, 222, 375), labels): body.append(_t((x, 230), t))
    return _save(name, body)

def cup(name):
    """얼음물이 든 컵 바깥에 물방울이 맺힌 모습"""
    body = [f'<path d="M160,60 L300,60 L280,250 L180,250Z" fill="#d6ecff" stroke="{INK}" stroke-width="3"/>',
            f'<path d="M166,110 L294,110 L281,246 L179,246Z" fill="#7fb8e8"/>']
    for x, y in [(190, 120), (230, 140), (255, 118), (205, 170)]: body.append(f'<rect x="{x}" y="{y}" width="30" height="26" rx="5" fill="#eef8ff" stroke="#9cc7ea" stroke-width="2"/>')
    for x, y in [(152, 100), (148, 150), (160, 200), (306, 90), (300, 140), (296, 196), (172, 236), (290, 236)]:
        body.append(f'<ellipse cx="{x}" cy="{y}" rx="6" ry="8" fill="#5aa0dc"/>')
    return _save(name, body)

def syringes(name, rows):
    """입구를 막은 주사기들. rows: (공기 길이 0~1, 글자, 누르는 힘 화살표 수)"""
    body = []; n = len(rows)
    for i, (f, lab, push) in enumerate(rows):
        y = 300 * (i + .5) / n; x0, x1 = 90, 370; xp = x0 + (x1 - x0) * f
        body += [f'<rect x="{x0}" y="{y - 22}" width="{x1 - x0}" height="44" fill="#fff" stroke="{INK}" stroke-width="3"/>',
                 f'<rect x="{x0}" y="{y - 20}" width="{xp - x0:.0f}" height="40" fill="#dbeeff"/>',
                 f'<rect x="{xp:.0f}" y="{y - 20}" width="8" height="40" fill="{INK}"/>', _line((xp + 8, y), (440, y), 8),
                 f'<rect x="{x0 - 26}" y="{y - 8}" width="26" height="16" fill="{INK}"/>', _t((40, y), lab, 22)]
        for k in range(push): body.append(_arrow((452, y - 14 + 14 * k), (444, y - 14 + 14 * k), ARC, 3))
    return _save(name, body)

def pie(name, parts):
    """원그래프. parts: (글자, 비율%) 목록"""
    cx, cy, r = 170, 150, 115; a = -90; body = []; cols = ['#9fc5e8', '#f9cb9c', '#b6d7a8', '#d5a6bd']
    for i, (lab, pct) in enumerate(parts):
        b = a + 360 * pct / 100; large = 1 if b - a > 180 else 0
        p1 = (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))); p2 = (cx + r * math.cos(math.radians(b)), cy + r * math.sin(math.radians(b)))
        body.append(f'<path d="M{cx},{cy} L{p1[0]:.1f},{p1[1]:.1f} A{r},{r} 0 {large},1 {p2[0]:.1f},{p2[1]:.1f}Z" fill="{cols[i]}" stroke="#fff" stroke-width="2"/>')
        body.append(f'<rect x="320" y="{80 + i * 50}" width="24" height="24" fill="{cols[i]}"/>'); body.append(_t((352, 92 + i * 50), lab, 20, INK, 'bold', 'start'))
        a = b
    return _save(name, body)

# ---------- 사회 ----------
def _sym(kind, x, y):
    """교과서 지도의 실제 기호(국토지리정보원 기호 모양)를 따라 그림"""
    if kind == 'school':   # 초·중·고교: 검은 건물 위 깃발
        return (f'<rect x="{x - 11}" y="{y - 1}" width="22" height="12" fill="#111"/><rect x="{x - 4}" y="{y - 6}" width="9" height="6" fill="#111"/>'
                f'<line x1="{x - 2}" y1="{y - 6}" x2="{x - 2}" y2="{y - 20}" stroke="#111" stroke-width="2.2"/><polygon points="{x - 1},{y - 20} {x + 10},{y - 16} {x - 1},{y - 12}" fill="#111"/>')
    if kind == 'hospital':  # 보건소·병원: 초록 방패 안 흰 십자
        return (f'<path d="M{x - 12},{y - 12} L{x + 12},{y - 12} L{x + 12},{y + 2} Q{x + 12},{y + 10} {x},{y + 14} Q{x - 12},{y + 10} {x - 12},{y + 2}Z" fill="#fff" stroke="#2e9a3e" stroke-width="2.5"/>'
                f'<path d="M{x - 9},{y - 9} L{x + 9},{y - 9} L{x + 9},{y + 1} Q{x + 9},{y + 8} {x},{y + 11} Q{x - 9},{y + 8} {x - 9},{y + 1}Z" fill="#2e9a3e"/>'
                f'<rect x="{x - 7}" y="{y - 3}" width="14" height="5" fill="#fff"/><rect x="{x - 2.5}" y="{y - 8}" width="5" height="15" fill="#fff"/>')
    if kind == 'office':    # 시청: 빨간 네모, 검은 테두리 두 겹
        return (f'<rect x="{x - 12}" y="{y - 12}" width="24" height="24" fill="#e0201b" stroke="#111" stroke-width="2.5"/>'
                f'<rect x="{x - 6}" y="{y - 6}" width="12" height="12" fill="none" stroke="#111" stroke-width="2.5"/>')
    if kind == 'police':    # 경찰서: 둥근 바탕 위 경찰 표장
        return (f'<circle cx="{x}" cy="{y}" r="13" fill="#fff6c8" stroke="#111" stroke-width="2"/>'
                f'<path d="M{x - 8},{y - 6} Q{x},{y - 11} {x + 8},{y - 6} L{x + 6},{y + 4} Q{x},{y + 10} {x - 6},{y + 4}Z" fill="#e9c23a" stroke="#111" stroke-width="1.5"/>'
                f'<circle cx="{x}" cy="{y}" r="3.5" fill="#d23"/><path d="M{x - 3.5},{y} A3.5,3.5 0 0,0 {x + 3.5},{y}Z" fill="#2457b5"/>')
    if kind == 'post':      # 우체국: 검은 제비 모양 표시
        return (f'<polygon points="{x - 3},{y} {x + 4},{y - 8} {x + 13},{y - 8} {x + 7},{y} {x + 13},{y + 8} {x + 4},{y + 8}" fill="#111"/>'
                f'<polygon points="{x - 3},{y} {x - 9},{y - 6} {x - 5},{y - 6} {x + 1},{y} {x - 5},{y + 6} {x - 9},{y + 6}" fill="#111"/>'
                + ''.join(f'<line x1="{x - 14}" y1="{y + d}" x2="{x - 6}" y2="{y + d}" stroke="#111" stroke-width="2"/>' for d in (-4, 0, 4)))
    raise ValueError(kind)
SYMNAME = {'school': '초·중·고교', 'hospital': '보건소·병원', 'post': '우체국', 'office': '시청', 'police': '경찰서', 'rail': '경전철', 'road': '국도'}

def _rail(pts):
    p = " ".join(f"{x},{y}" for x, y in pts)
    return f'<polyline points="{p}" fill="none" stroke="#111" stroke-width="2.5"/><polyline points="{p}" fill="none" stroke="#111" stroke-width="9" stroke-dasharray="3 16"/><polyline points="{p}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="1 18" stroke-dashoffset="-1"/>'

def _compass(x, y, k=.7):  # 교과서의 '4' 모양 방위표
    P = lambda dx, dy: (x + dx * k, y + dy * k)
    return (_line(P(0, -34), P(0, 30), 2.5, '#111') + _line(P(-30, 8), P(22, 8), 2.5, '#111') + _line(P(-30, 8), P(0, -34), 2.5, '#111')
            + _t(P(0, -48), '북', 14) + _t(P(0, 44), '남', 14) + _t(P(-44, 8), '서', 14) + _t(P(36, 8), '동', 14))

def map_(name, symbols=(), rivers=(), rails=(), roads=(), texts=(), legend=None, compass=True, scale=None, hide=(), seas=(), lands=()):
    """간단한 지도. symbols: (종류, x, y), rivers/rails/roads: 점 목록, texts: ((x, y), 글자), legend: 범례에 넣을 종류(기본: 쓴 것 모두)
    scale: (막대 길이 px, '0 ─ 1 km' 같은 글), hide: 범례에서 이름을 ?로 가릴 종류"""
    body = ['<rect x="10" y="10" width="320" height="280" rx="8" fill="#f7f3e3" stroke="#c9b48f" stroke-width="2"/>']
    for g in range(1, 8): body.append(_line((10 + 40 * g, 10), (10 + 40 * g, 290), 1, '#ebe2c8'))
    for g in range(1, 7): body.append(_line((10, 10 + 40 * g), (330, 10 + 40 * g), 1, '#ebe2c8'))
    for pts, col in lands: body.append(f'<polygon points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="{col}"/>')
    for pts in seas: body.append(f'<polygon points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="#9fc5e8"/>')
    for pts in rivers: body.append(f'<polyline points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="none" stroke="#6fa8dc" stroke-width="9" stroke-linejoin="round"/>')
    for pts in roads: body.append(f'<polyline points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="none" stroke="#f2948a" stroke-width="7"/>')
    for pts in rails: body.append(_rail(pts))
    for k, x, y in symbols: body.append(_sym(k, x, y))
    for p, t in texts: body.append(_t(p, t, 20))
    if compass: body.append(_compass(300, 52))
    if scale:
        L, t = scale; body += [_line((24, 272), (24 + L, 272), 4), _line((24, 264), (24, 280), 3), _line((24 + L, 264), (24 + L, 280), 3), _t((24, 252), '0', 16), _t((24 + L, 252), t, 16)]
    used = legend if legend is not None else list(dict.fromkeys([k for k, _, _ in symbols] + (['rail'] if rails else []) + (['road'] if roads else [])))
    if used:
        body.append(f'<rect x="336" y="10" width="118" height="{30 + 30 * len(used)}" rx="8" fill="#fff" stroke="#c9b48f" stroke-width="2"/>')
        body.append(_t((396, 26), '범례', 16))
        for i, k in enumerate(used):
            y = 54 + 30 * i
            if k == 'river': body.append(_line((352, y), (380, y), 8, '#6fa8dc'))
            elif k == 'rail': body.append(_rail([(350, y), (382, y)]))
            elif k == 'road': body.append(_line((350, y), (382, y), 7, '#f2948a'))
            else: body.append(_sym(k, 366, y))
            body.append(_t((388, y), '?' if k in hide else SYMNAME[k], 14 if len(SYMNAME[k]) > 4 else 16, INK, 'bold', 'start'))
    return _save(name, body)

def contour(name, heights=(100, 200, 300, 400), steep='left', points=None, fill=False):
    """등고선 산. steep: 간격이 좁은(가파른) 쪽, points: {글자: (x, y)}, fill: 높이에 따라 색칠"""
    n = len(heights); cx, cy, R, Ry = 230, 155, 200, 125; s = R / n * .55 * (1 if steep == 'left' else -1)
    cols = ['#6fb36a', '#a9d48e', '#e6e29a', '#eaa983', '#a87556']; body = []
    
    for k in range(n):
        rx, ry = R * (1 - k / n) * .95, Ry * (1 - k / n) * .95; x = cx - s * k
        body.append(f'<ellipse cx="{x:.1f}" cy="{cy}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{cols[k] if fill else "none"}" stroke="{BROWN}" stroke-width="2.5"/>')
        body.append(f'<rect x="{x - 22:.1f}" y="{cy - ry - 11:.1f}" width="44" height="22" fill="{cols[k] if fill else FILL}"/>')
        body.append(_t((x, cy - ry), str(heights[k]), 16, BROWN))
    for t, p in (points or {}).items(): body += [f'<circle cx="{p[0]}" cy="{p[1]}" r="5" fill="{ARC}"/>', _t((p[0] + 16, p[1] - 12), t, 20)]
    return _save(name, body)

def bars(name, labels, values, lo, hi, step, every=1, unit='', hl=None):
    """막대그래프. hl: 강조할 막대 번호"""
    x0, x1, y0, y1 = 92, 440, 248, 50; ys = lambda v: y0 - (v - lo) / (hi - lo) * (y0 - y1); body = []
    n = int(round((hi - lo) / step))
    for i in range(n + 1):
        v = lo + step * i; y = ys(v); body.append(_line((x0, y), (x1, y), 1.5, '#c9b48f'))
        if i % every == 0: body.append(f'<text x="{x0 - 8}" y="{y:.1f}" font-size="20" fill="{INK}" text-anchor="end" dominant-baseline="central">{v:g}</text>')
    w = (x1 - x0) / len(labels)
    for i, (lab, v) in enumerate(zip(labels, values)):
        x = x0 + w * i + w * .2
        if v is not None: body.append(f'<rect x="{x:.1f}" y="{ys(v):.1f}" width="{w * .6:.1f}" height="{y0 - ys(v):.1f}" fill="{ARC if i == hl else "#6fa8dc"}"/>')
        body.append(f'<text x="{x + w * .3:.1f}" y="{y0 + 24}" font-size="{19 if len(lab) <= 4 else 15}" fill="{INK}" text-anchor="middle" dominant-baseline="central">{lab}</text>')
    body += [_line((x0, y0), (x0, y1 - 8), 3), _line((x0, y0), (x1, y0), 3)]
    if unit: body.append(f'<text x="{x0 - 8}" y="{y1 - 22}" font-size="18" fill="{INK}" text-anchor="end">({unit})</text>')
    return _save(name, body)

def climate(name, temps, rains, tmax=30, tmin=-10, rmax=400):
    """월별 기온(선, 왼쪽 눈금 °C)과 강수량(막대, 오른쪽 눈금 mm)"""
    x0, x1, y0, y1 = 64, 400, 250, 40; body = []
    ty = lambda t: y0 - (t - tmin) / (tmax - tmin) * (y0 - y1); ry = lambda r: y0 - r / rmax * (y0 - y1)
    for i in range(5):
        y = y0 - (y0 - y1) * i / 4; body.append(_line((x0, y), (x1, y), 1.3, '#d8c8a4'))
        body.append(f'<text x="{x0 - 6}" y="{y:.1f}" font-size="17" fill="{ARC}" text-anchor="end" dominant-baseline="central">{tmin + (tmax - tmin) * i // 4}</text>')
        body.append(f'<text x="{x1 + 6}" y="{y:.1f}" font-size="17" fill="{BLUE}" dominant-baseline="central">{rmax * i // 4}</text>')
    w = (x1 - x0) / 12; pts = []
    for m in range(12):
        x = x0 + w * m + w / 2
        body.append(f'<rect x="{x - w * .32:.1f}" y="{ry(rains[m]):.1f}" width="{w * .64:.1f}" height="{y0 - ry(rains[m]):.1f}" fill="#9fc5e8"/>')
        body.append(f'<text x="{x:.1f}" y="{y0 + 18}" font-size="15" fill="{INK}" text-anchor="middle" dominant-baseline="central">{m + 1}</text>')
        pts.append((x, ty(temps[m])))
    body.append(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="{ARC}" stroke-width="3"/>')
    body += [f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="{ARC}"/>' for x, y in pts]
    body += [_line((x0, y0), (x1, y0), 2.5), _t((x0 - 18, 22), '기온(°C)', 15, ARC), _t((x1 + 6, 22), '강수량(mm)', 15, BLUE), _t((x1 + 30, y0 + 18), '(월)', 14, INK, 'normal')]
    return _save(name, body)

def flow(name, steps):
    """순서도: 상자와 화살표, 3개씩 줄 바꿈"""
    body = []; per = 3; rows = (len(steps) + per - 1) // per
    pos = []
    for i, t in enumerate(steps):
        r, c = divmod(i, per); c = c if r % 2 == 0 else per - 1 - c
        pos.append((80 + 150 * c, 300 * (r + .5) / rows))
    for a, b in zip(pos, pos[1:]): body.append(_arrow(a, b, GREEN, 3, 62 if a[1] == b[1] else 26))
    for p, t in zip(pos, steps): body.append(_box(p, t, w=136, h=50, fill='#e8f0ff' if t[0] in '㉠㉡?' else '#fff6d8'))
    return _save(name, body)

def sealevel(name, levels=(('처음', .35), ('물을 더 부은 뒤', .6))):
    """해수면 상승 모형: 비탈진 땅 위 집·나무, 물 높이 여러 개(아래부터)"""
    body = [f'<rect x="20" y="40" width="420" height="230" fill="#fff" stroke="{INK}" stroke-width="3"/>']
    top = lambda f: 270 - 230 * f
    body.append(f'<rect x="22" y="{top(levels[0][1]):.0f}" width="416" height="{270 - top(levels[0][1]):.0f}" fill="#7fb8e8"/>')
    for lab, f in levels[1:]: body.append(f'<rect x="22" y="{top(f):.0f}" width="416" height="{top(levels[0][1]) - top(f):.0f}" fill="#b9d9f2"/>')
    body.append('<polygon points="200,270 438,90 438,270" fill="#a58a63"/>')
    body.append('<polygon points="268,218 268,196 286,182 304,196 304,218" fill="#fff6d8" stroke="#3a2a1c" stroke-width="2"/>')
    body.append('<circle cx="350" cy="150" r="16" fill="#4f9a4a"/><rect x="347" y="164" width="6" height="16" fill="#8a5a2b"/>')
    for lab, f in levels: body += [_line((22, top(f)), (200, top(f)), 2, BLUE, '6 5'), _t((30, top(f) - 14), lab, 17, BLUE, 'bold', 'start')]
    return _save(name, body)

def table(name, header, rows, hl=None):
    """표. header: 첫 줄 글자들, rows: 줄마다 글자들. hl: 강조할 (줄, 칸)"""
    nc = len(header); nr = len(rows) + 1; x0, y0, W, H = 16, 20, 428, 260
    need = max(len(str(t)) for t in [header[0]] + [r[0] for r in rows]) * 15 + 16  # 첫 칸 글자가 잘리지 않게
    c0 = max(W * 1.4 / (nc + .4), need)
    cw = [c0 if i == 0 else (W - c0) / (nc - 1) for i in range(nc)]; rh = min(52, H / nr); body = []
    for r in range(nr):
        x = x0
        for c in range(nc):
            fill = '#f1e3c2' if r == 0 or c == 0 else '#fffdf6'
            if hl and (r, c) == hl: fill = '#e8f0ff'
            body.append(f'<rect x="{x:.1f}" y="{y0 + r * rh:.1f}" width="{cw[c]:.1f}" height="{rh:.1f}" fill="{fill}" stroke="{INK}" stroke-width="2"/>')
            t = header[c] if r == 0 else str(rows[r - 1][c])
            body.append(_t((x + cw[c] / 2, y0 + r * rh + rh / 2), t, 19 if len(t) < 7 else 16, INK, 'bold' if r == 0 or c == 0 else 'normal'))
            x += cw[c]
    return _save(name, body)

# ---------- 6학년 여러 가지 그래프 ----------
_GCOL = ['#9fc5e8', '#f9cb9c', '#b6d7a8', '#d5a6bd', '#ffe599', '#cfe2f3', '#d9d2e9']
def band(name, parts, title=''):
    """띠그래프. parts: (항목, 백분율). 칸 안에 항목과 % 를 씀, 위에 0~100 눈금"""
    assert sum(p for _, p in parts) == 100, parts
    x0, w, y0, h = 20, 420, 110, 70; body = []
    for k in range(0, 101, 10):
        x = x0 + w * k / 100
        body.append(f'<line x1="{x:.1f}" y1="{y0 - 10}" x2="{x:.1f}" y2="{y0}" stroke="{INK}" stroke-width="1.5"/>')
        if k % 20 == 0: body.append(_t((x, y0 - 22), str(k), 14, INK))
    x = x0
    for i, (lab, p) in enumerate(parts):
        ww = w * p / 100
        body.append(f'<rect x="{x:.1f}" y="{y0}" width="{ww:.1f}" height="{h}" fill="{_GCOL[i % 7]}" stroke="{INK}" stroke-width="2"/>')
        fs = 16 if ww > 60 else 13
        if ww < 40:  # 좁은 칸은 띠 아래에 씀
            body.append(_t((x + ww / 2, y0 + h + 16), f'{lab}({p})', 13, INK, 'bold'))
        else:
            body.append(_t((x + ww / 2, y0 + h / 2 - 10), lab, fs, INK, 'bold')); body.append(_t((x + ww / 2, y0 + h / 2 + 12), f'({p})', fs, INK))
        x += ww
    if title: body.append(_t((x0 + w / 2, y0 + h + 46), title, 17, INK, 'bold'))
    return _save(name, body)

def circle(name, parts, title=''):
    """원그래프. parts: (항목, 백분율). 조각 안에 항목과 (%)"""
    assert sum(p for _, p in parts) == 100, parts
    cx, cy, r = 230, 150, 120; a = -90; body = []
    for i, (lab, p) in enumerate(parts):
        b = a + 360 * p / 100; large = 1 if b - a > 180 else 0
        p1 = (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))); p2 = (cx + r * math.cos(math.radians(b)), cy + r * math.sin(math.radians(b)))
        body.append(f'<path d="M{cx},{cy} L{p1[0]:.1f},{p1[1]:.1f} A{r},{r} 0 {large},1 {p2[0]:.1f},{p2[1]:.1f}Z" fill="{_GCOL[i % 7]}" stroke="{INK}" stroke-width="2"/>')
        m = math.radians((a + b) / 2); rr = r * (.62 if p >= 12 else .72)
        tx, ty = cx + rr * math.cos(m), cy + rr * math.sin(m); fs = 16 if p >= 12 else 13
        body.append(_t((tx, ty - 9), lab, fs, INK, 'bold')); body.append(_t((tx, ty + 11), f'({p})', fs, INK))
        a = b
    if title: body.append(_t((cx, 290), title, 16, INK, 'bold'))
    return _save(name, body)

def geo(name, circles=(), rects=(), lines=(), dashed=(), texts=(), dots=(), semis=()):
    """원이 들어간 도형 (캔버스 460×300 좌표). circles: (cx, cy, r, 색칠?) / rects: (x, y, w, h, 색칠?) / lines·dashed: (x1, y1, x2, y2) / texts: (x, y, 글자) / dots: (x, y)"""
    body = []
    for x, y, w, h, f in rects: body.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{"#f9cb9c" if f else "#fffdf6"}" stroke="{INK}" stroke-width="3"/>')
    for cx, cy, r, f in circles: body.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{"#f9cb9c" if f == 1 else "#fffdf6" if f == 0 else "none"}" stroke="{INK}" stroke-width="3"/>')
    for cx, cy, r in semis: body.append(f'<path d="M{cx - r},{cy} A{r},{r} 0 0,1 {cx + r},{cy} Z" fill="#fffdf6" stroke="{INK}" stroke-width="3"/>')  # 위쪽 반원
    for x1, y1, x2, y2 in lines: body.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{INK}" stroke-width="3"/>')
    for x1, y1, x2, y2 in dashed: body.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{INK}" stroke-width="2.5" stroke-dasharray="8 6"/>')
    for x, y in dots: body.append(f'<circle cx="{x}" cy="{y}" r="4" fill="{INK}"/>')
    for x, y, t in texts: body.append(_t((x, y), t, 20, INK))
    return _save(name, body)

def _ell(cx, cy, rx, ry, back_dashed=False):  # 타원: 아래 반은 실선, 위 반은 (뒤쪽이면) 점선
    front = f'<path d="M{cx - rx},{cy} A{rx},{ry} 0 0,0 {cx + rx},{cy}" fill="none" stroke="{INK}" stroke-width="3"/>'
    back = f'<path d="M{cx - rx},{cy} A{rx},{ry} 0 0,1 {cx + rx},{cy}" fill="none" stroke="{INK}" stroke-width="{2.5 if back_dashed else 3}"' + (' stroke-dasharray="8 6"' if back_dashed else '') + '/>'
    return [front, back]

def solid3(name, kind, labels=()):
    """원기둥(cyl)·원뿔(cone)·구(ball) 겨냥도. labels: (x, y, 글자) — 캔버스 460×300"""
    cx, body = 230, []
    if kind == 'cyl':
        body += _ell(cx, 60, 90, 26) + _ell(cx, 240, 90, 26, True)
        body += [f'<line x1="{cx - 90}" y1="60" x2="{cx - 90}" y2="240" stroke="{INK}" stroke-width="3"/>', f'<line x1="{cx + 90}" y1="60" x2="{cx + 90}" y2="240" stroke="{INK}" stroke-width="3"/>']
        body += [f'<line x1="{cx}" y1="240" x2="{cx + 90}" y2="240" stroke="{INK}" stroke-width="2.5" stroke-dasharray="8 6"/>', f'<circle cx="{cx}" cy="240" r="4" fill="{INK}"/>']
    elif kind == 'cone':
        body += _ell(cx, 240, 100, 28, True)
        body += [f'<line x1="{cx - 100}" y1="240" x2="{cx}" y2="30" stroke="{INK}" stroke-width="3"/>', f'<line x1="{cx + 100}" y1="240" x2="{cx}" y2="30" stroke="{INK}" stroke-width="3"/>',
                 f'<line x1="{cx}" y1="30" x2="{cx}" y2="240" stroke="{INK}" stroke-width="2.5" stroke-dasharray="8 6"/>', f'<line x1="{cx}" y1="240" x2="{cx + 100}" y2="240" stroke="{INK}" stroke-width="2.5" stroke-dasharray="8 6"/>']
    else:
        body += [f'<circle cx="{cx}" cy="150" r="115" fill="#fffdf6" stroke="{INK}" stroke-width="3"/>'] + _ell(cx, 150, 115, 30, True)
        body += [f'<line x1="{cx}" y1="150" x2="{cx + 115}" y2="150" stroke="{INK}" stroke-width="2.5"/>', f'<circle cx="{cx}" cy="150" r="4" fill="{INK}"/>']
    body += [_t((x, y), t, 20, INK) for x, y, t in labels]
    return _save(name, body)
