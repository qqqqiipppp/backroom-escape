// 그 시절 우리 동네 테마: src/seoul/main.js (다른 테마와 따로). 이 모듈을 불러올 때만 동네 장면이 만들어짐
import { setConfig } from '../session-config.js';
export async function create(cfg) {
  setConfig(cfg);
  const { session } = await import('../seoul/main.js');
  return session;
}
