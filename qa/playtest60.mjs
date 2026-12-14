// 60판 반복 플레이 (자동 시뮬레이션): 서울 30 · 작아진 우리 집 15 · 숨겨진 다락방 15, 난이도 고르게, 여러 시드·단원
// 결과는 docs/qa/playtest-60.csv. 시뮬레이션 시간은 학생 플레이 시간이 아님 (화면·문제 푸는 시간 빠짐)
// 다락방 봇은 방 사이 이동과 문제 풀이만 (괴물·인형 없음, play20과 같음) → 피격 0은 괴물이 없어서임
import { readFileSync, writeFileSync } from 'node:fs';
import { play as play20 } from './play20.mjs';
import { play as playSeoul, BOTS } from './seoul20.mjs';

const read = id => JSON.parse(readFileSync(new URL(`../data/packs/${id}.json`, import.meta.url)));
const UNITS = ['m5-1-1', 'm5-1-2', 'm5-1-3', 'm4-2-5', 'm6-1-1', 'c5-1-1', 'c6-2-1', 'm4-1-3', 'c4-2-2', 'm5-2-4'];
const DIFFS = ['easy', 'mid', 'hard'];
const rows = [];
const run = (theme, n, seed0) => {
  let made = 0;
  for (let i = 0; made < n && i < n * 4; i++) {
    const unit = UNITS[i % UNITS.length], diff = DIFFS[made % 3], seed = seed0 + i * 53;
    let r;
    try {
      if (theme === 'seoul') { const bot = BOTS[made % BOTS.length]; const x = playSeoul(seed, diff, bot, read(unit)); r = { map: theme, seed, unit, diff, bot: bot.name, done: x.result === '탈출', sec: x.sec, hits: x.hits, hearts: x.hearts, sack: x.sack, sackWin: x.sackWin, briq: x.soot, eve: x.eveSaves, tiffin: x.drops, npc: 1 + (bot.tiffin ? 1 : 0) + x.friendTalks, stuck: x.result === '탈출' || x.result === '하트 소진' ? '' : x.result, progress: `${x.done}/${x.total}` }; }
      else { const x = play20(theme, seed, diff, read(unit)); r = { map: theme, seed, unit, diff, bot: theme === 'house' ? '경로 봇(사월이·비키·바퀴벌레)' : '경로 봇(괴물 없음)', done: x.result === '탈출', sec: Math.round(x.seconds), hits: x.hits, hearts: 5 - x.hits, sack: '', sackWin: '', briq: '', eve: '', tiffin: '', npc: theme === 'house' ? 1 : 0, stuck: x.result === '탈출' || x.result === '하트 소진' ? '' : x.result, progress: `${x.done}/${x.total}` }; }
    } catch (e) { if (/문제가 모자라요|학습 묶음|팩/.test(e.message)) continue; r = { map: theme, seed, unit, diff, done: false, stuck: e.message.slice(0, 80) }; }
    rows.push(r); made++;
  }
};
run('seoul', 30, 3001); run('house', 15, 5001); run('attic', 15, 7001);
const H = ['map', 'seed', 'unit', 'diff', 'kind', 'bot', 'done', 'sec', 'hits', 'hearts', 'sack', 'sackWin', 'briq', 'eve', 'tiffin', 'npc', 'stuck', 'progress', 'errors'];
const HK = ['맵', '시드', '학습 단원', '난이도', '구분', '봇', '완료', '시뮬레이션 시간(초)', '피격', '남은 하트', '망태 미니게임', '망태 성공', '연탄 괴물 충돌', '이브 보호', '철가방 사용', 'NPC 상호작용', '진행 불가', '진도', '발견된 오류'];
const csv = [HK.join(','), ...rows.map(r => H.map(k => k === 'kind' ? '자동 시뮬레이션' : k === 'errors' ? (r.stuck ? r.stuck : '') : String(r[k] ?? '').replace(/,/g, ' ')).join(','))].join('\n');
writeFileSync(new URL('../docs/qa/playtest-60.csv', import.meta.url), '﻿' + csv + '\n');
const by = m => rows.filter(r => r.map === m);
for (const m of ['seoul', 'house', 'attic']) { const a = by(m); console.log(m, '판', a.length, '완료', a.filter(r => r.done).length, '난이도', DIFFS.map(d => a.filter(r => r.diff === d).length).join('/'), '단원', [...new Set(a.map(r => r.unit))].length, '피격', a.reduce((s, r) => s + (r.hits || 0), 0), '진행불가', a.filter(r => r.stuck).map(r => r.stuck)); }
if (rows.some(r => !r.done && r.stuck)) process.exitCode = 1;
