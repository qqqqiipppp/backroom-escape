# 각기둥·각뿔 겨냥도 (보이지 않는 모서리는 점선) — 6학년 단원에서 같이 씀
import math
import fig

def _base(n, rot):
    pts = [(math.cos(rot + 2 * math.pi * i / n), math.sin(rot + 2 * math.pi * i / n)) for i in range(n)]
    xs = [p[0] for p in pts]; L, R = xs.index(min(xs)), xs.index(max(xs))   # 옆 윤곽 꼭짓점
    return pts, L, R

def prism(name, n, h=1.6, labels=(), rot=None):
    rot = -math.pi / 2 + math.pi / n + (.35 if n == 4 else 0) if rot is None else rot  # 사각형은 살짝 돌려 옆 윤곽이 겹치지 않게
    pts, L, R = _base(n, rot)
    P = {}
    for i, (x, y) in enumerate(pts):
        P[f'b{i}'] = (x * 2, y * .55); P[f't{i}'] = (x * 2, y * .55 + h * 2)
    back = lambda i: pts[i][1] > 1e-9 and i not in (L, R)
    segs, dashed = [], []
    for i in range(n):
        j = (i + 1) % n
        mid = (pts[i][1] + pts[j][1]) / 2
        (dashed if mid > 1e-9 else segs).append((f'b{i}', f'b{j}'))
        segs.append((f't{i}', f't{j}'))
        (dashed if back(i) else segs).append((f'b{i}', f't{i}'))
    return fig.custom(name, P, segs=segs, dashed=dashed, texts=list(labels), margin=60)

def pyramid(name, n, h=1.8, labels=(), rot=None):
    rot = -math.pi / 2 + math.pi / n + (.35 if n == 4 else 0) if rot is None else rot  # 사각형은 살짝 돌려 옆 윤곽이 겹치지 않게
    pts, L, R = _base(n, rot)
    P = {f'b{i}': (x * 2, y * .55) for i, (x, y) in enumerate(pts)} | {'T': (0, h * 2)}
    back = lambda i: pts[i][1] > 1e-9 and i not in (L, R)
    segs, dashed = [], []
    for i in range(n):
        j = (i + 1) % n
        mid = (pts[i][1] + pts[j][1]) / 2
        (dashed if mid > 1e-9 else segs).append((f'b{i}', f'b{j}'))
        (dashed if back(i) else segs).append((f'b{i}', 'T'))
    return fig.custom(name, P, segs=segs, dashed=dashed, texts=list(labels), margin=60)

def cuboid(name, a, b, c, la, lb, lc):  # 직육면체 겨냥도: 가로 a, 깊이 b, 높이 c (5-2 직육면체 그림과 같은 모양)
    dx, dy = b * .55, b * .45
    P = {'A': (0, 0), 'B': (a, 0), 'C': (a, c), 'D': (0, c), 'E': (dx, dy), 'F': (a + dx, dy), 'G': (a + dx, c + dy), 'H': (dx, c + dy)}
    segs = [('A', 'B'), ('B', 'C'), ('C', 'D'), ('D', 'A'), ('B', 'F'), ('F', 'G'), ('G', 'H'), ('H', 'D'), ('C', 'G')]
    return fig.custom(name, P, segs=segs, dashed=[('A', 'E'), ('E', 'F'), ('E', 'H')],
                      texts=[((a / 2, -c * .14 - .3), la), ((a + dx / 2 + 1.6, dy / 2 - .3), lb), ((-1.6, c / 2), lc)], margin=70)

def stack(name, H):  # 쌓기나무 그림. H: {(x, y): 층수}, x는 오른쪽, y는 뒤쪽 (앞·위·오른쪽 면이 보임)
    P, polys = {}, []
    pt = lambda x, y, z: (x + .5 * y, z + .5 * y)
    k = 0
    for (x, y) in sorted(H, key=lambda c: (-c[1], c[0])):
        for z in range(H[(x, y)]):
            faces = [[(x, y, z), (x + 1, y, z), (x + 1, y, z + 1), (x, y, z + 1)],              # 앞
                     [(x, y, z + 1), (x + 1, y, z + 1), (x + 1, y + 1, z + 1), (x, y + 1, z + 1)],  # 위
                     [(x + 1, y, z), (x + 1, y + 1, z), (x + 1, y + 1, z + 1), (x + 1, y, z + 1)]]  # 오른쪽
            for f in faces:
                ks = []
                for v in f:
                    P[f'p{k}'] = pt(*v); ks.append(f'p{k}'); k += 1
                polys.append(ks)
    return fig.custom(name, P, polys=polys, margin=50)

def topview(name, H, numbers=True):  # 위에서 본 모양 (칸에 쌓은 개수)
    P, polys, texts = {}, [], []
    for i, ((x, y), h) in enumerate(sorted(H.items())):
        ks = [f'{i}a', f'{i}b', f'{i}c', f'{i}d']
        P.update({ks[0]: (x, y), ks[1]: (x + 1, y), ks[2]: (x + 1, y + 1), ks[3]: (x, y + 1)}); polys.append(ks)
        if numbers: texts.append(((x + .5, y + .5), str(h)))
    texts.append(((min(x for x, _ in H) + (max(x for x, _ in H) + 1 - min(x for x, _ in H)) / 2, min(y for _, y in H) - .45), '앞'))
    return fig.custom(name, P, polys=polys, texts=texts, margin=50)
