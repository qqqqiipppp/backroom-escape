# 분수 답 문제 도우미 (5·6학년): 분수는 읽는 말("1과 12분의 5"), 답은 보기 고르기(CF) 또는 자연수·분자 칸(MF)
from qlib import C, M, F, frac

m = lambda w, n, d: F(w * d + n, d)   # 대분수 w와 d분의 n

def CF(q, x, ex, lv, wrongs=()):  # 오답은 주어진 것 + 이웃한 값
    x = F(x); d = x.denominator
    cand = [F(w) for w in wrongs] + [x + F(1, d), x - F(1, d), x + 1, x + F(2, d), x - 1, x * 2]
    ws = []
    for w in cand:
        if w > 0 and w != x and frac(w) not in ws: ws.append(frac(w))
    assert frac(x) in ex, (q, frac(x), ex)
    return C(q, frac(x), ws[:3], ex, lv)

def MF(q, x, ex, lv):  # 대분수 답: 자연수·분자 칸 (분모는 문제에 알려 줌)
    x = F(x); w, r = divmod(x.numerator, x.denominator)
    assert frac(x) in ex and r
    return M(q + f' (기약분수로, 분모는 {x.denominator})', ['자연수', '분자'], [w, r], ex, lv)
