// 단원 고르기 (data/packs/index.json): 게임 시작 화면과 선생님용 QR 화면이 함께 씀
export async function loadCatalog() {
  return (await fetch('data/packs/index.json')).json();
}
export const unitLabel = u => `${u.grade}학년 ${u.sem}학기 ${u.subject} · ${u.title}`;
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
  const sem = sel('학기', [1, 2].map(s => [s, `${s}학기`]));
  const subj = sel('과목', ['수학', '과학'].map(s => [s, s]));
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
