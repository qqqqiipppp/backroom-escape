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
      ['다락방 친구가 잃어버린 인형은', '분홍 귀가 쫑긋 선 노란 토끼예요.', '웃을 때 분홍 혀가 보여요.'],
      ['복도에 노란 토끼 인형을', '내려놓으면 그 친구가 멈춰서', '한참 들여다봐요.'],
    ],
  },
  hard: {
    id: 'fairy', name: '꽃잎 요정 인형',
    notes: [
      ['다락방 친구가 잃어버린 인형은', '분홍 머리의 꽃잎 요정이에요.', '무지갯빛 머리에 보라 별이 있어요.'],
      ['복도에 꽃잎 요정 인형을', '내려놓으면 그 친구가 멈춰서', '한참 들여다봐요.'],
    ],
  },
};

const classic = { id: null, name: '버려진 인형', notes: [] };

export const dollForDifficulty = difficulty => Object.hasOwn(dolls, difficulty) ? dolls[difficulty] : classic;
