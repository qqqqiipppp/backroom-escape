const dolls = {
  easy: {
    id: 'squirrel', name: '하늘다람쥐 인형',
    notes: [
      ['다락방 친구가 잃어버린 인형은', '크림색 하늘다람쥐예요.', '하늘색 꼬리가 폭신하고 커요.'],
      ['복도에 하늘다람쥐 인형을', '내려놓으면 그 친구가 멈춰서', '한참 들여다봐요.'],
    ],
  },
  mid: {
    id: 'rabbit', name: '노란 토끼 인형',
    notes: [
      ['다락방 친구가 잃어버린 인형은', '한쪽 귀가 접힌 노란 토끼예요.', '가슴에 청록색 별단추가 있어요.'],
      ['복도에 노란 토끼 인형을', '내려놓으면 그 친구가 멈춰서', '한참 들여다봐요.'],
    ],
  },
  hard: {
    id: 'fairy', name: '꽃잎 요정 인형',
    notes: [
      ['다락방 친구가 잃어버린 인형은', '분홍 머리의 꽃잎 요정이에요.', '민트색 날개가 폭신해요.'],
      ['복도에 꽃잎 요정 인형을', '내려놓으면 그 친구가 멈춰서', '한참 들여다봐요.'],
    ],
  },
};

const classic = { id: null, name: '버려진 인형', notes: [] };

export const dollForDifficulty = difficulty => Object.hasOwn(dolls, difficulty) ? dolls[difficulty] : classic;
