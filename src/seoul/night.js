// 서울 시간대 교대 (12-14): 낮엔 연탄 괴물, 저녁(기본 오후 6시 30분)부터는 도깨비불. 망태할배는 시간과 상관없이 그대로
// 시각은 move.js hourAt(실제 플레이 분 → 오후 4시~7시 45분). 오후 6시 30분 ≈ 플레이 12분 30초
export const SHIFT = { hour: 18.5 };
export const isEvening = hour => hour >= SHIFT.hour;
