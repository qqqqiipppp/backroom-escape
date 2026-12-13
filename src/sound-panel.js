// 소리 버튼 → 작은 설정 창: 전체 소리 켜기/끄기 + 배경음·환경음·효과음 슬라이더 (세 테마 공통)
import * as sound from './sound.js';

const ROWS = [['bgm', '배경음'], ['amb', '환경음'], ['sfx', '효과음']];
export function initSoundPanel() {
  const btn = document.getElementById('soundBtn');
  const panel = document.createElement('div');
  panel.id = 'soundPanel'; panel.className = 'wood'; panel.hidden = true;
  panel.innerHTML = '<button class="mute"></button>' + ROWS.map(([k, t]) =>
    `<label>${t}<input type="range" min="0" max="100" step="5" data-k="${k}" value="${Math.round(sound.getVolume(k) * 100)}"></label>`).join('');
  document.body.append(panel);
  const muteBtn = panel.querySelector('.mute');
  const label = () => {
    btn.textContent = sound.isMuted() ? '🔇 소리 꺼짐' : '🔊 소리';
    muteBtn.textContent = sound.isMuted() ? '🔊 소리 켜기' : '🔇 전체 소리 끄기';
    panel.classList.toggle('off', sound.isMuted());
  };
  label();
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown']) panel.addEventListener(ev, e => e.stopPropagation()); // 게임 조작으로 넘어가지 않게
  btn.addEventListener('click', e => { e.stopPropagation(); panel.hidden = !panel.hidden; });
  muteBtn.addEventListener('click', () => { sound.toggleMute(); label(); });
  for (const r of panel.querySelectorAll('input')) r.addEventListener('input', () => sound.setVolume(r.dataset.k, r.value / 100));
  document.addEventListener('pointerdown', e => { if (!panel.hidden && e.target !== btn && !panel.contains(e.target)) panel.hidden = true; });
  return { close: () => (panel.hidden = true) };
}
