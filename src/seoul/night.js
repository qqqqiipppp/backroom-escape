// 1988년 8월 서머타임 기준. 시작 후 12분 30초에 교대.
export const SHIFT = { hour: 20 };
export const isEvening = hour => hour >= SHIFT.hour;
