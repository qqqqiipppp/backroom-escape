# 기존 문제에 그림 붙이기: attach(파일, [(문제 앞부분, 새 문제 글 또는 None, '그림 식'), ...])
import re
def attach(path, items, header='import fig\n'):
    s = open(path).read()
    if header.strip() not in s: s = s.replace('from qlib import *\n', 'from qlib import *\n' + header, 1)
    for prefix, newq, figexpr in items:
        i = s.find("    " + prefix)
        assert i >= 0 and s.count("    " + prefix) == 1, ('못 찾음/중복', prefix)
        j = re.compile(r"\n    (N|C|M|O|W|img|#)|\n\]").search(s, i + 5).start()
        body = s[i + 4:j].rstrip(); assert body.endswith('),'), body[-40:]
        body = body[:-1]
        if newq:
            q0 = body.index("'") + 1; q1 = body.index("'", q0)
            body = body[:q0] + newq + body[q1:]
        s = s[:i] + f"    img({body}, {figexpr})," + s[j:]
    open(path, 'w').write(s)

def swap(path, items, header='import pic\n'):
    """문제 통째로 바꾸기: [(문제 앞부분, 새 문제 코드(끝의 쉼표 없이)), ...]"""
    s = open(path).read()
    if header.strip() not in s: s = s.replace('from qlib import *\n', 'from qlib import *\n' + header, 1)
    for prefix, code in items:
        i = s.find("    " + prefix)
        assert i >= 0 and s.count("    " + prefix) == 1, ('못 찾음/중복', prefix)
        j = re.compile(r"\n    (N|C|M|O|W|img|#)|\n\]").search(s, i + 5).start()
        s = s[:i] + "    " + code + "," + s[j:]
    open(path, 'w').write(s)

def add(path, where, code, header='import pic\n'):
    """SUB 또는 MAIN 목록 끝에 문제 추가 (where: 'SUB' 또는 'MAIN')"""
    s = open(path).read()
    if header.strip() not in s: s = s.replace('from qlib import *\n', 'from qlib import *\n' + header, 1)
    i = s.index(where + ' = ['); j = s.index('\n]', i)
    s = s[:j] + "\n    " + code + "," + s[j:]
    open(path, 'w').write(s)
