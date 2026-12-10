# 문제 작성 도우미: 정답은 파이썬 계산으로 구해서 넣음 (손으로 쓴 답의 실수를 막음)
# lv: 0 = 지금 게임 난이도(쉬움), 1 = 최상위 레벨 1 정도, 2 = 최상위 레벨 2 정도
import random, hashlib
from fractions import Fraction as F

def _rng(q): return random.Random(int(hashlib.md5(q.encode()).hexdigest()[:8], 16))

def num(x):  # 정수면 int, 소수면 반올림 오차 없앤 float
    if isinstance(x, F): assert x.denominator == 1 or (x * 1000).denominator == 1, x; x = float(x) if x.denominator != 1 else int(x)
    if isinstance(x, float):
        r = round(x, 6)
        return int(r) if r == int(r) else r
    return x

def N(q, ans, ex, lv, unit=None, hint=None):
    d = {'type': 'number', 'q': q, 'answer': num(ans), 'explain': ex, 'lv': lv}
    if unit: d['unit'] = unit
    if hint: d['hint'] = hint
    return d

def C(q, right, wrongs, ex, lv, hint=None):  # 보기는 문제마다 정해진 순서로 섞음
    opts = [str(right)] + [str(w) for w in wrongs]
    assert len(set(opts)) == len(opts), (q, opts)
    _rng(q).shuffle(opts)
    d = {'type': 'choice', 'q': q, 'options': opts, 'answer': opts.index(str(right)), 'explain': ex, 'lv': lv}
    if hint: d['hint'] = hint
    return d

def O(q, ordered, ex, lv, hint=None):  # ordered: 정답 순서대로 쓴 항목 → 섞어서 보여 줌
    items = list(ordered); _rng(q).shuffle(items)
    if items == list(ordered): items = items[1:] + items[:1]
    d = {'type': 'order', 'q': q, 'items': [str(i) for i in items], 'answer': [items.index(o) for o in ordered], 'explain': ex, 'lv': lv}
    if hint: d['hint'] = hint
    return d

def W(q, ans, wrongs, ex, lv, hint=None):  # 낱말 답(2~4글자): 1단계는 보기에서 고르고, 2단계는 단어 자물쇠
    assert 2 <= len(ans) <= 4 and all(2 <= len(w) <= 4 for w in wrongs), (q, ans)
    opts = [ans] + list(wrongs); assert len(set(opts)) == len(opts); _rng(q).shuffle(opts)
    d = {'type': 'word', 'q': q, 'answer': ans, 'options': opts, 'explain': ex, 'lv': lv}
    if hint: d['hint'] = hint
    return d

def M(q, labels, answers, ex, lv, hint=None):
    d = {'type': 'multi', 'q': q, 'labels': labels, 'answer': [num(a) for a in answers], 'explain': ex, 'lv': lv}
    if hint: d['hint'] = hint
    return d

def wa(n):  # 수 뒤의 와/과: 끝자리 읽기에 받침이 없으면 와
    return '와' if str(n)[-1] in '2459' else '과'

def frac(x):  # 분수를 읽는 말로: 2와 7분의 3
    x = F(x); w, r = divmod(x.numerator, x.denominator)
    if r == 0: return str(w)
    s = f'{x.denominator}분의 {r}'
    return f'{w}{wa(w)} {s}' if w else s

# ---------- 문제 그림 ----------
import pathlib
_ROOT = pathlib.Path(__file__).parents[2]
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}

def cards_img(digits):  # 디지털 숫자 카드 그림 (돌리기 전 모습) → assets/q/cards-<숫자>.svg
    W_, H_, gap = 48, 70, 10
    seg = {'a': (10, 8, 28, 6), 'd': (10, 56, 28, 6), 'g': (10, 32, 28, 6),
           'f': (6, 12, 6, 22), 'b': (36, 12, 6, 22), 'e': (6, 36, 6, 22), 'c': (36, 36, 6, 22)}
    parts = []
    for i, ch in enumerate(digits):
        x = 4 + i * (W_ + gap)
        parts.append(f'<rect x="{x}" y="4" width="{W_}" height="{H_}" rx="7" fill="#fffaf0" stroke="#6a5640" stroke-width="3"/>')
        for k in SEG[ch]:
            sx, sy, sw, sh = seg[k]
            parts.append(f'<rect x="{x + sx}" y="{4 + sy}" width="{sw}" height="{sh}" rx="2" fill="#c0392b"/>')
    w = 8 + len(digits) * (W_ + gap) - gap
    k = 0.68  # 문제 창 키패드가 밀리지 않게 작게 표시 (모양은 viewBox로 그대로)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{round(w * k)}" height="{round((H_ + 8) * k)}" viewBox="0 0 {w} {H_ + 8}">' + ''.join(parts) + '</svg>'
    out = _ROOT / 'assets/q' / f'cards-{digits}.svg'
    out.parent.mkdir(parents=True, exist_ok=True); out.write_text(svg)
    return f'assets/q/cards-{digits}.svg'

def img(d, path):  # 문제에 그림 붙이기
    d['img'] = path; return d
