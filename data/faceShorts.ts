export const FACE_SHORTS = [
  { id: 'ft_sv_0002', youtubeId: 'XPRmvk7ypd4', title: '如果投資交易也有 MBTI，你會是哪一型？', topic: '交易人格', next: '/test', nextLabel: '測測你的交易人格', featured: true },
  { id: 'ft_sv_0001', youtubeId: 'T3LW9IzXEiM', title: '觀察交易的人生百態', topic: '交易人格', next: '/types', nextLabel: '看看 16 型交易人格' },
  { id: 'ft_sv_0009', youtubeId: 'wKxFyUy3qCk', title: '你以為自己在投資，其實只是在投機？', topic: '進場理由', next: '/watch/investing-or-speculating', nextLabel: '閱讀投資與投機的差別' },
  { id: 'ft_sv_0004', youtubeId: 'V_TVHBEsTPI', title: '大盤創高，我是不是該做點什麼？', topic: '追高焦慮', next: '/watch/fomo-chasing-price', nextLabel: '閱讀追高焦慮', featured: true },
  { id: 'ft_sv_0003', youtubeId: '8VVBv8pN8DQ', title: '為什麼一大漲，每一檔突然都變好股票？', topic: '追高焦慮', next: '/watch/fomo-chasing-price', nextLabel: '閱讀追高焦慮' },
  { id: 'ft_sv_0005', youtubeId: 'sC1wJZdwA5w', title: '你是在計畫中順勢，還是憑感覺追高殺低？', topic: '交易復盤', next: '/watch/trading-review', nextLabel: '閱讀交易復盤' },
  { id: 'ft_sv_0010', youtubeId: '7nXomTD6Nx4', title: '做交易永遠的難題：賣了怕漲，抱著怕跌', topic: '持有與出場', next: '/watch/selling-winners', nextLabel: '閱讀持有與賣出的難題', featured: true },
  { id: 'ft_sv_0007', youtubeId: 'Avf00pcN_pM', title: '下跌時，要獲利了結嗎？', topic: '持有與出場', next: '/watch/selling-winners', nextLabel: '閱讀持有與賣出的難題' },
  { id: 'ft_sv_0008', youtubeId: 'UcLkg0Kar3s', title: '台股都已經跌了，還來得及賣股票嗎？', topic: '持有與出場', next: '/watch/trapped-position', nextLabel: '閱讀套牢時怎麼想' },
  { id: 'ft_sv_0006', youtubeId: '4Cf8p2n2euU', title: '剛解套就想換股？先算這筆交易的風險', topic: '風險管理', next: '/watch/position-sizing', nextLabel: '閱讀部位與風險' },
] as const;

export type FaceShort = typeof FACE_SHORTS[number];
export type FaceShortId = FaceShort['id'];
