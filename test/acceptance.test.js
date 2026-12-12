// 7단계 통합 인수: 세 테마 × 세 난이도 × 단원·학기·학년 = 27개 조합 (실제 팩). 예상값은 설정(learning.js)과 따로 적음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateLevel } from '../src/maze.js';
import { setupGame, setupGameFrom } from '../src/game.js';
import { sameKey } from '../src/learning.js';
import { arrange as houseArrange } from '../src/house/layout.js';
import { arrange as seoulArrange } from '../src/seoul/layout.js';

const idx = JSON.parse(readFileSync(new URL('../data/packs/index.json', import.meta.url)));
const read = id => JSON.parse(readFileSync(new URL(`../data/packs/${id}.json`, import.meta.url)));
const merge = ids => { const tag = id => q => ({ ...q, src: id, semSrc: idx.units.find(u => u.id === id).sem }); return { main: ids.flatMap(id => read(id).main.map(tag(id))), sub: ids.flatMap(id => read(id).sub.map(tag(id))) }; };
const ready = p => idx.units.filter(u => u.id.startsWith(p) && u.ready && !u.parts).map(u => u.id);
const PACKS = { unit: read('m6-2-3'), semester: merge(ready('m6-2-')), grade: merge([...ready('m6-1-'), ...ready('m6-2-')]) };
const EXPECT = { // 단서, 메인, [단원, 학기, 학년] — 지침 문서 값을 그대로 옮김
  attic: { clues: 4, main: 5, total: [23, 28, 33] }, house: { clues: 6, main: 7, total: [25, 30, 35] }, seoul: { clues: 8, main: 9, total: [27, 32, 37] },
};
const REVIEW = [0, 5, 10], SCOPES = ['unit', 'semester', 'grade'];
const make = (theme, pack, seed, diff, scope) => theme === 'attic' ? setupGame(generateLevel(seed), pack, seed, diff, { gameTheme: 'attic', scope })
  : setupGameFrom((theme === 'house' ? houseArrange : seoulArrange)(seed).spec, pack, seed, diff, { gameTheme: theme, scope });
const report = [];

test('27개 조합: 문항 수·단서·메인·보조 18·복습·중복 없음·출처 고르게', () => {
  for (const theme of Object.keys(EXPECT)) for (const diff of ['easy', 'mid', 'hard']) SCOPES.forEach((scope, si) => {
    const g = make(theme, PACKS[scope], 11, diff, scope), E = EXPECT[theme];
    const base = g.objects.filter(o => o.question), qs = [...base.map(o => o.question), ...g.objects.filter(o => o.review).map(o => o.review.question)];
    const tag = `${theme}/${diff}/${scope}`;
    assert.equal(qs.length, E.total[si], tag);
    assert.equal(g.objects.filter(o => o.kind === 'clue').length, E.clues, tag);
    assert.equal(base.filter(o => o.kind !== 'furniture').length, E.main, tag);
    assert.equal(base.filter(o => o.kind === 'furniture').length, 18, tag);
    assert.equal(g.objects.filter(o => o.review).length, REVIEW[si], tag);
    assert.equal(new Set(qs.map(sameKey)).size, qs.length, `${tag} 중복`);
    const lv = [0, 1, 2].map(l => qs.filter(q => q.lv === l).length);
    const bySem = scope === 'grade' ? [1, 2].map(s => qs.filter(q => q.semSrc === s).length) : null;
    const byUnit = scope !== 'unit' ? Object.values(qs.reduce((m, q) => ((m[q.src] = (m[q.src] || 0) + 1), m), {})) : null;
    if (bySem) assert.ok(Math.abs(bySem[0] - bySem[1]) <= 1, `${tag} 학기 ${bySem}`);
    if (byUnit) assert.ok(Math.max(...byUnit) - Math.min(...byUnit) <= 1, `${tag} 단원 ${byUnit}`);
    report.push(`${tag.padEnd(22)} ${String(qs.length).padStart(2)}문항 수준(쉬움/보통/어려움) ${lv.join('/')}${bySem ? ` 학기 ${bySem.join('/')}` : ''}${byUnit ? ` 단원별 ${Math.min(...byUnit)}~${Math.max(...byUnit)}` : ''}`);
  });
  if (process.env.REPORT) console.log(report.join('\n'));
});

test('부족한 수준은 가까운 수준에서 채움 · 기존 형식(lv 없음) 팩도 세 테마 모두 시작', () => {
  const noHard = { main: PACKS.unit.main.filter(q => q.lv !== 2), sub: PACKS.unit.sub.filter(q => q.lv !== 2) };
  for (const theme of Object.keys(EXPECT)) {
    const g = make(theme, noHard, 3, 'hard', 'unit');
    assert.equal(g.objects.filter(o => o.question).length, EXPECT[theme].total[0], theme);
    const legacy = { questions: PACKS.unit.main.map(({ lv, ...q }) => q) };
    const l = make(theme, legacy, 3, 'mid', 'unit');
    assert.equal(l.objects.filter(o => o.question).length, EXPECT[theme].main + 18, `${theme} 옛 형식`);
  }
});
