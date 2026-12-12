// 숨겨진 다락방 테마: 기존 게임(main.js)을 그대로 씀. 이 모듈을 불러올 때만 다락방 맵·모델이 만들어짐.
import { setConfig } from '../session-config.js';
export async function create(cfg) {
  setConfig(cfg);
  const { session } = await import('../main.js');
  return session;
}
