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
