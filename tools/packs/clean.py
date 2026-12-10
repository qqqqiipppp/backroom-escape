# 작성 중 남은 "X\n    if False else Y" 꼴을 Y만 남기도록 정리
import re, glob, sys
for p in glob.glob('tools/packs/[msc]4_*.py'):
    s = open(p).read(); n = 0
    while '\n    if False else ' in s:
        k = s.index('\n    if False else ')
        st = [m.start() for m in re.finditer(r'\n    (N|C|M|O|W|CF|MF)\(', s[:k])][-1]
        s = s[:st] + '\n    ' + s[k + len('\n    if False else '):]; n += 1
    if n: open(p, 'w').write(s); print('정리', p, n)
