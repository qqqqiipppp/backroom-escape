// 단원 고르기 (data/packs/index.json): 게임 시작 화면과 선생님용 QR 화면이 함께 씀
export async function loadCatalog() {
  const cat = await (await fetch('data/packs/index.json')).json();
  // 통합 단원 (사용자 요청 12-10): 학기 전체(<과목><학년>-<학기>-all), 학년 전체(<과목><학년>-all, sem 0). 준비된 단원 문제를 합쳐서 씀
  const virt = [];
  const groups = new Map();
  for (const u of cat.units) if (u.ready) { const k = `${u.id[0]}${u.grade}|${u.subject}`; (groups.get(k) || groups.set(k, []).get(k)).push(u); }
  for (const [k, list] of groups) {
    const [p, subject] = k.split('|'), grade = list[0].grade;
    for (const sem of [1, 2]) {
      const parts = list.filter(u => u.sem === sem).map(u => u.id);
      if (parts.length > 1) virt.push({ id: `${p}-${sem}-all`, grade, sem, subject, title: '학기 전체 (모든 단원 섞기)', ready: true, parts });
    }
    if (list.length > 1 && new Set(list.map(u => u.sem)).size > 1) virt.push({ id: `${p}-all`, grade, sem: 0, subject, title: '학년 전체 (1·2학기 모든 단원 섞기)', ready: true, parts: list.map(u => u.id) });
  }
  cat.units = [...virt, ...cat.units];
  return cat;
}
export const unitLabel = u => u.sem ? `${u.grade}학년 ${u.sem}학기 ${u.subject} · ${u.title}` : `${u.grade}학년 ${u.subject} · ${u.title}`;
// 문제 팩 읽기: 통합 단원이면 여러 단원 팩을 합침. 못 읽으면 null
export async function loadPack(id) {
  const get = p => fetch(`data/packs/${p}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null);
  if (!id.endsWith('-all')) return get(id);
  const cat = await loadCatalog(), u = cat.units.find(x => x.id === id);
  if (!u) return null;
  const packs = await Promise.all(u.parts.map(get));
  if (packs.some(p => !p)) return null; // 일부 단원이 빠지면 조용히 줄여 시작하지 않고 실패로 알림 (2단계)
  // 합치기 전에 원본 단원·학기·문항 번호를 남김 (같은 번호가 단원마다 있어 출처로 구별)
  const tag = (p, part) => q => ({ ...q, src: part, semSrc: cat.units.find(x => x.id === part)?.sem ?? 0, srcId: q.id });
  return { title: unitLabel(u), parts: [...u.parts],
    main: packs.flatMap((p, i) => p.main.map(tag(p, u.parts[i]))), sub: packs.flatMap((p, i) => p.sub.map(tag(p, u.parts[i]))) };
}
export const validId = id => typeof id === 'string' && /^[a-z0-9-]{1,20}$/.test(id);

// 학년 · 학기 · 과목 · 단원 선택 상자. 준비 중인 단원은 고를 수 없음. onPick(unit)
export function chooser(root, units, selectedId, onPick) {
  const sel = (label, opts) => {
    const wrap = document.createElement('label'), s = document.createElement('select');
    wrap.append(label, s);
    root.append(wrap);
    s.update = list => { s.innerHTML = list.map(([v, t, off]) => `<option value="${v}"${off ? ' disabled' : ''}>${t}</option>`).join(''); };
    if (opts) s.update(opts);
    return s;
  };
  const start = units.find(u => u.id === selectedId) || units.find(u => u.ready) || units[0];
  const grade = sel('학년', [4, 5, 6].map(g => [g, `${g}학년`]));
  const sem = sel('학기', [[1, '1학기'], [2, '2학기'], [0, '1·2학기 통합']]);
  const subj = sel('과목', ['수학', '과학', '사회'].map(s => [s, s]));
  const unit = sel('단원');
  const fill = () => {
    const list = units.filter(u => u.grade === +grade.value && u.sem === +sem.value && u.subject === subj.value);
    unit.update(list.map(u => [u.id, u.ready ? u.title : `${u.title} (준비 중)`, !u.ready]));
    const first = list.find(u => u.ready);
    if (first) unit.value = first.id;
    return list;
  };
  grade.value = start.grade; sem.value = start.sem; subj.value = start.subject;
  fill();
  if (start.ready) unit.value = start.id;
  for (const s of [grade, sem, subj]) s.onchange = () => { const list = fill(); const u = list.find(x => x.id === unit.value && x.ready); if (u) onPick(u, false); };
  unit.onchange = () => onPick(units.find(u => u.id === unit.value), true);
  return { current: () => units.find(u => u.id === unit.value) };
}
