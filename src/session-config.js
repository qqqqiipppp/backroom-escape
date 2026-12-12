// 시작 화면(launcher.js)이 검증한 게임 설정을 테마 모듈에 넘기는 자리.
// cfg = { unitId, unitLabel, pack, gameTheme, diff, seed }
// gameTheme(게임 테마 ID: attic·house·seoul)은 다락방 안 방 장식용 room.theme(kitchen 등)과 다른 필드예요.
let cfg = null;
export const setConfig = c => { cfg = Object.freeze({ ...c }); };
export function getConfig() {
  if (!cfg) throw new Error('게임 설정이 없어요: 시작 화면(launcher.js)을 거쳐야 해요.');
  return cfg;
}
