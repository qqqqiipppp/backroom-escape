# 평면도형의 이동: 모눈 위 도형을 밀기·뒤집기·돌리기 한 그림, 디지털 숫자 카드 뒤집기·돌리기
from fig import _save, INK, UNK, FILL
from qlib import SEG

# ---------- 모눈 도형 (칸 모음, 화면 좌표: 오른쪽 x, 아래 y) ----------
OPS = {
    '오른쪽 뒤집기': lambda x, y: (-x, y), '왼쪽 뒤집기': lambda x, y: (-x, y),
    '위쪽 뒤집기': lambda x, y: (x, -y), '아래쪽 뒤집기': lambda x, y: (x, -y),
    '시계 90': lambda x, y: (-y, x), '시계 180': lambda x, y: (-x, -y), '시계 270': lambda x, y: (y, -x),
    '반대 90': lambda x, y: (y, -x), '반대 180': lambda x, y: (-x, -y), '반대 270': lambda x, y: (-y, x),
    '그대로': lambda x, y: (x, y),
}
def norm(cells):
    mx, my = min(x for x, y in cells), min(y for x, y in cells)
    return frozenset((x - mx, y - my) for x, y in cells)
def apply(cells, *ops):
    for op in ops: cells = {OPS[op](x, y) for x, y in cells}
    return norm(cells)

def _panel(cells, ox, oy, size, cell, label, col):
    n = size; body = [f'<rect x="{ox}" y="{oy}" width="{n * cell}" height="{n * cell}" fill="#fffdf6" stroke="#c9b48f" stroke-width="1.5"/>']
    for k in range(1, n):
        body.append(f'<line x1="{ox + k * cell}" y1="{oy}" x2="{ox + k * cell}" y2="{oy + n * cell}" stroke="#e3d3b4" stroke-width="1.2"/>')
        body.append(f'<line x1="{ox}" y1="{oy + k * cell}" x2="{ox + n * cell}" y2="{oy + k * cell}" stroke="#e3d3b4" stroke-width="1.2"/>')
    w = max(x for x, y in cells) + 1; h = max(y for x, y in cells) + 1
    dx, dy = (n - w) // 2, (n - h) // 2
    for x, y in cells:
        body.append(f'<rect x="{ox + (x + dx) * cell}" y="{oy + (y + dy) * cell}" width="{cell}" height="{cell}" fill="{col}" stroke="{INK}" stroke-width="2"/>')
    body.append(f'<text x="{ox + n * cell / 2}" y="{oy + n * cell + 22}" font-size="20" font-weight="bold" fill="{UNK if label[0] in "㉠㉡㉢㉣" else INK}" text-anchor="middle">{label}</text>')
    return body

def choose(name, shape, answer_ops, wrong_ops, top='처음 도형'):
    """위에 도형 하나(top 글자), 아래에 보기 ㉠~㉣. 정답 = shape에 answer_ops를 한 모양. 반환: (그림 경로, 정답 글자)"""
    first = norm(shape); right = apply(first, *answer_ops)
    cands = [right]
    for ops in wrong_ops:
        c = apply(first, *ops)
        assert c != right and c not in cands, (name, ops)
        cands.append(c)
    import random; rnd = random.Random(name); order = list(range(4)); rnd.shuffle(order)
    labels = '㉠㉡㉢㉣'; body = _panel(first, 180, 4, 4, 25, top, '#f2c46b')
    for slot, k in enumerate(order):
        body += _panel(cands[k], 14 + slot * 112, 134, 4, 25, labels[slot], '#9fc5e8')
    return _save(name, body), labels[order.index(0)]

def show(name, shapes):
    """도형 여러 개를 나란히: [(칸 모음, 글자), ...]"""
    n = len(shapes); body = []
    for i, (cells, lab) in enumerate(shapes):
        body += _panel(norm(cells), 230 - n * 60 + i * 120 + 10, 60, 4, 25, lab, '#f2c46b' if i == 0 else '#9fc5e8')
    return _save(name, body)

F = {(1, 0), (2, 0), (0, 1), (1, 1), (1, 2)}          # F 모양(뒤집기·돌리기마다 모양이 모두 다름)
L = {(0, 0), (0, 1), (0, 2), (1, 2), (2, 2), (2, 1)}  # 갈고리 모양
P = {(0, 0), (1, 0), (0, 1), (1, 1), (0, 2)}
S = {(0, 1), (1, 0), (1, 1), (1, 2), (1, 3)}           # 긴 막대에 혹 하나(대칭 없음)
N = {(0, 0), (0, 1), (1, 1), (1, 2), (1, 3)}

# ---------- 디지털 숫자 카드 ----------
FLIP = {'lr': {'b': 'f', 'f': 'b', 'c': 'e', 'e': 'c'}, 'ud': {'a': 'd', 'd': 'a', 'b': 'c', 'c': 'b', 'f': 'e', 'e': 'f'}}
FLIP['r180'] = {k: FLIP['ud'].get(FLIP['lr'].get(k, k), FLIP['lr'].get(k, k)) for k in 'abcdefg'}
_BY_SEGS = {frozenset(v): k for k, v in SEG.items()}
def digit_after(d, how):
    m = FLIP[how]
    return _BY_SEGS.get(frozenset(m.get(s, s) for s in SEG[d]))
def number_after(num, how):
    """수 카드 줄을 오른쪽(lr)·아래쪽(ud)으로 뒤집거나 180° 돌린(r180) 수. 숫자가 안 되면 None"""
    ds = [digit_after(c, how) for c in str(num)]
    if None in ds: return None
    if how in ('lr', 'r180'): ds = ds[::-1]
    return int(''.join(ds))
