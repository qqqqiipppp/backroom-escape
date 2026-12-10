# 문제 그림(SVG) 만들기: 도형·측정 문제에 쓰는 간단한 그림. 문제 창에서 약 230×150px로 보임.
# 표시 크기는 그린 크기의 0.65배. 모든 그림은 assets/q/<이름>.svg 로 저장하고 경로를 돌려줌.
import math, pathlib
_ROOT = pathlib.Path(__file__).parents[2]
W_, H_ = 460, 300          # 그리는 좌표 크기 (표시는 절반 크기)
INK, ARC, UNK, FILL = '#3a2a1c', '#c0392b', '#1f5fa8', '#fff6e0'

def _save(name, body, w=W_, h=H_):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{round(w * 0.65)}" height="{round(h * 0.65)}" viewBox="0 0 {w} {h}" '
           f'font-family="sans-serif">' f'<rect width="{w}" height="{h}" rx="14" fill="{FILL}"/>' + ''.join(body) + '</svg>')
    out = _ROOT / 'assets/q' / f'{name}.svg'
    out.parent.mkdir(parents=True, exist_ok=True); out.write_text(svg)
    return f'assets/q/{name}.svg'

def _fit(pts, margin=46, w=W_, h=H_):  # 점들을 그림 칸 안에 맞춰 늘이고 옮김 (y는 아래로)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    sx = (w - 2 * margin) / max(1e-9, max(xs) - min(xs)); sy = (h - 2 * margin) / max(1e-9, max(ys) - min(ys))
    s = min(sx, sy)
    ox = (w - s * (max(xs) - min(xs))) / 2 - s * min(xs); oy = (h - s * (max(ys) - min(ys))) / 2 + s * max(ys)
    return [(ox + s * x, oy - s * y) for x, y in pts]

def _line(a, b, wd=4, col=INK, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" stroke="{col}" stroke-width="{wd}" stroke-linecap="round"{d}/>'

def _text(p, t, size=26, col=INK, weight='bold'):
    return f'<text x="{p[0]:.1f}" y="{p[1]:.1f}" font-size="{size}" font-weight="{weight}" fill="{col}" text-anchor="middle" dominant-baseline="central">{t}</text>'

def _ang(p, q):  # p에서 q를 향하는 방향(화면 좌표, 도)
    return math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))

def _arc(v, a1, a2, label, r=34, col=None, right=False, lr=None):
    """꼭짓점 v에서 방향 a1→a2(작은 쪽) 사이 각 표시 + 글자"""
    d = (a2 - a1) % 360
    if d > 180: a1, a2, d = a2, a1, 360 - d
    col = col or (UNK if label and label[0] in '㉠㉡㉢㉣?□' else ARC)
    out = []
    if right:  # 직각 표시
        u1 = (math.cos(math.radians(a1)), math.sin(math.radians(a1))); u2 = (math.cos(math.radians(a2)), math.sin(math.radians(a2)))
        s = 20; p1 = (v[0] + u1[0] * s, v[1] + u1[1] * s); p2 = (p1[0] + u2[0] * s, p1[1] + u2[1] * s); p3 = (v[0] + u2[0] * s, v[1] + u2[1] * s)
        out.append(f'<polyline points="{p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f} {p3[0]:.1f},{p3[1]:.1f}" fill="none" stroke="{ARC}" stroke-width="3"/>')
    else:
        rr = r if d > 30 else r + 12
        x1, y1 = v[0] + rr * math.cos(math.radians(a1)), v[1] + rr * math.sin(math.radians(a1))
        x2, y2 = v[0] + rr * math.cos(math.radians(a1 + d)), v[1] + rr * math.sin(math.radians(a1 + d))
        out.append(f'<path d="M{x1:.1f},{y1:.1f} A{rr},{rr} 0 0,1 {x2:.1f},{y2:.1f}" fill="none" stroke="{col}" stroke-width="3"/>')
    if label:
        m = math.radians(a1 + d / 2); lr = lr or ((r + 30) if d > 40 else (r + 44))
        out.append(_text((v[0] + lr * math.cos(m), v[1] + lr * math.sin(m)), label, 24, col))
    return out

def _poly_from_angles(angles, lens=None):
    """내각(도) 목록으로 볼록 다각형 꼭짓점 만들기 (수학 좌표, 반시계). 마지막 두 변 길이는 계산으로 맞춤."""
    n = len(angles); lens = lens or [1.0] * (n - 2)
    h = 0.0; pts = [(0.0, 0.0)]
    for i in range(n - 2):
        x, y = pts[-1]; pts.append((x + lens[i] * math.cos(math.radians(h)), y + lens[i] * math.sin(math.radians(h))))
        h += 180 - angles[i + 1]
    # 꼭짓점 n-1: pts[-1]에서 방향 h로 가는 직선 ∩ pts[0]에서 방향 (180 - angles[0]의 반대) 직선
    back = 180 - (180 - angles[0])       # 0번 꼭짓점에서 마지막 꼭짓점을 향하는 방향 (첫 변 방향 0에서 내각만큼 돌림)
    p, q = pts[-1], pts[0]
    d1 = (math.cos(math.radians(h)), math.sin(math.radians(h))); d2 = (math.cos(math.radians(back)), math.sin(math.radians(back)))
    den = d1[0] * d2[1] - d1[1] * d2[0]
    t = ((q[0] - p[0]) * d2[1] - (q[1] - p[1]) * d2[0]) / den
    u = ((q[0] - p[0]) * d1[1] - (q[1] - p[1]) * d1[0]) / den
    assert t > 0.05 and u > 0.05, ('다각형을 만들 수 없음', angles, t, u)
    pts.append((p[0] + t * d1[0], p[1] + t * d1[1]))
    return pts

def polygon(name, angles, labels, names=None, lens=None, ticks=None, elabels=None):
    """내각 angles(반시계 순서)인 다각형. labels[i]: i번 꼭짓점 각에 쓸 글자(None이면 표시 안 함, '직'이면 직각 표시).
    names: 꼭짓점 이름(ㄱ, ㄴ…). ticks: 같은 길이 표시할 변 번호 목록(i번 변 = i→i+1)."""
    pts = _fit(_poly_from_angles(angles, lens), margin=64 if elabels or any(l and str(l).startswith('바깥') for l in labels) else 50)
    n = len(pts); body = [f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="#fffdf6" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>']
    cx, cy = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    for i, v in enumerate(pts):
        a1, a2 = _ang(v, pts[i - 1]), _ang(v, pts[(i + 1) % n])
        if labels[i] and labels[i].startswith('바깥 '):  # 바깥쪽 각: 앞 변을 늘인 선과 다음 변 사이
            pv = pts[i - 1]; ext = (v[0] + (v[0] - pv[0]) * 0.45, v[1] + (v[1] - pv[1]) * 0.45)
            body.append(_line(v, ext, 3, INK, '8 6'))
            body += _arc(v, _ang(v, ext), a2, labels[i][3:])
        elif labels[i] == '직': body += _arc(v, a1, a2, None, right=True)
        elif labels[i]: body += _arc(v, a1, a2, labels[i])
        if names:
            dx, dy = v[0] - cx, v[1] - cy; L = math.hypot(dx, dy) or 1
            body.append(_text((v[0] + dx / L * 26, v[1] + dy / L * 26), names[i], 22, INK, 'normal'))
    for i, t in (elabels or {}).items():  # 변 길이 글자: 변 바깥쪽에
        a, b = pts[i], pts[(i + 1) % n]; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        dx, dy = m[0] - cx, m[1] - cy; L = math.hypot(dx, dy) or 1
        body.append(_text((m[0] + dx / L * 40, m[1] + dy / L * 34), t, 22, UNK if t[0] in '㉠㉡?□' else INK))
    for i in ticks or []:
        a, b = pts[i], pts[(i + 1) % n]; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        nx, ny = -(b[1] - a[1]), b[0] - a[0]; L = math.hypot(nx, ny); nx, ny = nx / L * 10, ny / L * 10
        body.append(_line((m[0] - nx, m[1] - ny), (m[0] + nx, m[1] + ny), 4, ARC))
    return _save(name, body)

def straight(name, parts, labels):
    """일직선 위 한 점에서 나뉜 각들 parts(왼쪽에서 오른쪽으로 합 180)."""
    o = (W_ / 2, H_ - 70); R = 170
    body = [_line((o[0] - R - 20, o[1]), (o[0] + R + 20, o[1]))]
    a = 180.0; dirs = [180.0]
    for p in parts[:-1]:
        a -= p; dirs.append(a)
    dirs.append(0.0)
    for d in dirs[1:-1]:
        body.append(_line(o, (o[0] + R * math.cos(math.radians(d)), o[1] - R * math.sin(math.radians(d)))))
    for i, p in enumerate(parts):
        body += _arc(o, -dirs[i], -dirs[i + 1], labels[i], r=40 + (i % 2) * 14)
    body.append(f'<circle cx="{o[0]}" cy="{o[1]}" r="5" fill="{INK}"/>')
    return _save(name, body)

def around(name, parts, labels):
    """한 점을 빙 둘러싼 각들 parts(합 360)."""
    o = (W_ / 2, H_ / 2); R = 120; body = []; a = 90.0; dirs = []
    for p in parts:
        dirs.append(a); a -= p
    for d in dirs:
        body.append(_line(o, (o[0] + R * math.cos(math.radians(d)), o[1] - R * math.sin(math.radians(d)))))
    for i, p in enumerate(parts):
        body += _arc(o, -dirs[i], -(dirs[i] - p), labels[i], r=30 + (i % 2) * 16)
    body.append(f'<circle cx="{o[0]}" cy="{o[1]}" r="5" fill="{INK}"/>')
    return _save(name, body)

def clock(name, h, m, label=None):
    """바늘 시계 (숫자는 12, 3, 6, 9만). label이 있으면 두 바늘 사이 작은 각에 표시."""
    o = (W_ / 2, H_ / 2); R = 128
    body = [f'<circle cx="{o[0]}" cy="{o[1]}" r="{R}" fill="#fffdf6" stroke="{INK}" stroke-width="5"/>']
    for k in range(60):
        a = math.radians(k * 6 - 90); r1 = R - (16 if k % 5 == 0 else 8)
        body.append(_line((o[0] + r1 * math.cos(a), o[1] + r1 * math.sin(a)), (o[0] + (R - 2) * math.cos(a), o[1] + (R - 2) * math.sin(a)), 4 if k % 5 == 0 else 2))
    for k in range(1, 13):
        a = math.radians(k * 30 - 90); body.append(_text((o[0] + (R - 36) * math.cos(a), o[1] + (R - 36) * math.sin(a)), str(k), 24, INK, 'normal'))
    ha, ma = (h % 12) * 30 + m * 0.5 - 90, m * 6 - 90
    body.append(_line(o, (o[0] + 70 * math.cos(math.radians(ha)), o[1] + 70 * math.sin(math.radians(ha))), 9))
    body.append(_line(o, (o[0] + 104 * math.cos(math.radians(ma)), o[1] + 104 * math.sin(math.radians(ma))), 5))
    if label is not None: body += _arc(o, ha, ma, label or None, r=30, lr=56)  # label=''이면 호만
    body.append(f'<circle cx="{o[0]}" cy="{o[1]}" r="7" fill="{INK}"/>')
    return _save(name, body)

def parallel(name, tilt, labels):
    """평행한 두 가로선과 비스듬히 지나가는 직선. tilt: 직선이 가로선과 이루는 오른쪽 위 각(도).
    labels: {'위-오른위': '62°', '아래-오른위': '㉠', …} 자리 이름: 위/아래 + 오른위/왼위/오른아래/왼아래"""
    y1, y2 = 95, 215; body = [_line((40, y1), (W_ - 40, y1)), _line((40, y2), (W_ - 40, y2))]
    for y in (y1, y2):  # 평행 표시 화살
        body.append(f'<path d="M{W_ - 70},{y - 8} l12,8 l-12,8" fill="none" stroke="{INK}" stroke-width="3"/>')
    k = 1 / math.tan(math.radians(tilt))
    xm = W_ / 2; top = (xm + (y1 - 40) * k, 40); bot = (xm - (H_ - 40 - y1) * k, H_ - 40)
    body.append(_line(bot, top))
    for key, lab in labels.items():
        row, pos = key.split('-'); y = y1 if row == '위' else y2
        x = xm - (y - y1) * k; v = (x, y)
        up = _ang(v, top); dn = _ang(v, bot)
        a1, a2 = {'오른위': (0, up), '왼위': (up, 180), '왼아래': (180, dn), '오른아래': (dn, 360)}[pos]
        body += _arc(v, a1 % 360, a2 % 360, lab, r=30)
    return _save(name, body)

def straight_div(name, n, k=None, label='㉠'):
    """일직선을 크기가 같은 각 n개로 나눈 그림. k가 있으면 왼쪽부터 작은 각 k개를 합친 각에 label 표시."""
    o = (W_ / 2, H_ - 60); R = 175
    body = [_line((o[0] - R - 20, o[1]), (o[0] + R + 20, o[1]))]
    for i in range(1, n):
        d = 180 - 180 / n * i
        body.append(_line(o, (o[0] + R * math.cos(math.radians(d)), o[1] - R * math.sin(math.radians(d))), 3))
    if k: body += _arc(o, -180, -(180 - 180 / n * k), label, r=50)
    body.append(f'<circle cx="{o[0]}" cy="{o[1]}" r="5" fill="{INK}"/>')
    return _save(name, body)

def regular(name, n, labels=None, diag_from=None, all_diag=False, elabels=None):
    """정n각형. labels: 꼭짓점별 각 글자. diag_from: 그 꼭짓점에서 대각선 긋기. all_diag: 대각선 모두."""
    pts = _fit([(math.cos(math.radians(90 + 360 * i / n)), math.sin(math.radians(90 + 360 * i / n))) for i in range(n)], margin=40)
    body = [f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="#fffdf6" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>']
    pairs = [(i, j) for i in range(n) for j in range(i + 2, n) if not (i == 0 and j == n - 1)] if all_diag else \
            [(diag_from, j) for j in range(n) if j not in (diag_from, (diag_from + 1) % n, (diag_from - 1) % n)] if diag_from is not None else []
    for i, j in pairs: body.append(_line(pts[i], pts[j], 2.5, ARC, '7 5'))
    for i, v in enumerate(pts):
        if labels and labels[i]: body += _arc(v, _ang(v, pts[i - 1]), _ang(v, pts[(i + 1) % n]), labels[i], r=30)
    cx, cy = W_ / 2, H_ / 2
    for i, t in (elabels or {}).items():
        a, b = pts[i], pts[(i + 1) % n]; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); dx, dy = m[0] - cx, m[1] - cy; L = math.hypot(dx, dy) or 1
        body.append(_text((m[0] + dx / L * 22, m[1] + dy / L * 22), t, 22))
    return _save(name, body)

def custom(name, P, polys=(), segs=(), dashed=(), arcs=(), rights=(), ticks=(), elabels=(), names=(), texts=(), margin=50):
    """좌표로 직접 그리기 (수학 좌표: y 위쪽). P: {이름: (x, y)}.
    polys: 꼭짓점 이름 목록들(채운 도형), segs/dashed: (a, b) 선분, arcs: (꼭짓점, a, b, 글자),
    rights: (꼭짓점, a, b) 직각 표시, ticks: (a, b) 같은 길이 표시, elabels: (a, b, 글자, 바깥쪽 기준점), names: 이름 쓸 점, texts: ((x, y), 글자)"""
    keys = list(P); allp = _fit([P[k] for k in keys] + [xy for xy, _ in texts], margin)
    fitted = dict(zip(keys, allp)); tpos = allp[len(keys):]
    body = []
    for poly in polys:
        body.append(f'<polygon points="{" ".join(f"{fitted[k][0]:.1f},{fitted[k][1]:.1f}" for k in poly)}" fill="#fffdf6" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
    for a, b in segs: body.append(_line(fitted[a], fitted[b]))
    for a, b in dashed: body.append(_line(fitted[a], fitted[b], 3, INK, '8 6'))
    for v, a, b, lab in arcs: body += _arc(fitted[v], _ang(fitted[v], fitted[a]), _ang(fitted[v], fitted[b]), lab)
    for v, a, b in rights: body += _arc(fitted[v], _ang(fitted[v], fitted[a]), _ang(fitted[v], fitted[b]), None, right=True)
    for a, b in ticks:
        pa, pb = fitted[a], fitted[b]; m = ((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2)
        nx, ny = -(pb[1] - pa[1]), pb[0] - pa[0]; L = math.hypot(nx, ny); nx, ny = nx / L * 10, ny / L * 10
        body.append(_line((m[0] - nx, m[1] - ny), (m[0] + nx, m[1] + ny), 4, ARC))
    for a, b, t, ref in elabels:
        pa, pb = fitted[a], fitted[b]; m = ((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2)
        r = fitted[ref] if isinstance(ref, str) else (W_ / 2, H_ / 2)
        dx, dy = m[0] - r[0], m[1] - r[1]; L = math.hypot(dx, dy) or 1
        k = 14 + abs(dx / L) * len(t) * 6.5 + abs(dy / L) * 11  # 긴 글자는 변에서 더 떨어지게
        body.append(_text((m[0] + dx / L * k, m[1] + dy / L * k), t, 22, UNK if t[0] in '㉠㉡?□' else INK))
    cx = sum(p[0] for p in fitted.values()) / len(fitted); cy = sum(p[1] for p in fitted.values()) / len(fitted)
    for k in names:
        v = fitted[k]; dx, dy = v[0] - cx, v[1] - cy; L = math.hypot(dx, dy) or 1
        body.append(_text((v[0] + dx / L * 24, v[1] + dy / L * 24), k, 22, INK, 'normal'))
    for pos, (_, t) in zip(tpos, texts):
        body.append(_text(pos, t, 22, UNK if t[0] in '㉠㉡?□' else INK))
    return _save(name, body)

def deg(a): return (math.cos(math.radians(a)), math.sin(math.radians(a)))
def at(p, ang, d): return (p[0] + d * math.cos(math.radians(ang)), p[1] + d * math.sin(math.radians(ang)))

def linegraph(name, xlabels, series, lo, hi, step, every=1, unit='', names=None, wave=None):
    """꺾은선그래프. series: 값 목록들(최대 2개), 세로 눈금 lo~hi를 step 간격으로, 글자는 every칸마다.
    wave: 물결선(기본: lo가 0이 아니면 그림). names: 두 그래프의 이름(범례)."""
    from decimal import Decimal as Dm
    wave = (lo != 0) if wave is None else wave
    n = int((Dm(str(hi)) - Dm(str(lo))) / Dm(str(step)))
    x0, x1, yb = 92, 440, 248
    y0 = yb - (20 if wave else 0); y1 = 62 if names else 50
    ys = lambda v: y0 - (float(Dm(str(v)) - Dm(str(lo))) / (hi - lo)) * (y0 - y1)
    xs = [x0 + 30 + i * (x1 - x0 - 50) / max(1, len(xlabels) - 1) for i in range(len(xlabels))]
    body = []
    for i in range(n + 1):
        v = Dm(str(lo)) + Dm(str(step)) * i; y = ys(v)
        body.append(_line((x0, y), (x1, y), 1.5 if i % every else 2, '#c9b48f'))
        if i % every == 0: body.append(f'<text x="{x0 - 8}" y="{y:.1f}" font-size="20" fill="{INK}" text-anchor="end" dominant-baseline="central">{v.normalize():f}</text>')
    for x in xs: body.append(_line((x, y1), (x, y0), 1.2, '#e3d3b4'))
    body.append(_line((x0, yb), (x0, y1 - 8), 3)); body.append(_line((x0, yb), (x1, yb), 3))
    if wave:
        zz = ' '.join(f'{x0 - 9 + (18 if k % 2 else 0)},{yb - 3 - k * 3.5:.1f}' for k in range(5))
        body.append(f'<rect x="{x0 - 12}" y="{yb - 19}" width="24" height="17" fill="{FILL}"/>')
        body.append(f'<polyline points="{zz}" fill="none" stroke="{INK}" stroke-width="2.5"/>')
    for x, t in zip(xs, xlabels): body.append(f'<text x="{x:.1f}" y="{yb + 24}" font-size="20" fill="{INK}" text-anchor="middle" dominant-baseline="central">{t}</text>')
    if unit: body.append(f'<text x="{x0 - 8}" y="{y1 - 14}" font-size="18" fill="{INK}" text-anchor="end">({unit})</text>')
    styles = [(ARC, None, 'c'), (UNK, '9 6', 's')]
    for k, vals in enumerate(series):
        col, dash, mk = styles[k]; pts = [(x, ys(v)) for x, v in zip(xs, vals) if v is not None]
        d = f' stroke-dasharray="{dash}"' if dash else ''
        body.append(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="{col}" stroke-width="3.5"{d}/>')
        for x, y in pts:
            body.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="6" fill="{col}"/>' if mk == 'c' else f'<rect x="{x - 6:.1f}" y="{y - 6:.1f}" width="12" height="12" fill="{col}"/>')
    for k, nm in enumerate(names or []):
        col, dash, mk = styles[k]; lx = 196 + k * 124; d = f' stroke-dasharray="{dash}"' if dash else ''
        body.append(f'<line x1="{lx}" y1="22" x2="{lx + 34}" y2="22" stroke="{col}" stroke-width="3.5"{d}/>')
        body.append(f'<text x="{lx + 40}" y="22" font-size="20" fill="{INK}" dominant-baseline="central">{nm}</text>')
    return _save(name, body)
