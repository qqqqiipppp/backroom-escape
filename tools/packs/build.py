# tools/packs/m4_*.py → data/packs/<id>.json, 검사 후 저장. 사용: python3 tools/packs/build.py
import json, importlib, sys, pathlib, re
sys.path.insert(0, str(pathlib.Path(__file__).parent))
ROOT = pathlib.Path(__file__).parents[2]
ok = True
def check(uid, title, main, sub):
    global ok
    errs = []
    lv = lambda L, k: sum(1 for q in L if q['lv'] == k)
    if uid.startswith('m'):  # 수학: 단원당 60 (쉬움 20 · 레벨1 25 · 레벨2 15), 메인 20 = 레벨2 15 + 레벨1 5
        if (len(main), lv(main, 1), lv(main, 2)) != (20, 5, 15): errs.append(f'main 구성 {len(main)}개 lv1={lv(main,1)} lv2={lv(main,2)}')
        if (len(sub), lv(sub, 0), lv(sub, 1)) != (40, 20, 20): errs.append(f'sub 구성 {len(sub)}개 lv0={lv(sub,0)} lv1={lv(sub,1)}')
    else:
        if (len(main), lv(main, 1), lv(main, 2)) != (10, 6, 4): errs.append(f'main 구성 {len(main)}개 lv1={lv(main,1)} lv2={lv(main,2)}')
        if (len(sub), lv(sub, 0), lv(sub, 1)) != (30, 12, 18): errs.append(f'sub 구성 {len(sub)}개 lv0={lv(sub,0)} lv1={lv(sub,1)}')
    seen = set(); warn = []
    for i, q in enumerate(main + sub):
        key = (q['q'], q.get('img'))  # 같은 글이어도 그림이 다르면 다른 문제
        if key in seen: errs.append('중복: ' + q['q'][:30])
        seen.add(key)
        if len(q['q']) > 150: errs.append(f'문제가 김({len(q["q"])}자): ' + q['q'][:30])
        t = q['type']
        if t == 'number' and f"{q['answer']:,}".replace(',', '') not in q['explain'].replace(',', ''): warn.append(f"해설에 답 {q['answer']} 없음: " + q['q'][:40])
        if t == 'multi' and not all(str(a) in q['explain'] for a in q['answer']): warn.append(f"해설에 답 {q['answer']} 없음: " + q['q'][:40])
        if t == 'choice': assert 2 <= len(q['options']) <= 4 and all(len(o) <= 30 for o in q['options']), q
        if t == 'order': assert 2 <= len(q['items']) <= 6, q
        if t in ('number', 'multi'):
            for a in (q['answer'] if t == 'multi' else [q['answer']]):
                if len(str(a)) > 10 or (isinstance(a, (int, float)) and a < 0): errs.append(f'답 {a} 입력 불가: ' + q['q'][:30])
    if warn: print(uid, '확인 필요\n  ' + '\n  '.join(warn))
    if errs: ok = False; print(uid, '\n  ' + '\n  '.join(errs))
    return errs
idx = json.loads((ROOT / 'data/packs/index.json').read_text())
for f in sorted(pathlib.Path(__file__).parent.glob('[msc][456]_*.py')):
    m = importlib.import_module(f.stem)
    uid = f.stem.replace('_', '-')
    unit = next(u for u in idx['units'] if u['id'] == uid)
    main = [dict(q, id=f'M{i+1}') for i, q in enumerate(m.MAIN)]
    sub = [dict(q, id=f'S{i+1}') for i, q in enumerate(m.SUB)]
    if check(uid, unit['title'], main, sub): continue
    out = {'title': f"{unit['grade']}학년 {unit['sem']}학기 {unit['subject']} · {unit['title']}", '_설명': '자동 생성: tools/packs/' + f.name + ' (lv 0 쉬움 · 1 최상위 레벨1 정도 · 2 레벨2 정도)', 'main': main, 'sub': sub}
    (ROOT / f'data/packs/{uid}.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    unit['ready'] = True
    print(uid, 'ok', len(main) + len(sub))
(ROOT / 'data/packs/index.json').write_text(json.dumps(idx, ensure_ascii=False, indent=1))
sys.exit(0 if ok else 1)
