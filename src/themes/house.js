// 작아진 우리 집 테마: src/house/main.js (다락방 main.js와 따로). 이 모듈을 불러올 때만 집 장면이 만들어짐
import { setConfig } from '../session-config.js';
export async function create(cfg) {
  setConfig(cfg);
  const { session } = await import('../house/main.js');
  return session;
}
